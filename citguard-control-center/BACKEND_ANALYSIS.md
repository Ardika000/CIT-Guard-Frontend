# Analisis Backend CIT Guard

Sumber yang diaudit: `index.js`, seluruh `src/`, `db/schema.sql`, `db/seed.sql`, seluruh `tools/`, `.env.example`, dan `package.json` pada commit `43076e8` repo `jessiela10/citguard-backend`.

## Autentikasi dan CORS

Autentikasi end-to-end telah ditambahkan pada backend dan frontend:

- Access token JWT HS256 berumur pendek (default 15 menit) hanya disimpan di memori frontend.
- Refresh token acak disimpan sebagai cookie `HttpOnly`; database hanya menyimpan hash SHA-256 token.
- Password disimpan sebagai hasil `scrypt` 64-byte dengan salt acak per user.
- Role yang tersedia: `admin` dan `operator`.
- Semua endpoint operasional memakai Bearer token. Health, login, refresh, dan logout tetap publik.
- Handshake Socket.IO mengirim access token melalui `socket.handshake.auth.token` dan ditolak bila token tidak valid.
- CORS Express dan Socket.IO mengaktifkan `credentials: true` untuk origin yang dikonfigurasi.
- `CORS_ORIGIN` default adalah `http://localhost:5173`.

## Endpoint REST

Semua response sukses berupa JSON langsung, bukan envelope. Error umum tak tertangani adalah `500 { "error": "internal_error" }`; rute tak dikenal adalah `404 { "error": "not_found" }`.

| Method | Path | Query/body | Response sukses |
|---|---|---|---|
| GET | `/api/health` | - | `{ status: "ok", time: ISODate }` |
| POST | `/api/auth/login` | `{ username, password }` | `{ access_token, expires_in, user }` + refresh cookie |
| POST | `/api/auth/refresh` | HttpOnly refresh cookie | access token baru, user, dan rotasi refresh cookie |
| POST | `/api/auth/logout` | HttpOnly refresh cookie | `204 No Content`, token direvoke |
| GET | `/api/auth/me` | Bearer access token | `{ id, username, display_name, role }` |
| GET | `/api/devices` | - | `Device[]`: `device_id, name, vehicle_plate, status, last_seen` |
| GET | `/api/devices/:deviceId/latest` | - | `Telemetry`; 404 bila belum ada |
| GET | `/api/devices/:deviceId/status-log` | - | maksimal 100 `{ id, device_id, status, received_at }[]` |
| GET | `/api/trips` | `status?`: `planned|active|completed|cancelled` | baris `trips[]`; query invalid → 400 + `allowed` |
| GET | `/api/trips/:tripId` | - | trip lengkap dengan `officers`, `stops`, `route_points`; 404 bila tidak ada |
| GET | `/api/trips/:tripId/telemetry` | - | `Telemetry[]` urut waktu naik |
| GET | `/api/trips/:tripId/events` | - | `Event[]` urut waktu naik |
| PATCH | `/api/trips/:tripId/status` | `{ status: "active"|"completed"|"cancelled" }` | trip terbaru; 400 invalid, 404, atau 409 transisi/active-trip conflict |
| GET | `/api/trips/:tripId/report` | - | laporan trip: `trip, officers, summary, stops, event_counts, alerts, offline_periods, audit_chain, generated_at` |
| GET | `/api/events` | `device_id?`, `trip_id?`, `type?` (`rfid|door_open|door_close|panic|tamper|shock`) | maksimal 500 `Event[]`, terbaru dahulu |
| GET | `/api/alerts` | `status?` (`open|acknowledged|resolved`), `severity?` (`info|warning|critical`) | maksimal 500 `Alert[]`, terbaru dahulu |
| PATCH | `/api/alerts/:id` | `{ status: "acknowledged"|"resolved", acknowledged_by: string(1..100) }` | alert terbaru; 400, 404, atau 409 untuk transisi invalid |
| GET | `/api/audit-log` | `entity?`, `limit?` (default 200, 1..1000) | `AuditLog[]` dengan `data` sudah di-parse |
| GET | `/api/audit-log/verify` | - | `{ valid, checked, broken_at, reason? }` |

### Bentuk objek utama

- `Telemetry`: `id, device_id, trip_id, seq, device_ts, received_at, lat, lon, speed_kmh, gps_source, doors, shock, buffered`.
- `Event`: `id, device_id, trip_id, seq, device_ts, received_at, type, door, rfid_uid, buffered`.
- `Alert`: `id, device_id, trip_id, event_id, type, severity, message, status, acknowledged_by, acknowledged_at, created_at`.
- Trip lengkap menambahkan petugas (`officer_id, name, role`), stops (`stop_order, planned_bags, arrived_at, departed_at, location_id, name, type, lat, lon, radius_m`), dan route points (`point_order, lat, lon`).

## Event Socket.IO

Socket.IO tidak memakai room atau namespace khusus. Server melakukan broadcast global dengan `io.emit`, tetapi koneksi hanya diterima setelah access token pada `handshake.auth.token` terverifikasi. Client memakai reconnect otomatis dan memasang token baru ketika sesi di-refresh.

| Event dari server | Payload |
|---|---|
| `telemetry` | `{ id, device_id, trip_id, seq, device_ts, lat, lon, speed_kmh, gps_source, doors, shock, buffered }` |
| `event` | `{ id, device_id, trip_id, seq, device_ts, type, door, rfid_uid, buffered }` |
| `device_status` | `{ device_id, status: "online"|"offline", received_at }` |
| `alert` | satu baris alert baru lengkap |
| `alert_update` | satu baris alert yang diperbarui lengkap |
| `trip_stop` | `{ trip_id, stop_order, location, status: "arrived"|"departed", at }` |
| `trip_status` | satu baris trip terbaru lengkap |

Event bawaan client yang relevan: `connect`, `disconnect`, `connect_error`; Socket.IO menangani reconnect otomatis.

## MQTT dan event engine

Topic: `citguard/{deviceId}/{telemetry|event|status}`. Telemetri ESP memakai `id, seq, ts, lat, lon` dan opsional `spd, gps, doors, shock, buf`. Event memakai common fields plus `type`; RFID memerlukan `uid`, event pintu memerlukan `door`.

Engine menghasilkan alert `device_offline`, `route_deviation`, `unauthorized_door`, `panic`, `tamper`, `shock`, dan `bag_mismatch`. Route deviation bukan tipe event perangkat; itu tipe alert hasil engine.

## Mapping UI

| Kebutuhan UI | Sumber |
|---|---|
| Kendaraan | Diturunkan dari `devices` karena kendaraan dan ESP disatukan pada model backend (`name`, `vehicle_plate`) |
| Posisi, kecepatan, pintu, GPS | latest telemetry per device + event `telemetry` |
| Status perangkat | `/devices` + event `device_status` |
| Trip aktif, rute, geofence, petugas trip | `/trips?status=active` lalu `/trips/:id` |
| Alert dan badge | `/alerts` + `alert`/`alert_update` |
| Timeline event | `/events` + event socket `event` |
| Laporan trip | `/trips/:id/report` |
| Audit log dan integritas | `/audit-log` dan `/audit-log/verify` |
| Status server/socket | `/health` dan status koneksi Socket.IO aktual |

## Data mock dan endpoint yang belum ada

Mock hanya berada di `src/mocks/index.ts` dengan komentar TODO.

1. `mockOfficers`: backend punya tabel dan petugas di detail trip, tetapi tidak punya `GET /api/officers` untuk daftar master.
2. `mockDailyMetrics`: backend tidak punya endpoint agregasi jarak/trip per hari, misalnya `GET /api/analytics/daily?days=7`.
3. `mockSettings`: backend tidak punya `GET/PATCH /api/settings`; penyimpanan UI memakai `localStorage`.

Endpoint tambahan yang masih berguna: endpoint vehicle master terpisah, pencarian global server-side, pagination server-side, notification history, statistik dashboard agregat, endpoint pergantian password, dan administrasi user.

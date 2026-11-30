# CIT Guard Control Center

Dashboard React + Vite + TypeScript untuk backend [citguard-backend](https://github.com/jessiela10/citguard-backend). Tampilan mengikuti referensi control center: sidebar biru tua, status server/socket nyata, statistik, peta Leaflet, tabel trip/alert/device, grafik Recharts, timeline event, pencarian Ctrl+K, dan layout responsif.

## Menjalankan backend

1. Siapkan MariaDB/MySQL dan broker MQTT.
2. Di repo backend, import `db/schema.sql`, lalu `db/seed.sql`.
3. Salin `.env.example` menjadi `.env`, lalu isi koneksi database. Tambahkan variabel yang didukung kode backend tetapi belum tercantum di contoh:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=citguard
MQTT_URL=mqtt://localhost:1883
MQTT_TOPIC=citguard/#
CORS_ORIGIN=http://localhost:5173
JWT_SECRET=hasil-openssl-rand-hex-32
ACCESS_TOKEN_TTL_S=900
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
```

4. Jalankan:

```bash
cd citguard-backend
npm install
npm start
```

Health check tersedia di `http://localhost:3001/api/health`. Untuk simulasi data, gunakan `node tools/scenario.js normal` (atau skenario lain yang didokumentasikan dalam file tersebut).

## Menjalankan frontend

```bash
cd citguard-control-center
cp .env.example .env
npm install
npm run dev
```

Isi `.env`:

```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_SOCKET_URL=http://localhost:3001
```

Buka `http://localhost:5173`. Jika host/port frontend berubah, samakan `CORS_ORIGIN` backend secara persis lalu restart backend. Karena konfigurasi backend menerima satu origin, beberapa origin memerlukan perubahan backend menjadi allowlist.

Build produksi:

```bash
npm run build
npm run preview
```

## Integrasi real-time

`SocketProvider` mendengarkan `telemetry`, `event`, `device_status`, `alert`, `alert_update`, `trip_stop`, dan `trip_status`. Event memperbarui cache TanStack Query tanpa reload. Alert kritis menampilkan toast. Socket.IO memakai reconnect otomatis dengan exponential delay sampai 8 detik.

## Autentikasi

Frontend memiliki halaman login dan route protection. Access token disimpan di memori, bukan `localStorage`. Refresh token dikirim backend sebagai cookie `HttpOnly`, dirotasi setiap refresh, dan direvoke saat logout. Socket.IO juga memerlukan access token yang valid.

Untuk database yang sudah ada, jalankan `db/migrations/001_auth.sql`, lalu buat user pertama:

```bash
CITGUARD_INITIAL_PASSWORD='ganti-dengan-password-kuat' \
  node tools/create-user.js operator 'Operator Utama' admin
```

Password minimal 12 karakter. Jangan menaruh password di `.env` permanen atau source code.

## Mock yang masih dipakai

- Grafik telemetri harian: agregasi harian belum tersedia.
- Daftar master petugas: tabel ada di database, tetapi endpoint list belum tersedia.
- Pengaturan: endpoint baca/tulis belum tersedia, sehingga preferensi disimpan lokal.

Lihat `BACKEND_ANALYSIS.md` untuk kontrak lengkap endpoint, event Socket.IO, skema payload, mapping UI, dan gap backend.

## Catatan peta

Tile peta berasal dari OpenStreetMap dan memerlukan akses internet dari browser. Untuk produksi dengan trafik tinggi, gunakan penyedia tile yang sesuai kebijakan penggunaan atau host tile sendiri.

Content was rephrased for compliance with licensing restrictions. Sumber konfigurasi Tailwind Vite: [dokumentasi resmi Tailwind CSS](https://tailwindcss.com/docs/v4-beta).

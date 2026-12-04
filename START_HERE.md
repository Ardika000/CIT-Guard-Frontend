# CIT Guard Control Center — Jalankan Lokal

Paket ini berisi:

- `citguard-backend/`: backend Express, MQTT, Socket.IO, MariaDB, autentikasi, dan migration.
- `citguard-control-center/`: frontend React + Vite + TypeScript.

## Prasyarat

- Node.js 20 atau lebih baru.
- npm.
- MariaDB/MySQL.
- Broker MQTT, misalnya Mosquitto.

## 1. Database baru

Import schema dan seed:

```bash
mysql -u root -p < citguard-backend/db/schema.sql
mysql -u root -p citguard < citguard-backend/db/seed.sql
```

Jika database CIT Guard sudah ada, jangan import ulang schema. Jalankan migration yang belum diterapkan pada database yang sama dengan nilai `DB_NAME` di `.env` backend. Migration metadata perangkat:

```bash
mysql -u root -p citguardlocal < citguard-backend/db/migrations/002_device_metadata.sql
```

Ganti `citguardlocal` jika nama database pada `DB_NAME` berbeda. Untuk nama tempat pada waypoint, jalankan migration berikut satu kali hanya jika kolom `trip_route_points.place_name` belum ada:

```bash
mysql -u root -p citguardlocal < citguard-backend/db/migrations/003_route_point_names.sql
```

Migration autentikasi `001_auth.sql` hanya diperlukan bila tabel autentikasi belum tersedia.

## 2. Konfigurasi backend

```bash
cd citguard-backend
cp .env.example .env
```

Isi `.env`:

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=citguard

MQTT_URL=mqtt://localhost:1883
MQTT_TOPIC=citguard/#

JWT_SECRET=ganti-dengan-secret-acak-minimal-32-byte
ACCESS_TOKEN_TTL_S=900
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
```

Secret dapat dibuat dengan:

```bash
openssl rand -hex 32
```

Install dependency:

```bash
npm install
```

Buat admin pertama:

```bash
CITGUARD_INITIAL_PASSWORD='password-kuat-minimal-12-karakter' \
  npm run create-user -- admin "Administrator" admin
```

Jalankan backend:

```bash
npm start
```

Backend tersedia di `http://localhost:3001`. Health check: `http://localhost:3001/api/health`.

## 3. Konfigurasi frontend

Buka terminal baru:

```bash
cd citguard-control-center
cp .env.example .env
npm install
npm run dev
```

Isi `.env` frontend bila nilai default perlu diubah:

```env
VITE_API_BASE_URL=http://localhost:3001/api
VITE_SOCKET_URL=http://localhost:3001
```

Buka `http://localhost:5173`, lalu login memakai user yang dibuat pada langkah sebelumnya.

## 4. Mengirim data simulasi

Pastikan broker MQTT dan backend aktif. Dari folder backend, skenario `normal` akan mengikuti titik rute trip aktif untuk perangkat yang dipilih. Device ID bersifat opsional dan default-nya `CIT-001`:

```bash
node tools/scenario.js normal CIT-001
```

Skenario lain:

```bash
node tools/scenario.js deviasi
node tools/scenario.js pintu-ilegal
node tools/scenario.js offline
node tools/scenario.js panik
node tools/scenario.js kantong-kurang
```

## 5. Build frontend

```bash
cd citguard-control-center
npm run build
```

Hasil build berada di `citguard-control-center/dist/`.

## 6. Push ke GitHub sendiri

Frontend sudah memiliki riwayat Git lokal. Jika folder `.git` tidak ikut dalam arsip, inisialisasi ulang:

```bash
cd citguard-control-center
git init -b main
git add .
git commit -m "feat: build CIT Guard control center"
git remote add origin https://github.com/USERNAME/citguard-control-center.git
git push -u origin main
```

Backend berasal dari `jessiela10/citguard-backend`. Arsip tidak menyertakan metadata `.git`, jadi Anda dapat menginisialisasi repository milik sendiri:

```bash
cd citguard-backend
git init -b main
git add .
git commit -m "feat: add secure dashboard authentication"
git remote add origin https://github.com/USERNAME/citguard-backend.git
git push -u origin main
```

## Catatan peta

Leaflet memakai tile OpenStreetMap langsung dan tidak memerlukan API key. Browser tetap memerlukan akses internet agar tile tampil.

Dokumentasi lebih rinci:

- `citguard-control-center/README.md`
- `citguard-control-center/BACKEND_ANALYSIS.md`
- `citguard-control-center/DATABASE_AUTH_SETUP.md`

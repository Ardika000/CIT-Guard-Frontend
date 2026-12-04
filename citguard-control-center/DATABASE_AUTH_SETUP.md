# Setup Database dan Autentikasi

## Tabel yang ditambahkan

Autentikasi memerlukan dua tabel:

### `users`

- `id`: primary key.
- `username`: identitas login unik.
- `display_name`: nama yang tampil pada dashboard.
- `role`: `admin` atau `operator`.
- `password_hash`: hasil scrypt 64-byte dalam bentuk hex.
- `password_salt`: salt acak 16-byte dalam bentuk hex.
- `active`: menonaktifkan akun tanpa menghapus audit.
- `last_login_at`, `created_at`, `updated_at`: metadata akun.

### `refresh_tokens`

- `token_hash`: SHA-256 refresh token dan primary key. Token mentah tidak masuk database.
- `user_id`: pemilik token.
- `expires_at`: waktu kedaluwarsa.
- `revoked_at`: waktu logout atau rotasi token.
- `created_at`: waktu sesi dibuat.

Menghapus user akan menghapus refresh token miliknya melalui `ON DELETE CASCADE`.

## Database baru

`db/schema.sql` backend sudah menyertakan kedua tabel. Import schema dan seed seperti biasa:

```bash
mysql -u root -p < db/schema.sql
mysql -u root -p citguard < db/seed.sql
```

## Database yang sudah berjalan

Jalankan migration tanpa menghapus data operasional:

```bash
mysql -u root -p citguard < db/migrations/001_auth.sql
```

Migration memakai `CREATE TABLE IF NOT EXISTS` sehingga aman dijalankan sekali pada database yang sudah ada.

Untuk database yang sudah ada, tambahkan kolom metadata perangkat sebelum menjalankan backend dengan mengimpor `citguard-backend/db/migrations/002_device_metadata.sql` ke database aplikasi yang aktif. Database baru yang dibuat dari `db/schema.sql` sudah menyertakan kolom tersebut.

## Membuat admin pertama

Password tidak dimasukkan ke argument command agar tidak tersimpan pada shell history sebagai argument proses.

```bash
cd citguard-backend
CITGUARD_INITIAL_PASSWORD='gunakan-password-minimal-12-karakter' \
  npm run create-user -- admin "Administrator" admin
```

PowerShell (Windows), jalankan dari root workspace:

```powershell
$env:CITGUARD_INITIAL_PASSWORD = "password-baru-minimal-12-karakter"
npm --prefix .\citguard-backend run create-user -- admin "Administrator" admin
Remove-Item Env:CITGUARD_INITIAL_PASSWORD
```

Untuk membuat user operator biasa:

```bash
CITGUARD_INITIAL_PASSWORD='gunakan-password-minimal-12-karakter' \
  npm run create-user -- operator2 "Operator Shift 2" operator
```

Menjalankan command dengan username yang sama akan mereset password, nama, role, dan mengaktifkan kembali user tersebut. Password disimpan sebagai hash di tabel `users`; jangan menaruh password di `seed.sql` atau source code.

## Environment backend

```env
CORS_ORIGIN=http://localhost:5173
JWT_SECRET=secret-acak-minimal-32-byte
ACCESS_TOKEN_TTL_S=900
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
```

Buat JWT secret production dengan:

```bash
openssl rand -hex 32
```

Untuk deployment HTTPS pada domain berbeda:

```env
COOKIE_SECURE=true
COOKIE_SAME_SITE=none
```

Batasi `CORS_ORIGIN` hanya pada URL frontend resmi. Jangan memakai wildcard saat cookie credentials aktif.

## Alur sesi

1. `POST /api/auth/login` memverifikasi scrypt password.
2. Backend mengembalikan access token 15 menit dan memasang refresh cookie `HttpOnly`.
3. Frontend menyimpan access token hanya di memori.
4. `POST /api/auth/refresh` merotasi refresh token secara transaksional.
5. `POST /api/auth/logout` merevoke refresh token dan menghapus cookie.
6. Endpoint operasional memakai header `Authorization: Bearer <access_token>`.
7. Socket.IO memakai token yang sama dalam `handshake.auth.token`.

## Pemeliharaan

Refresh token yang kedaluwarsa atau telah lama direvoke dapat dibersihkan berkala:

```sql
DELETE FROM refresh_tokens
WHERE expires_at < NOW() OR revoked_at < DATE_SUB(NOW(), INTERVAL 30 DAY);
```

Jangan menaruh password default pada `seed.sql`, repository, log, atau image deployment.

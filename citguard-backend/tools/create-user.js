// Buat atau reset user dashboard tanpa menaruh password di command history.
// CITGUARD_INITIAL_PASSWORD='password-ku' node tools/create-user.js operator 'Operator Utama' admin
require('../src/config');
const pool = require('../src/db');
const { hashPassword } = require('../src/auth');

const [username, displayName, role = 'operator'] = process.argv.slice(2);
const password = process.env.CITGUARD_INITIAL_PASSWORD;

(async () => {
  try {
    if (!/^[a-zA-Z0-9._-]{3,50}$/.test(username || '')) throw new Error('Username harus 3-50 karakter: huruf, angka, titik, underscore, atau strip.');
    if (!displayName || displayName.length > 100) throw new Error('Display name wajib diisi, maksimal 100 karakter.');
    if (!['admin', 'operator'].includes(role)) throw new Error('Role harus admin atau operator.');
    if (!password || password.length < 12) throw new Error('CITGUARD_INITIAL_PASSWORD wajib minimal 12 karakter.');
    const { salt, hash } = await hashPassword(password);
    await pool.query(
      `INSERT INTO users (username, display_name, role, password_hash, password_salt)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), role = VALUES(role),
         password_hash = VALUES(password_hash), password_salt = VALUES(password_salt), active = TRUE`,
      [username, displayName, role, hash, salt]
    );
    console.log(`User ${username} (${role}) siap digunakan.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await pool.end(); }
})();

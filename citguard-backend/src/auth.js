const crypto = require('crypto');
const { promisify } = require('util');
const pool = require('./db');
const config = require('./config');

const scrypt = promisify(crypto.scrypt);
const REFRESH_COOKIE = 'citguard_refresh';
const ISSUER = 'citguard-backend';

const encode = (value) => Buffer.from(value).toString('base64url');
const decodeJson = (value) => JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
const tokenHash = (value) => crypto.createHash('sha256').update(value).digest('hex');

async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = await scrypt(password, salt, 64);
  return { salt, hash: Buffer.from(derived).toString('hex') };
}

async function verifyPassword(password, salt, expectedHex) {
  const { hash } = await hashPassword(password, salt);
  const actual = Buffer.from(hash, 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function signAccessToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encode(JSON.stringify({
    sub: String(user.id), username: user.username, name: user.display_name,
    role: user.role, typ: 'access', iss: ISSUER, iat: now,
    exp: now + config.accessTokenTtlS,
  }));
  const signature = crypto.createHmac('sha256', config.jwtSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function verifyAccessToken(token) {
  if (typeof token !== 'string') throw new Error('missing_token');
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('invalid_token');
  const [header, payload, signature] = parts;
  const expected = crypto.createHmac('sha256', config.jwtSecret).update(`${header}.${payload}`).digest();
  let actual;
  try { actual = Buffer.from(signature, 'base64url'); } catch { throw new Error('invalid_token'); }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error('invalid_token');
  const claims = decodeJson(payload);
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== ISSUER || claims.typ !== 'access' || !claims.sub || claims.exp <= now) throw new Error('expired_or_invalid_token');
  return claims;
}

function publicUser(row) {
  return { id: row.id, username: row.username, display_name: row.display_name, role: row.role };
}

async function authenticate(username, password) {
  const [rows] = await pool.query(
    'SELECT id, username, display_name, role, password_hash, password_salt, active FROM users WHERE username = ? LIMIT 1',
    [username]
  );
  const user = rows[0];
  if (!user || !user.active || !(await verifyPassword(password, user.password_salt, user.password_hash))) return null;
  await pool.query('UPDATE users SET last_login_at = NOW(3) WHERE id = ?', [user.id]);
  return publicUser(user);
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/api/auth',
    maxAge: config.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  };
}

async function createSession(user, res) {
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + config.refreshTokenTtlDays * 86400000);
  await pool.query(
    'INSERT INTO refresh_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [tokenHash(refreshToken), user.id, expiresAt]
  );
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions());
  return { access_token: signAccessToken(user), expires_in: config.accessTokenTtlS, user };
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf('=');
    return [decodeURIComponent(v.slice(0, i)), decodeURIComponent(v.slice(i + 1))];
  }));
}

async function rotateSession(req, res) {
  const raw = parseCookies(req.headers.cookie)[REFRESH_COOKIE];
  if (!raw) return null;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT rt.token_hash, rt.user_id, u.id, u.username, u.display_name, u.role, u.active
         FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = ? AND rt.revoked_at IS NULL AND rt.expires_at > NOW(3) FOR UPDATE`,
      [tokenHash(raw)]
    );
    const row = rows[0];
    if (!row || !row.active) { await connection.rollback(); return null; }
    await connection.query('UPDATE refresh_tokens SET revoked_at = NOW(3) WHERE token_hash = ?', [row.token_hash]);
    const next = crypto.randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + config.refreshTokenTtlDays * 86400000);
    await connection.query('INSERT INTO refresh_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [tokenHash(next), row.user_id, expiresAt]);
    await connection.commit();
    const user = publicUser(row);
    res.cookie(REFRESH_COOKIE, next, cookieOptions());
    return { access_token: signAccessToken(user), expires_in: config.accessTokenTtlS, user };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}

async function revokeSession(req, res) {
  const raw = parseCookies(req.headers.cookie)[REFRESH_COOKIE];
  if (raw) await pool.query('UPDATE refresh_tokens SET revoked_at = NOW(3) WHERE token_hash = ? AND revoked_at IS NULL', [tokenHash(raw)]);
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
}

function requireAuth(req, res, next) {
  const [scheme, token] = String(req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'unauthorized' });
  try { req.user = verifyAccessToken(token); next(); }
  catch { res.status(401).json({ error: 'unauthorized' }); }
}

module.exports = { authenticate, createSession, rotateSession, revokeSession, requireAuth, verifyAccessToken, hashPassword };

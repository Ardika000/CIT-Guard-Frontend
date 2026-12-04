// Membaca pengaturan proses dari .env.
require('dotenv').config();
const num = (name, fallback) => Number(process.env[name] || fallback);

module.exports = {
  mqttUrl: process.env.MQTT_URL || 'mqtt://localhost:1883',
  mqttUsername: process.env.MQTT_USERNAME || undefined,
  mqttPassword: process.env.MQTT_PASSWORD || undefined,
  mqttTopic: process.env.MQTT_TOPIC || 'citguard/#',
  port: num('PORT', 3001),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  // Authentication. JWT_SECRET wajib diganti di luar development.
  jwtSecret: process.env.JWT_SECRET || 'development-only-change-this-secret-before-production-64chars',
  accessTokenTtlS: num('ACCESS_TOKEN_TTL_S', 900),
  refreshTokenTtlDays: num('REFRESH_TOKEN_TTL_DAYS', 7),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',

  deviationConsecutive: num('DEVIATION_CONSECUTIVE', 2),
  rfidWindowS: num('RFID_WINDOW_S', 300),
  positionMaxAgeS: num('POSITION_MAX_AGE_S', 60),
  offlineTimeoutS: num('OFFLINE_TIMEOUT_S', 30),
  watchdogIntervalS: num('WATCHDOG_INTERVAL_S', 10),
};

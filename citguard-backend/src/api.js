const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const pool = require('./db');
const q = require('./query');
const repo = require('./repository');
const audit = require('./audit');
const trips = require('./trips');
const { tripReport } = require('./report');
const { emit } = require('./realtime');
const auth = require('./auth');

const TRIP_STATUS = ['planned', 'active', 'completed', 'cancelled'];
const ALERT_STATUS = ['open', 'acknowledged', 'resolved'];
const SEVERITY = ['info', 'warning', 'critical'];
const EVENT_TYPES = ['rfid', 'door_open', 'door_close', 'panic', 'tamper', 'shock'];
const DEVICE_UPLOAD_DIR = path.resolve(__dirname, '../uploads/devices');
const IMAGE_TYPES = {
  'image/jpeg': { extension: '.jpg', signature: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  'image/png': { extension: '.png', signature: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': { extension: '.webp', signature: (buffer) => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' },
};
const uploadDeviceImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, done) => {
    if (!IMAGE_TYPES[file.mimetype]) return done(new Error('unsupported_image_type'));
    done(null, true);
  },
});

function parseDeviceImage(req, res, next) {
  uploadDeviceImage.single('image')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'image_too_large', max_size_mb: 5 });
    }
    res.status(400).json({ error: 'invalid_image', message: error.message });
  });
}

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error('[API ERROR]', req.method, req.originalUrl, err.message);
    res.status(500).json({ error: 'internal_error' });
  });

function createApp(corsOrigin) {
  const app = express();
  app.use(cors({ origin: corsOrigin, credentials: true, allowedHeaders: ['Content-Type', 'Authorization'] }));
  app.use(express.json());
  app.use('/uploads/devices', express.static(DEVICE_UPLOAD_DIR, { index: false, maxAge: '1h' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Authentication. Refresh token dikirim sebagai cookie HttpOnly.
  app.post('/api/auth/login', wrap(async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || username.length > 50 || !password || password.length > 200) {
      return res.status(400).json({ error: 'invalid_credentials' });
    }
    const user = await auth.authenticate(username, password);
    if (!user) return res.status(401).json({ error: 'invalid_credentials' });
    const session = await auth.createSession(user, res);
    audit.append('user', user.id, 'login', { username: user.username })
      .catch((err) => console.error('[AUDIT] Gagal mencatat login:', err.message));
    res.json(session);
  }));

  app.post('/api/auth/refresh', wrap(async (req, res) => {
    const session = await auth.rotateSession(req, res);
    if (!session) return res.status(401).json({ error: 'invalid_refresh_token' });
    res.json(session);
  }));

  app.post('/api/auth/logout', wrap(async (req, res) => {
    await auth.revokeSession(req, res);
    res.status(204).end();
  }));

  // Seluruh API operasional di bawah ini memerlukan access token.
  app.use(auth.requireAuth);
  app.get('/api/auth/me', (req, res) => res.json({
    id: Number(req.user.sub), username: req.user.username,
    display_name: req.user.name, role: req.user.role,
  }));

  app.get('/api/devices', wrap(async (req, res) => {
    res.json(await q.listDevices());
  }));

  app.post('/api/devices', parseDeviceImage, wrap(async (req, res) => {
    const body = req.body || {};
    const deviceId = typeof body.device_id === 'string' ? body.device_id.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const deviceType = typeof body.device_type === 'string' && body.device_type.trim()
      ? body.device_type.trim()
      : 'vehicle';
    const vehiclePlate = typeof body.vehicle_plate === 'string' ? body.vehicle_plate.trim() : '';
    const manufacturer = typeof body.manufacturer === 'string' ? body.manufacturer.trim() : '';
    const model = typeof body.model === 'string' ? body.model.trim() : '';
    const serialNumber = typeof body.serial_number === 'string' ? body.serial_number.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

    if (!/^[A-Za-z0-9_-]{1,32}$/.test(deviceId)) {
      return res.status(400).json({ error: 'invalid_device_id' });
    }
    if (!name || name.length > 100) return res.status(400).json({ error: 'invalid_name' });
    if (deviceType.length > 40 || vehiclePlate.length > 20 || manufacturer.length > 100 ||
        model.length > 100 || serialNumber.length > 80 || notes.length > 5000) {
      return res.status(400).json({ error: 'device_field_too_long' });
    }

    let imagePath = null;
    let storedImage = null;
    if (req.file) {
      const imageType = IMAGE_TYPES[req.file.mimetype];
      if (!imageType.signature(req.file.buffer)) {
        return res.status(400).json({ error: 'invalid_image_content' });
      }
      const filename = `${crypto.randomUUID()}${imageType.extension}`;
      await fs.mkdir(DEVICE_UPLOAD_DIR, { recursive: true });
      storedImage = path.join(DEVICE_UPLOAD_DIR, filename);
      imagePath = `/uploads/devices/${filename}`;
      await fs.writeFile(storedImage, req.file.buffer, { flag: 'wx' });
    }

    try {
      await pool.query(
        `INSERT INTO devices
           (device_id, name, device_type, vehicle_plate, manufacturer, model,
            serial_number, image_path, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'offline')`,
        [deviceId, name, deviceType, vehiclePlate || null, manufacturer || null,
          model || null, serialNumber || null, imagePath, notes || null]
      );
      const [rows] = await pool.query(
        `SELECT device_id, name, device_type, vehicle_plate, manufacturer, model,
                serial_number, image_path, notes, status, last_seen, created_at
           FROM devices WHERE device_id = ?`,
        [deviceId]
      );
      audit.append('device', deviceId, 'create', { name, device_type: deviceType }).catch((err) => {
        console.error('[AUDIT] Gagal mencatat perangkat:', err.message);
      });
      res.status(201).json(rows[0]);
    } catch (error) {
      if (storedImage) await fs.unlink(storedImage).catch(() => {});
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'device_already_exists' });
      throw error;
    }
  }));

  app.get('/api/devices/:deviceId/latest', wrap(async (req, res) => {
    const row = await q.latestTelemetry(req.params.deviceId);
    if (!row) return res.status(404).json({ error: 'not_found' });
    res.json(row);
  }));

  app.get('/api/devices/:deviceId/status-log', wrap(async (req, res) => {
    res.json(await q.deviceStatusLog(req.params.deviceId));
  }));

  // Trip
  app.get('/api/trips', wrap(async (req, res) => {
    const { status } = req.query;
    if (status && !TRIP_STATUS.includes(status)) {
      return res.status(400).json({ error: 'invalid_status', allowed: TRIP_STATUS });
    }
    res.json(await q.listTrips(status));
  }));

  app.get('/api/trips/:tripId', wrap(async (req, res) => {
    const trip = await q.getTrip(req.params.tripId);
    if (!trip) return res.status(404).json({ error: 'not_found' });
    res.json(trip);
  }));

  app.put('/api/trips/:tripId/route', wrap(async (req, res) => {
    const points = req.body?.route_points;
    if (!Array.isArray(points) || points.length < 2 || points.length > 100 ||
        points.some((point) => !Number.isFinite(point?.lat) || point.lat < -90 || point.lat > 90 ||
          !Number.isFinite(point?.lon) || point.lon < -180 || point.lon > 180 ||
          (point?.place_name !== undefined && (typeof point.place_name !== 'string' || point.place_name.trim().length > 160)))) {
      return res.status(400).json({ error: 'invalid_route_points', min_points: 2, max_points: 100 });
    }
    const normalizedPoints = points.map((point) => ({
      lat: point.lat,
      lon: point.lon,
      place_name: typeof point.place_name === 'string' ? point.place_name.trim() || null : null,
    }));
    const out = await trips.updateTripRoute(req.params.tripId, normalizedPoints);
    if (out.result === 'not_found') return res.status(404).json({ error: 'not_found' });
    if (out.result === 'not_editable') {
      return res.status(409).json({ error: 'trip_route_not_editable', status: out.status });
    }
    res.json(out.row);
  }));

  app.get('/api/trips/:tripId/telemetry', wrap(async (req, res) => {
    res.json(await q.tripTelemetry(req.params.tripId));
  }));

  app.get('/api/trips/:tripId/events', wrap(async (req, res) => {
    res.json(await q.tripEvents(req.params.tripId));
  }));

  // Ubah status trip. Body: { "status": "active" | "completed" | "cancelled" }
  app.patch('/api/trips/:tripId/status', wrap(async (req, res) => {
    const { status } = req.body || {};
    const allowed = ['active', 'completed', 'cancelled'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'invalid_status', allowed });

    const out = await trips.changeTripStatus(req.params.tripId, status);
    if (out.result === 'not_found') return res.status(404).json({ error: 'not_found' });
    if (out.result === 'invalid_transition') {
      return res.status(409).json({ error: 'invalid_transition', current_status: out.current_status });
    }
    if (out.result === 'conflict') {
      return res.status(409).json({ error: 'device_has_active_trip', active_trip: out.active_trip });
    }
    res.json(out.row);
  }));

  // Laporan audit perjalanan
  app.get('/api/trips/:tripId/report', wrap(async (req, res) => {
    const report = await tripReport(req.params.tripId);
    if (!report) return res.status(404).json({ error: 'not_found' });
    res.json(report);
  }));

  // Event
  app.get('/api/events', wrap(async (req, res) => {
    const { device_id, trip_id, type } = req.query;
    if (type && !EVENT_TYPES.includes(type)) {
      return res.status(400).json({ error: 'invalid_type', allowed: EVENT_TYPES });
    }
    res.json(await q.listEvents({ deviceId: device_id, tripId: trip_id, type }));
  }));

  // Alert
  app.get('/api/alerts', wrap(async (req, res) => {
    const { status, severity } = req.query;
    if (status && !ALERT_STATUS.includes(status)) {
      return res.status(400).json({ error: 'invalid_status', allowed: ALERT_STATUS });
    }
    if (severity && !SEVERITY.includes(severity)) {
      return res.status(400).json({ error: 'invalid_severity', allowed: SEVERITY });
    }
    res.json(await q.listAlerts({ status, severity }));
  }));

  // Ubah status alert. Body: { "status": "acknowledged", "acknowledged_by": "Budi Santoso" }
  app.patch('/api/alerts/:id', wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'invalid_id' });

    const { status, acknowledged_by } = req.body || {};
    if (!['acknowledged', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'invalid_status', allowed: ['acknowledged', 'resolved'] });
    }
    const by = typeof acknowledged_by === 'string' ? acknowledged_by.trim() : '';
    if (!by || by.length > 100) {
      return res.status(400).json({ error: 'acknowledged_by_required', max_length: 100 });
    }

    const out = await repo.updateAlertStatus(id, status, by);
    if (out.result === 'not_found') return res.status(404).json({ error: 'not_found' });
    if (out.result === 'invalid_transition') {
      return res.status(409).json({ error: 'invalid_transition', current_status: out.row.status });
    }
    await audit.append('alert', id, status, { by });
    emit('alert_update', out.row);
    res.json(out.row);
  }));

  // Jejak audit (hanya baca)
  app.get('/api/audit-log', wrap(async (req, res) => {
    res.json(await audit.list({ entity: req.query.entity, limit: req.query.limit }));
  }));

  app.get('/api/audit-log/verify', wrap(async (req, res) => {
    res.json(await audit.verify());
  }));

  // create new trips
  app.post('/api/trips', wrap(async (req, res) => {
    const { device_id, origin, destination, route_tolerance_m, activate_now } = req.body || {};
    if (!device_id || !origin?.name || !Number.isFinite(origin?.lat) || !Number.isFinite(origin?.lon) ||
        !destination?.name || !Number.isFinite(destination?.lat) || !Number.isFinite(destination?.lon)) {
      return res.status(400).json({ error: 'invalid_trip_payload' });
    }

    const out = await trips.createTrip({
      device_id: String(device_id).trim(),
      origin,
      destination,
      route_tolerance_m: Number(route_tolerance_m) || 100,
      activate_now: activate_now !== false,
    });

    if (out.result === 'device_not_found') return res.status(404).json({ error: 'device_not_found' });
    if (out.result === 'conflict') {
      return res.status(409).json({ error: 'device_has_active_trip', active_trip: out.active_trip });
    }
    res.status(201).json(out.row);
  }));

  // Rute tidak dikenal harus menjadi handler terakhir.
  app.use((req, res) => res.status(404).json({ error: 'not_found' }));

  return app;
}

module.exports = { createApp };

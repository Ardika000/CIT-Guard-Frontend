const pool = require('./db');
const audit = require('./audit');
const engine = require('./engine');
const { emit } = require('./realtime');

const TRANSITIONS = {
  planned: ['active', 'cancelled'],
  active: ['completed', 'cancelled'],
};

async function changeTripStatus(tripId, status) {
  const [rows] = await pool.query('SELECT trip_id, device_id, status FROM trips WHERE trip_id = ?', [tripId]);
  if (rows.length === 0) return { result: 'not_found' };
  const trip = rows[0];

  if (!(TRANSITIONS[trip.status] || []).includes(status)) {
    return { result: 'invalid_transition', current_status: trip.status };
  }

  if (status === 'active') {
    const [other] = await pool.query(
      "SELECT trip_id FROM trips WHERE device_id = ? AND status = 'active' AND trip_id <> ?",
      [trip.device_id, tripId]
    );
    if (other.length > 0) return { result: 'conflict', active_trip: other[0].trip_id };
    await pool.query(
      "UPDATE trips SET status = 'active', started_at = NOW(3), ended_at = NULL WHERE trip_id = ? AND status = 'planned'",
      [tripId]
    );
  } else {
    // Tutup stop yang masih terbuka (dan cek jumlah kantongnya) sebelum trip ditutup
    if (trip.status === 'active') await engine.closeOpenStop(trip.device_id, tripId);
    await pool.query(
      'UPDATE trips SET status = ?, ended_at = NOW(3) WHERE trip_id = ? AND status = ?',
      [status, tripId, trip.status]
    );
  }

  const [updated] = await pool.query('SELECT * FROM trips WHERE trip_id = ?', [tripId]);
  await audit.append('trip', tripId, status, { from: trip.status, to: status });
  emit('trip_status', updated[0]);
  console.log(`[TRIP] ${tripId}: ${trip.status} -> ${status}`);
  return { result: 'ok', row: updated[0] };
}

async function createTrip({ device_id, origin, destination, route_tolerance_m = 100, activate_now = true }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Cek device tersedia & tidak punya trip aktif jika langsung diaktifkan
    const [devs] = await conn.query('SELECT device_id FROM devices WHERE device_id = ?', [device_id]);
    if (devs.length === 0) {
      await conn.rollback();
      return { result: 'device_not_found' };
    }

    if (activate_now) {
      const [active] = await conn.query(
        "SELECT trip_id FROM trips WHERE device_id = ? AND status = 'active'",
        [device_id]
      );
      if (active.length > 0) {
        await conn.rollback();
        return { result: 'conflict', active_trip: active[0].trip_id };
      }
    }

    // 2. Simpan titik Asal & Tujuan ke tabel locations
    const [origRes] = await conn.query(
      "INSERT INTO locations (name, type, lat, lon, radius_m) VALUES (?, 'depot', ?, ?, 50)",
      [origin.name, origin.lat, origin.lon]
    );
    const [destRes] = await conn.query(
      "INSERT INTO locations (name, type, lat, lon, radius_m) VALUES (?, 'branch', ?, ?, 50)",
      [destination.name, destination.lat, destination.lon]
    );

    // 3. Buat Trip ID baru (contoh: TRK-4821)
    const tripId = `TRK-${Math.floor(1000 + Math.random() * 9000)}`;
    const status = activate_now ? 'active' : 'planned';

    await conn.query(
      `INSERT INTO trips (trip_id, device_id, status, route_tolerance_m, planned_start, started_at)
       VALUES (?, ?, ?, ?, NOW(3), ${activate_now ? 'NOW(3)' : 'NULL'})`,
      [tripId, device_id, status, route_tolerance_m]
    );

    // 4. Simpan Stop 1 (Asal) & Stop 2 (Tujuan - untuk geofence circle di FleetMap)
    await conn.query(
      'INSERT INTO trip_stops (trip_id, stop_order, location_id, planned_bags) VALUES (?, 1, ?, 0), (?, 2, ?, 1)',
      [tripId, origRes.insertId, tripId, destRes.insertId]
    );

    // 5. Simpan titik jalur awal (Asal -> Tujuan) agar OSRM di FleetMap langsung menggambar rute jalan raya
    await conn.query(
      'INSERT INTO trip_route_points (trip_id, point_order, place_name, lat, lon) VALUES (?, 1, ?, ?, ?), (?, 2, ?, ?, ?)',
      [tripId, origin.name, origin.lat, origin.lon, tripId, destination.name, destination.lat, destination.lon]
    );

    await conn.commit();

    const [created] = await pool.query('SELECT * FROM trips WHERE trip_id = ?', [tripId]);
    await audit.append('trip', tripId, 'create', { device_id, origin, destination, status });
    emit('trip_status', created[0]);

    return { result: 'ok', row: created[0] };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function updateTripRoute(tripId, routePoints) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [trips] = await conn.query(
      'SELECT trip_id, device_id, status FROM trips WHERE trip_id = ? FOR UPDATE',
      [tripId]
    );
    if (trips.length === 0) {
      await conn.rollback();
      return { result: 'not_found' };
    }
    const trip = trips[0];
    if (!['planned', 'active'].includes(trip.status)) {
      await conn.rollback();
      return { result: 'not_editable', status: trip.status };
    }

    await conn.query('DELETE FROM trip_route_points WHERE trip_id = ?', [tripId]);
    const placeholders = routePoints.map(() => '(?, ?, ?, ?, ?)').join(', ');
    const values = routePoints.flatMap((point, index) => [tripId, index + 1, point.place_name || null, point.lat, point.lon]);
    await conn.query(
      `INSERT INTO trip_route_points (trip_id, point_order, place_name, lat, lon) VALUES ${placeholders}`,
      values
    );
    await conn.commit();

    engine.resetDeviation(trip.device_id, tripId);
    audit.append('trip', tripId, 'route_update', { point_count: routePoints.length }).catch((err) => {
      console.error('[AUDIT] Gagal mencatat perubahan rute:', err.message);
    });
    emit('trip_route', { trip_id: tripId });
    return { result: 'ok', row: { trip_id: tripId, device_id: trip.device_id, status: trip.status, route_points: routePoints.map((point, index) => ({ ...point, point_order: index + 1 })) } };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { changeTripStatus, createTrip, updateTripRoute };

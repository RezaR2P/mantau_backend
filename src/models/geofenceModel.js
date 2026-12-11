const db = require('../config/database');

const SELECT = `
  SELECT g.id, g.name, g.shape, g.latitude, g.longitude, g.radius_meters, g.polygon, g.type,
         g.is_active, g.created_at,
         GROUP_CONCAT(gv.vehicle_id ORDER BY gv.vehicle_id) AS vehicle_ids
  FROM geofences g
  LEFT JOIN geofence_vehicles gv ON gv.geofence_id = g.id`;

exports.findAll = async (userId) => {
  const [rows] = await db.query(
    `${SELECT} WHERE g.user_id = ? GROUP BY g.id ORDER BY g.name, g.id`, [userId]);
  return rows;
};

exports.findById = async (id, userId) => {
  const [rows] = await db.query(
    `${SELECT} WHERE g.id = ? AND g.user_id = ? GROUP BY g.id`, [id, userId]);
  return rows[0];
};

// Hanya id kendaraan yang benar-benar milik user
exports.ownedVehicleIds = async (userId, vehicleIds) => {
  if (vehicleIds.length === 0) return [];
  const [rows] = await db.query(
    'SELECT id FROM vehicles WHERE user_id = ? AND id IN (?)', [userId, vehicleIds]);
  return rows.map((row) => row.id);
};

const inTransaction = async (work) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const syncVehicles = async (conn, geofenceId, vehicleIds) => {
  if (vehicleIds.length === 0) {
    await conn.query('DELETE FROM geofence_vehicles WHERE geofence_id = ?', [geofenceId]);
    return;
  }
  await conn.query(
    'DELETE FROM geofence_vehicles WHERE geofence_id = ? AND vehicle_id NOT IN (?)',
    [geofenceId, vehicleIds]);
  await conn.query(
    'INSERT IGNORE INTO geofence_vehicles (geofence_id, vehicle_id) VALUES ?',
    [vehicleIds.map((vehicleId) => [geofenceId, vehicleId])]);
};

const polygonJson = (polygon) => (polygon ? JSON.stringify(polygon) : null);

exports.create = ({
  userId, name, shape, latitude, longitude, radiusMeters, polygon, type, isActive, vehicleIds,
}) =>
  inTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO geofences
         (user_id, name, shape, latitude, longitude, radius_meters, polygon, type, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, name, shape, latitude, longitude, radiusMeters, polygonJson(polygon),
        type, isActive, new Date()]);
    await syncVehicles(conn, result.insertId, vehicleIds);
    return result.insertId;
  });

exports.update = (id, userId, {
  name, shape, latitude, longitude, radiusMeters, polygon, type, isActive, vehicleIds,
}) =>
  inTransaction(async (conn) => {
    const [result] = await conn.query(
      `UPDATE geofences
       SET name = ?, shape = ?, latitude = ?, longitude = ?, radius_meters = ?, polygon = ?,
           type = ?, is_active = ?
       WHERE id = ? AND user_id = ?`,
      [name, shape, latitude, longitude, radiusMeters, polygonJson(polygon),
        type, isActive, id, userId]);
    if (result.affectedRows === 0) return false;

    await syncVehicles(conn, id, vehicleIds);
    // Bentuk area bisa berubah, jadi posisi lama tidak lagi berlaku
    await conn.query('UPDATE geofence_vehicles SET is_inside = NULL WHERE geofence_id = ?', [id]);
    return true;
  });

exports.remove = async (id, userId) => {
  const [result] = await db.query('DELETE FROM geofences WHERE id = ? AND user_id = ?', [id, userId]);
  return result.affectedRows > 0;
};

// Geofence aktif yang berlaku untuk kendaraan yang memakai perangkat ini
exports.findActiveForDevice = async (deviceId) => {
  const [rows] = await db.query(
    `SELECT g.id AS geofence_id, g.name AS geofence_name, g.shape, g.latitude, g.longitude,
            g.radius_meters, g.polygon, g.type, gv.is_inside,
            v.id AS vehicle_id, v.user_id, v.plate_number
     FROM vehicles v
     JOIN geofence_vehicles gv ON gv.vehicle_id = v.id
     JOIN geofences g ON g.id = gv.geofence_id AND g.user_id = v.user_id
     WHERE v.device_id = ? AND g.is_active = 1`,
    [deviceId]);
  return rows;
};

// Berhasil hanya jika status sebelumnya masih sama, sehingga dua data
// yang masuk bersamaan tidak menghasilkan notifikasi ganda
exports.setInside = async (geofenceId, vehicleId, previous, inside) => {
  const [result] = await db.query(
    `UPDATE geofence_vehicles SET is_inside = ?
     WHERE geofence_id = ? AND vehicle_id = ? AND is_inside <=> ?`,
    [inside ? 1 : 0, geofenceId, vehicleId, previous === null ? null : previous ? 1 : 0]);
  return result.affectedRows > 0;
};

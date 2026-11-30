const db = require('../config/database');

exports.create = async ({ deviceId, latitude, longitude, speedKmh, heading, recordedAt }) => {
  await db.execute(
    `INSERT INTO locations (device_id, latitude, longitude, speed_kmh, heading, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [deviceId, latitude, longitude, speedKmh, heading, recordedAt]);
};

exports.findLatestByVehicleId = async (vehicleId, userId) => {
  const [rows] = await db.execute(
    `SELECT v.id AS vehicle_id, l.latitude, l.longitude,
            l.speed_kmh, l.heading, l.recorded_at
     FROM vehicles v
     JOIN locations l ON l.device_id = v.device_id
     WHERE v.id = ? AND v.user_id = ?
     ORDER BY l.recorded_at DESC
     LIMIT 1`,
    [vehicleId, userId]);
  return rows[0];
};

const db = require('../config/database');

// INSERT IGNORE: titik yang recorded_at-nya sudah ada untuk perangkat ini
// (kiriman ulang dari buffer offline) dilewati berkat unique key
// (device_id, recorded_at), bukan dianggap error.
exports.create = async ({ deviceId, latitude, longitude, speedKmh, heading, recordedAt }) => {
  const [result] = await db.execute(
    `INSERT IGNORE INTO locations (device_id, latitude, longitude, speed_kmh, heading, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [deviceId, latitude, longitude, speedKmh, heading, recordedAt]);
  return result.affectedRows;
};

// Banyak titik sekaligus dalam satu query. Mengembalikan jumlah baris yang
// benar-benar masuk; selisihnya adalah duplikat yang dilewati.
exports.createMany = async (deviceId, locations) => {
  if (locations.length === 0) return 0;
  const values = locations.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
  const params = locations.flatMap(({ latitude, longitude, speedKmh, heading, recordedAt }) =>
    [deviceId, latitude, longitude, speedKmh, heading, recordedAt]);
  const [result] = await db.query(
    `INSERT IGNORE INTO locations (device_id, latitude, longitude, speed_kmh, heading, recorded_at)
     VALUES ${values}`,
    params);
  return result.affectedRows;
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

// Di bawah kecepatan ini dianggap pergeseran GPS saat kendaraan diam
const MIN_MOVING_KMH = 3;
// Jeda yang lebih lama tidak dihitung karena rute di antaranya tidak diketahui
const MAX_GAP_SECONDS = 10 * 60;

// Total jarak seluruh kendaraan milik user sejak waktu tertentu (rumus haversine)
exports.sumDistanceKm = async (userId, since) => {
  const [[row]] = await db.query(
    `SELECT SUM(
       2 * 6371 * ASIN(SQRT(LEAST(1,
         POW(SIN(RADIANS(latitude - prev_latitude) / 2), 2) +
         COS(RADIANS(prev_latitude)) * COS(RADIANS(latitude)) *
         POW(SIN(RADIANS(longitude - prev_longitude) / 2), 2)
       )))
     ) AS distance_km
     FROM (
       SELECT l.latitude, l.longitude, l.speed_kmh, l.recorded_at,
              LAG(l.latitude) OVER w AS prev_latitude,
              LAG(l.longitude) OVER w AS prev_longitude,
              LAG(l.recorded_at) OVER w AS prev_recorded_at
       FROM vehicles v
       JOIN locations l ON l.device_id = v.device_id
       WHERE v.user_id = ? AND l.recorded_at >= ?
       WINDOW w AS (PARTITION BY l.device_id ORDER BY l.recorded_at, l.id)
     ) AS segments
     WHERE speed_kmh >= ?
       AND TIMESTAMPDIFF(SECOND, prev_recorded_at, recorded_at) <= ?`,
    [userId, since, MIN_MOVING_KMH, MAX_GAP_SECONDS]);

  return Number(row.distance_km ?? 0);
};

// Titik lokasi satu kendaraan dalam rentang waktu, urut dari yang terlama
exports.findByVehicleBetween = async (vehicleId, userId, from, to, limit) => {
  const [rows] = await db.query(
    `SELECT l.latitude, l.longitude, l.speed_kmh, l.recorded_at
     FROM vehicles v
     JOIN locations l ON l.device_id = v.device_id
     WHERE v.id = ? AND v.user_id = ? AND l.recorded_at >= ? AND l.recorded_at < ?
     ORDER BY l.recorded_at, l.id
     LIMIT ?`,
    [vehicleId, userId, from, to, limit]);
  return rows;
};

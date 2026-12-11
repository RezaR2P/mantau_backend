const db = require('../config/database');

const OFFLINE_AFTER_MS = 10 * 60 * 1000;
// Tanpa data baru selama ini, kecepatan terakhir tidak lagi dipercaya
const STALE_AFTER_MS = 60 * 1000;

// Kendaraan milik user beserta lokasi terakhir dan statusnya
const baseQuery = `
  SELECT v.id, v.name, v.plate_number, v.type, v.device_id,
         l.latitude, l.longitude, l.heading, l.speed_kmh, l.recorded_at,
         CASE
           WHEN l.recorded_at IS NULL OR l.recorded_at < ? THEN 'offline'
           WHEN l.recorded_at >= ? AND l.speed_kmh > 0 THEN 'active'
           ELSE 'idle'
         END AS status
  FROM vehicles v
  LEFT JOIN locations l ON l.id = (
    SELECT id FROM locations
    WHERE device_id = v.device_id
    ORDER BY recorded_at DESC, id DESC
    LIMIT 1
  )
  WHERE v.user_id = ?`;

const baseParams = (userId) => {
  const now = Date.now();
  return [new Date(now - OFFLINE_AFTER_MS), new Date(now - STALE_AFTER_MS), userId];
};

exports.findAll = async ({ userId, status, search, page, limit }) => {
  const filters = [];
  const params = baseParams(userId);

  if (status) {
    filters.push('status = ?');
    params.push(status);
  }
  if (search) {
    // Karakter % dan _ dari user diperlakukan sebagai teks biasa
    const keyword = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    filters.push('(name LIKE ? OR plate_number LIKE ?)');
    params.push(keyword, keyword);
  }

  const from = `FROM (${baseQuery}) AS t ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}`;
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total ${from}`, params);
  const [rows] = await db.query(
    `SELECT * ${from} ORDER BY name, id LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]);

  return { rows, total };
};

// Pemilik kendaraan yang memakai perangkat ini (untuk siaran realtime)
exports.findOwnerByDevice = async (deviceId) => {
  const [rows] = await db.execute(
    'SELECT id, user_id FROM vehicles WHERE device_id = ? AND user_id IS NOT NULL LIMIT 1',
    [deviceId]);
  return rows[0] ? { vehicleId: rows[0].id, userId: rows[0].user_id } : null;
};

exports.findById = async (id, userId) => {
  const [rows] = await db.query(`${baseQuery} AND v.id = ?`, [...baseParams(userId), id]);
  return rows[0];
};

// Jumlah kendaraan dan perangkat milik user, memakai aturan status yang sama
exports.summarize = async (userId) => {
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS total,
            SUM(status = 'active') AS active,
            SUM(status = 'idle') AS idle,
            SUM(status = 'offline') AS offline,
            COUNT(device_id) AS total_devices,
            SUM(device_id IS NOT NULL AND status <> 'offline') AS online_devices
     FROM (${baseQuery}) AS t`,
    baseParams(userId));

  // SUM menghasilkan NULL jika user belum punya kendaraan
  const toCount = (value) => Number(value ?? 0);

  return {
    total: toCount(row.total),
    active: toCount(row.active),
    idle: toCount(row.idle),
    offline: toCount(row.offline),
    totalDevices: toCount(row.total_devices),
    onlineDevices: toCount(row.online_devices),
  };
};

// Kembalian: id kendaraan baru, atau null jika plat nomor sudah terdaftar
exports.create = async ({ userId, name, plateNumber, type }) => {
  try {
    const [result] = await db.execute(
      'INSERT INTO vehicles (name, plate_number, type, user_id) VALUES (?, ?, ?, ?)',
      [name, plateNumber, type, userId]);
    return result.insertId;
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return null;
    throw err;
  }
};

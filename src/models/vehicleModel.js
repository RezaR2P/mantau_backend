const db = require('../config/database');

const OFFLINE_AFTER_MS = 10 * 60 * 1000;

// Kendaraan milik user beserta lokasi terakhir dan statusnya
const baseQuery = `
  SELECT v.id, v.name, v.plate_number, v.type, v.device_id,
         l.latitude, l.longitude, l.heading, l.speed_kmh, l.recorded_at,
         CASE
           WHEN l.recorded_at IS NULL OR l.recorded_at < ? THEN 'offline'
           WHEN l.speed_kmh > 0 THEN 'active'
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

const baseParams = (userId) => [new Date(Date.now() - OFFLINE_AFTER_MS), userId];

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

exports.findById = async (id, userId) => {
  const [rows] = await db.query(`${baseQuery} AND v.id = ?`, [...baseParams(userId), id]);
  return rows[0];
};

const db = require('../config/database');

// Kembalian: id notifikasi baru
exports.create = async ({ userId, vehicleId, type, title, message, data }) => {
  const [result] = await db.execute(
    `INSERT INTO notifications (user_id, vehicle_id, type, title, message, data, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, vehicleId, type, title, message, JSON.stringify(data), new Date()]);
  return result.insertId;
};

exports.findById = async (id, userId) => {
  const [rows] = await db.execute(
    `SELECT id, vehicle_id, type, title, message, data, is_read, created_at
     FROM notifications WHERE id = ? AND user_id = ?`, [id, userId]);
  return rows[0];
};

exports.findAll = async ({ userId, read, page, limit }) => {
  const where = ['user_id = ?'];
  const params = [userId];
  if (read !== undefined) {
    where.push('is_read = ?');
    params.push(read ? 1 : 0);
  }

  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM notifications WHERE ${where.join(' AND ')}`, params);
  const [rows] = await db.query(
    `SELECT id, vehicle_id, type, title, message, data, is_read, created_at
     FROM notifications WHERE ${where.join(' AND ')}
     ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]);
  return { rows, total };
};

exports.markRead = async (id, userId) => {
  const [result] = await db.query(
    'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  // affectedRows bisa 0 jika sudah dibaca, jadi keberadaan dicek terpisah
  if (result.affectedRows > 0) return true;
  const [rows] = await db.query('SELECT 1 FROM notifications WHERE id = ? AND user_id = ?', [id, userId]);
  return rows.length > 0;
};

exports.markAllRead = (userId) =>
  db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);

exports.countUnread = async (userId) => {
  const [[row]] = await db.query(
    'SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return row.total;
};

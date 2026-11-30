const db = require('../config/database');

exports.create = async ({ id, userId, tokenHash, expiresAt }) => {
  await db.execute(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
    [id, userId, tokenHash, expiresAt]);
};

exports.isActive = async (id, userId) => {
  const [rows] = await db.execute(
    `SELECT id FROM refresh_tokens
     WHERE id = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > ?`,
    [id, userId, new Date()]);
  return rows.length > 0;
};

exports.findByTokenHash = async (tokenHash) => {
  const [rows] = await db.execute(
    'SELECT id, user_id FROM refresh_tokens WHERE token_hash = ?', [tokenHash]);
  return rows[0];
};

// Mengembalikan true hanya jika sesi tadinya aktif, sehingga token tidak bisa dipakai dua kali
exports.revoke = async (id) => {
  const now = new Date();
  const [result] = await db.execute(
    `UPDATE refresh_tokens SET revoked_at = ?
     WHERE id = ? AND revoked_at IS NULL AND expires_at > ?`,
    [now, id, now]);
  return result.affectedRows === 1;
};

const db = require('../config/database');

exports.findByEmail = async (email) => {
  const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
  return rows[0];
};

exports.findById = async (id) => {
  const [rows] = await db.execute('SELECT * FROM users WHERE id = ?', [id]);
  return rows[0];
};

exports.create = async ({ name, email, passwordHash }) => {
  const [result] = await db.execute(
    'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
    [name, email, passwordHash, new Date()]);
  return exports.findById(result.insertId);
};

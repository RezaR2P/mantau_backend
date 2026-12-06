const db = require('../config/database');

// Dipakai pemeriksa kesehatan Docker dan CI. Tanpa autentikasi dan tanpa detail error.
exports.check = async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Pemeriksaan kesehatan gagal:', err.message);
    res.status(503).json({ status: 'error' });
  }
};

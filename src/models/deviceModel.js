const db = require('../config/database');

exports.findByCredentials = async (serialNumber, apiKeyHash) => {
  const [rows] = await db.execute(
    'SELECT id FROM devices WHERE serial_number = ? AND api_key_hash = ?',
    [serialNumber, apiKeyHash]);
  return rows[0];
};

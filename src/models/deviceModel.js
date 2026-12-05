const db = require('../config/database');

exports.findByCredentials = async (serialNumber, apiKeyHash) => {
  const [rows] = await db.execute(
    'SELECT id FROM devices WHERE serial_number = ? AND api_key_hash = ?',
    [serialNumber, apiKeyHash]);
  return rows[0];
};

const LAST_SEEN = `(SELECT MAX(recorded_at) FROM locations WHERE device_id = d.id)`;

const OWNED = `
  SELECT d.id, d.serial_number, v.id AS vehicle_id, v.name AS vehicle_name,
         v.plate_number AS vehicle_plate, ${LAST_SEEN} AS last_seen_at
  FROM vehicles v
  JOIN devices d ON d.id = v.device_id`;

// Perangkat dianggap milik user jika terpasang pada kendaraannya
exports.findOwned = async (userId) => {
  const [rows] = await db.query(`${OWNED} WHERE v.user_id = ? ORDER BY v.name, d.id`, [userId]);
  return rows;
};

exports.findOwnedById = async (id, userId) => {
  const [rows] = await db.query(`${OWNED} WHERE d.id = ? AND v.user_id = ?`, [id, userId]);
  return rows[0];
};

exports.findBySerial = async (serialNumber) => {
  const [rows] = await db.execute(
    'SELECT id, api_key_hash FROM devices WHERE serial_number = ?', [serialNumber]);
  return rows[0];
};

// Kembalian: 'ok', 'no_vehicle' (bukan milik user), atau 'occupied' (sudah punya/dipakai perangkat)
exports.attach = async (deviceId, vehicleId, userId) => {
  try {
    const [result] = await db.query(
      'UPDATE vehicles SET device_id = ? WHERE id = ? AND user_id = ? AND device_id IS NULL',
      [deviceId, vehicleId, userId]);
    if (result.affectedRows === 1) return 'ok';
  } catch (err) {
    // device_id UNIQUE: perangkat sudah terpasang pada kendaraan lain
    if (err.code === 'ER_DUP_ENTRY') return 'occupied';
    throw err;
  }
  const [rows] = await db.query(
    'SELECT 1 FROM vehicles WHERE id = ? AND user_id = ?', [vehicleId, userId]);
  return rows.length ? 'occupied' : 'no_vehicle';
};

// Kembalian: 'ok', 'no_device' (bukan milik user), 'no_vehicle', atau 'occupied'
exports.move = async (deviceId, targetVehicleId, userId) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [current] = await conn.query(
      'SELECT id FROM vehicles WHERE device_id = ? AND user_id = ? FOR UPDATE', [deviceId, userId]);
    if (current.length === 0) {
      await conn.rollback();
      return 'no_device';
    }
    if (current[0].id === targetVehicleId) {
      await conn.commit();
      return 'ok';
    }

    const [target] = await conn.query(
      'SELECT device_id FROM vehicles WHERE id = ? AND user_id = ? FOR UPDATE',
      [targetVehicleId, userId]);
    if (target.length === 0 || target[0].device_id !== null) {
      await conn.rollback();
      return target.length === 0 ? 'no_vehicle' : 'occupied';
    }

    // Dilepas dulu karena device_id bersifat unik
    await conn.query('UPDATE vehicles SET device_id = NULL WHERE id = ?', [current[0].id]);
    await conn.query('UPDATE vehicles SET device_id = ? WHERE id = ?', [deviceId, targetVehicleId]);
    await conn.commit();
    return 'ok';
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

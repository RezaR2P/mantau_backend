const crypto = require('crypto');
const deviceModel = require('../models/deviceModel');
const publicId = require('../utils/publicId');
const AppError = require('../utils/AppError');

const ONLINE_WITHIN_MS = 10 * 60 * 1000;

const toDevice = (row) => ({
  id: publicId.format('dev', row.id),
  serial_number: row.serial_number,
  // Belum ada datanya dari perangkat, tetap disertakan agar sesuai kontrak
  model: null,
  status: row.last_seen_at && Date.now() - row.last_seen_at.getTime() <= ONLINE_WITHIN_MS
    ? 'online'
    : 'offline',
  battery_percent: null,
  signal_strength: null,
  firmware_version: null,
  vehicle_id: publicId.format('vhc', row.vehicle_id),
  vehicle_name: row.vehicle_name,
  vehicle_plate: row.vehicle_plate,
  last_seen_at: row.last_seen_at ? row.last_seen_at.toISOString() : null,
  installed_at: null,
});

const readDeviceId = (value) => {
  const id = publicId.parse('dev', value);
  if (id === null) throw new AppError(400, 'Format ID perangkat tidak valid');
  return id;
};

const keyMatches = (key, expectedHash) => {
  const actual = Buffer.from(crypto.createHash('sha256').update(key).digest('hex'));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

const failMove = (result) => {
  if (result === 'no_vehicle') throw new AppError(400, 'Kendaraan tidak ditemukan');
  if (result === 'occupied') throw new AppError(409, 'Kendaraan sudah memiliki perangkat');
  if (result === 'no_device') throw new AppError(404, 'Perangkat tidak ditemukan');
};

exports.list = async (req, res) => {
  const rows = await deviceModel.findOwned(req.user.id);
  res.json({ status: 'success', data: { devices: rows.map(toDevice) } });
};

exports.create = async (req, res) => {
  const { serialNumber, deviceKey, vehicleId } = req.device;

  // Serial yang tidak ada dan kunci yang salah dijawab sama agar nomor seri tidak bisa ditebak
  const device = await deviceModel.findBySerial(serialNumber);
  if (!device || !keyMatches(deviceKey, device.api_key_hash)) {
    throw new AppError(404, 'Perangkat tidak ditemukan atau kunci salah');
  }

  const result = await deviceModel.attach(device.id, vehicleId, req.user.id);
  if (result === 'no_vehicle') throw new AppError(400, 'Kendaraan tidak ditemukan');
  if (result === 'occupied') {
    throw new AppError(409, 'Kendaraan sudah memiliki perangkat, atau perangkat sudah terpasang');
  }

  res.status(201).json({
    status: 'success',
    data: toDevice(await deviceModel.findOwnedById(device.id, req.user.id)),
  });
};

exports.update = async (req, res) => {
  const deviceId = readDeviceId(req.params.id);
  failMove(await deviceModel.move(deviceId, req.target.vehicleId, req.user.id));

  res.json({
    status: 'success',
    data: toDevice(await deviceModel.findOwnedById(deviceId, req.user.id)),
  });
};

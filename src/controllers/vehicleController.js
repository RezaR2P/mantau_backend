const locationModel = require('../models/locationModel');
const vehicleModel = require('../models/vehicleModel');
const publicId = require('../utils/publicId');
const AppError = require('../utils/AppError');

const toNumber = (value) => (value === null ? null : Number(value));

const readVehicleId = (value) => {
  const id = publicId.parse('vhc', value);
  if (id === null) throw new AppError(400, 'Format ID kendaraan tidak valid');
  return id;
};

const toVehicle = (row) => ({
  id: publicId.format('vhc', row.id),
  name: row.name,
  plate_number: row.plate_number,
  type: row.type,
  device_id: row.device_id === null ? null : publicId.format('dev', row.device_id),
  status: row.status,
  location: row.recorded_at === null ? null : {
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    address: null,
    heading: toNumber(row.heading),
    // Status diam berarti kecepatan terakhir sudah tidak berlaku
    speed_kmh: row.status === 'idle' && row.speed_kmh !== null ? 0 : toNumber(row.speed_kmh),
    updated_at: row.recorded_at.toISOString(),
  },
  stats: null,
});

exports.list = async (req, res) => {
  const { page, limit } = req.filters;
  const { rows, total } = await vehicleModel.findAll({ userId: req.user.id, ...req.filters });

  res.json({
    status: 'success',
    data: {
      vehicles: rows.map(toVehicle),
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
    },
  });
};

exports.detail = async (req, res) => {
  const row = await vehicleModel.findById(readVehicleId(req.params.id), req.user.id);
  if (!row) throw new AppError(404, 'Kendaraan tidak ditemukan');
  res.json({ status: 'success', data: toVehicle(row) });
};

exports.getLocation = async (req, res) => {
  const row = await locationModel.findLatestByVehicleId(readVehicleId(req.params.id), req.user.id);
  if (!row) throw new AppError(404, 'Lokasi belum tersedia');

  res.json({
    status: 'success',
    data: {
      vehicle_id: publicId.format('vhc', row.vehicle_id),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      heading: toNumber(row.heading),
      speed_kmh: toNumber(row.speed_kmh),
      altitude_m: null,
      accuracy_m: null,
      battery_percent: null,
      signal_strength: null,
      updated_at: row.recorded_at.toISOString(),
    },
  });
};

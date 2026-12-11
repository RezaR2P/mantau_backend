const geofenceModel = require('../models/geofenceModel');
const publicId = require('../utils/publicId');
const AppError = require('../utils/AppError');
const { parseData } = require('../utils/serializers');

const readId = (value) => {
  const id = publicId.parse('geo', value);
  if (id === null) throw new AppError(400, 'Format ID geofence tidak valid');
  return id;
};

const toGeofence = (row) => ({
  id: publicId.format('geo', row.id),
  name: row.name,
  shape: row.shape,
  // Poligon: pusat = titik berat, radius_meters = jari-jari pembatas
  center: { latitude: Number(row.latitude), longitude: Number(row.longitude) },
  radius_meters: row.radius_meters,
  polygon: row.shape === 'polygon' ? parseData(row.polygon) : null,
  type: row.type,
  is_active: Boolean(row.is_active),
  vehicle_ids: row.vehicle_ids === null
    ? []
    : row.vehicle_ids.split(',').map((id) => publicId.format('vhc', id)),
  created_at: row.created_at.toISOString(),
});

// Kendaraan yang bukan milik user diperlakukan sama seperti tidak ada
const requireOwnedVehicles = async (userId, vehicleIds) => {
  const owned = await geofenceModel.ownedVehicleIds(userId, vehicleIds);
  if (owned.length !== vehicleIds.length) throw new AppError(400, 'Kendaraan tidak ditemukan');
};

exports.list = async (req, res) => {
  const rows = await geofenceModel.findAll(req.user.id);
  res.json({ status: 'success', data: { geofences: rows.map(toGeofence) } });
};

exports.create = async (req, res) => {
  await requireOwnedVehicles(req.user.id, req.geofence.vehicleIds);
  const id = await geofenceModel.create({ userId: req.user.id, ...req.geofence });
  res.status(201).json({
    status: 'success',
    data: toGeofence(await geofenceModel.findById(id, req.user.id)),
  });
};

exports.update = async (req, res) => {
  const id = readId(req.params.id);
  await requireOwnedVehicles(req.user.id, req.geofence.vehicleIds);
  if (!(await geofenceModel.update(id, req.user.id, req.geofence))) {
    throw new AppError(404, 'Geofence tidak ditemukan');
  }
  res.json({
    status: 'success',
    data: toGeofence(await geofenceModel.findById(id, req.user.id)),
  });
};

exports.remove = async (req, res) => {
  if (!(await geofenceModel.remove(readId(req.params.id), req.user.id))) {
    throw new AppError(404, 'Geofence tidak ditemukan');
  }
  res.json({ status: 'success', message: 'Geofence berhasil dihapus' });
};

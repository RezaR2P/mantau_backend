const AppError = require('../utils/AppError');
const publicId = require('../utils/publicId');

const TYPES = ['enter', 'exit', 'both'];
const MIN_RADIUS = 50;
const MAX_RADIUS = 50000;
const MAX_VEHICLES = 100;

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

exports.validateGeofence = (req, res, next) => {
  const { name, center, radius_meters, type, vehicle_ids = [], is_active = true } = req.body || {};

  if (typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 100) {
    throw new AppError(400, 'Nama wajib diisi, maksimal 100 karakter');
  }
  if (!center || !inRange(center.latitude, -90, 90) || !inRange(center.longitude, -180, 180)) {
    throw new AppError(400, 'Titik pusat tidak valid');
  }
  if (!Number.isInteger(radius_meters) || !inRange(radius_meters, MIN_RADIUS, MAX_RADIUS)) {
    throw new AppError(400, `Radius harus bilangan bulat ${MIN_RADIUS}-${MAX_RADIUS} meter`);
  }
  if (!TYPES.includes(type)) throw new AppError(400, 'Tipe harus enter, exit, atau both');
  if (typeof is_active !== 'boolean') throw new AppError(400, 'is_active harus true atau false');
  if (!Array.isArray(vehicle_ids) || vehicle_ids.length > MAX_VEHICLES) {
    throw new AppError(400, 'vehicle_ids tidak valid');
  }

  const vehicleIds = vehicle_ids.map((value) => publicId.parse('vhc', value));
  if (vehicleIds.includes(null)) throw new AppError(400, 'Format ID kendaraan tidak valid');

  req.geofence = {
    name: name.trim(),
    latitude: center.latitude,
    longitude: center.longitude,
    radiusMeters: radius_meters,
    type,
    isActive: is_active,
    vehicleIds: [...new Set(vehicleIds)],
  };
  next();
};

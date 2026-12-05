const AppError = require('../utils/AppError');
const publicId = require('../utils/publicId');

const readVehicleId = (value) => {
  const id = publicId.parse('vhc', value);
  if (id === null) throw new AppError(400, 'Format ID kendaraan tidak valid');
  return id;
};

exports.validateCreate = (req, res, next) => {
  const { serial_number, device_key, vehicle_id } = req.body || {};

  if (typeof serial_number !== 'string' || serial_number.trim().length === 0 ||
      serial_number.trim().length > 50) {
    throw new AppError(400, 'Nomor seri wajib diisi, maksimal 50 karakter');
  }
  if (typeof device_key !== 'string' || device_key.length === 0 || device_key.length > 200) {
    throw new AppError(400, 'Kunci perangkat wajib diisi');
  }

  req.device = {
    serialNumber: serial_number.trim(),
    deviceKey: device_key,
    vehicleId: readVehicleId(vehicle_id),
  };
  next();
};

exports.validateUpdate = (req, res, next) => {
  req.target = { vehicleId: readVehicleId((req.body || {}).vehicle_id) };
  next();
};

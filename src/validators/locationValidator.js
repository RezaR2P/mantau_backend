const AppError = require('../utils/AppError');

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const optional = (value, min, max) => value === null || inRange(value, min, max);

exports.validateLocation = (req, res, next) => {
  const { latitude, longitude, speed_kmh = null, heading = null, recorded_at } = req.body || {};
  const recordedAt = new Date(recorded_at);

  if (!inRange(latitude, -90, 90) || !inRange(longitude, -180, 180) ||
      !optional(speed_kmh, 0, 1000) || !optional(heading, 0, 360) ||
      typeof recorded_at !== 'string' || Number.isNaN(recordedAt.getTime())) {
    throw new AppError(400, 'Data tidak valid');
  }

  req.location = { latitude, longitude, speedKmh: speed_kmh, heading, recordedAt };
  next();
};

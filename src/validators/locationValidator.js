const AppError = require('../utils/AppError');

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const optional = (value, min, max) => value === null || inRange(value, min, max);

// Satu titik lokasi -> bentuk internal, atau null bila tidak valid
const parseLocation = (body) => {
  const { latitude, longitude, speed_kmh = null, heading = null, recorded_at } = body || {};
  const recordedAt = new Date(recorded_at);

  if (!inRange(latitude, -90, 90) || !inRange(longitude, -180, 180) ||
      !optional(speed_kmh, 0, 1000) || !optional(heading, 0, 360) ||
      typeof recorded_at !== 'string' || Number.isNaN(recordedAt.getTime())) {
    return null;
  }
  return { latitude, longitude, speedKmh: speed_kmh, heading, recordedAt };
};

exports.validateLocation = (req, res, next) => {
  const location = parseLocation(req.body);
  if (!location) throw new AppError(400, 'Data tidak valid');

  req.location = location;
  next();
};

// Kiriman batch dari buffer offline perangkat: { locations: [titik, ...] }.
// Batas 50 titik agar badan permintaan tetap di bawah limit JSON 10kb dan
// satu kiriman tidak membebani server; perangkat mengirim sisanya berikutnya.
const MAX_BATCH = 50;

exports.validateLocations = (req, res, next) => {
  const items = req.body && req.body.locations;
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_BATCH) {
    throw new AppError(400, 'Data tidak valid');
  }

  const locations = items.map(parseLocation);
  if (locations.some((location) => location === null)) {
    throw new AppError(400, 'Data tidak valid');
  }

  // Titik dengan recorded_at sama dalam satu batch dianggap kiriman ulang;
  // yang pertama dipertahankan. Duplikat terhadap database ditangani
  // unique key (device_id, recorded_at) lewat INSERT IGNORE di model.
  const seen = new Set();
  req.locations = locations.filter((location) => {
    const key = location.recordedAt.getTime();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  req.duplicates = locations.length - req.locations.length;
  next();
};

exports.MAX_BATCH = MAX_BATCH;

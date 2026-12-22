const AppError = require('../utils/AppError');

const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const optional = (value, min, max) => value === null || inRange(value, min, max);

// Kewajaran recorded_at. Waktu perangkat berasal dari GPS (UTC, akurat),
// jadi titik dari masa depan hanya mungkin dari jam yang salah atau kiriman
// palsu — dan berbahaya: MAX(recorded_at) yang di masa depan membuat
// pemantau offline tidak pernah menganggap kendaraan offline. Toleransi
// 5 menit cukup untuk selisih jam server.
// Sebaliknya titik LAMA itu sah: antrian offline LittleFS (maks 500 titik)
// di-flush belakangan, dan perangkat bisa mati berhari-hari sebelum flush.
// Batas masa lalu dibuat sangat longgar (1 tahun) hanya untuk menolak
// tanggal sampah (mis. epoch 1970), bukan untuk membuang antrian sah.
const MAX_FUTURE_MS = 5 * 60 * 1000;
const MAX_PAST_MS = 365 * 24 * 60 * 60 * 1000;

const plausibleTime = (recordedAt, now) => {
  const t = recordedAt.getTime();
  return t <= now + MAX_FUTURE_MS && t >= now - MAX_PAST_MS;
};

// Satu titik lokasi -> bentuk internal, atau null bila tidak valid.
// `now` bisa disuntikkan untuk test.
const parseLocation = (body, now = Date.now()) => {
  const { latitude, longitude, speed_kmh = null, heading = null, recorded_at } = body || {};
  const recordedAt = new Date(recorded_at);

  if (!inRange(latitude, -90, 90) || !inRange(longitude, -180, 180) ||
      !optional(speed_kmh, 0, 1000) || !optional(heading, 0, 360) ||
      typeof recorded_at !== 'string' || Number.isNaN(recordedAt.getTime()) ||
      !plausibleTime(recordedAt, now)) {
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

  // Titik tidak valid ditolak per-titik dan dihitung di respons (rejected),
  // bukan menggagalkan seluruh batch: satu titik rusak/masa depan di kepala
  // antrian tidak boleh membuang titik sah lain, dan tidak boleh membuat
  // antrian perangkat macet mengulang batch yang sama selamanya. Firmware
  // membuang batch dari antrian saat menerima 201, jadi titik yang ditolak
  // memang dibuang permanen — itu disengaja untuk titik yang tak masuk akal.
  const now = Date.now();
  const parsed = items.map((item) => parseLocation(item, now));
  const locations = parsed.filter((location) => location !== null);
  req.rejected = parsed.length - locations.length;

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
exports.MAX_FUTURE_MS = MAX_FUTURE_MS;
exports.MAX_PAST_MS = MAX_PAST_MS;
exports.parseLocation = parseLocation;

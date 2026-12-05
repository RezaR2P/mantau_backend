const AppError = require('../utils/AppError');

const STATUSES = ['active', 'idle', 'offline', 'alert'];

const toInteger = (value, fallback, max) => {
  if (value === undefined) return fallback;
  const number = /^\d+$/.test(value) ? Number(value) : 0;
  if (number < 1 || number > max) throw new AppError(400, 'Parameter page atau limit tidak valid');
  return number;
};

exports.validateList = (req, res, next) => {
  const { status, search, page, limit } = req.query;

  if (status !== undefined && !STATUSES.includes(status)) {
    throw new AppError(400, 'Parameter status tidak valid');
  }
  if (search !== undefined && (typeof search !== 'string' || search.length > 100)) {
    throw new AppError(400, 'Parameter search tidak valid');
  }

  // req.query bersifat read-only di Express 5
  req.filters = {
    status,
    search: search?.trim(),
    page: toInteger(page, 1, 100000),
    limit: toInteger(limit, 20, 100),
  };
  next();
};

const DAY_MS = 24 * 60 * 60 * 1000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// Hari dalam WIB: tanggal "2026-12-05" berarti 05 Des 00.00 sampai 06 Des 00.00 WIB
exports.validateTrips = (req, res, next) => {
  const { date } = req.query;
  let start;

  if (date === undefined) {
    start = Math.floor((Date.now() + WIB_OFFSET_MS) / DAY_MS) * DAY_MS;
  } else {
    const match = typeof date === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    start = match ? Date.UTC(match[1], match[2] - 1, match[3]) : NaN;
    // Tanggal seperti 2026-02-31 digeser JavaScript, jadi dicocokkan ulang
    if (Number.isNaN(start) || new Date(start).toISOString().slice(0, 10) !== date) {
      throw new AppError(400, 'Parameter date harus berformat YYYY-MM-DD');
    }
  }

  req.day = {
    date: new Date(start).toISOString().slice(0, 10),
    from: new Date(start - WIB_OFFSET_MS),
    to: new Date(start - WIB_OFFSET_MS + DAY_MS),
  };
  next();
};

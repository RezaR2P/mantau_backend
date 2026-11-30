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

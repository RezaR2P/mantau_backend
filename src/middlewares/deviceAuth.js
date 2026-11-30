const crypto = require('crypto');
const deviceModel = require('../models/deviceModel');
const AppError = require('../utils/AppError');

module.exports = async (req, res, next) => {
  const serial = req.get('X-Device-Serial') || '';
  const key = req.get('X-Device-Key') || '';
  const hash = crypto.createHash('sha256').update(key).digest('hex');

  const device = await deviceModel.findByCredentials(serial, hash);
  if (!device) throw new AppError(401, 'Perangkat tidak dikenal');

  req.device = device;
  next();
};

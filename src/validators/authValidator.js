const AppError = require('../utils/AppError');

const isText = (value) => typeof value === 'string' && value.trim().length > 0;

const readCredentials = (body) => {
  const { email, password } = body || {};
  if (!isText(email) || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new AppError(400, 'Format email tidak valid');
  }
  // bcrypt hanya memproses 72 byte pertama
  if (!isText(password) || Buffer.byteLength(password) > 72) {
    throw new AppError(400, 'Password wajib diisi, maksimal 72 byte');
  }
  return { email: email.trim().toLowerCase(), password };
};

exports.validateLogin = (req, res, next) => {
  req.body = readCredentials(req.body);
  next();
};

exports.validateRegister = (req, res, next) => {
  const { name } = req.body || {};
  const credentials = readCredentials(req.body);
  if (!isText(name) || name.trim().length > 100) throw new AppError(400, 'Nama wajib diisi, maksimal 100 karakter');
  if (credentials.password.length < 8) throw new AppError(400, 'Password minimal 8 karakter');
  req.body = { name: name.trim(), ...credentials };
  next();
};

exports.validateRefresh = (req, res, next) => {
  if (!isText(req.body?.refresh_token)) throw new AppError(400, 'refresh_token wajib diisi');
  next();
};

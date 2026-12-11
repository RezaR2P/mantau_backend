const tokenService = require('../services/tokenService');
const sessionModel = require('../models/sessionModel');
const AppError = require('../utils/AppError');

module.exports = async (req, res, next) => {
  const [scheme, token] = (req.get('Authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Token tidak ditemukan');

  let payload;
  try {
    payload = tokenService.verifyAccessToken(token);
  } catch {
    throw new AppError(401, 'Token tidak valid atau kedaluwarsa');
  }

  const userId = Number(payload.sub);
  if (!(await sessionModel.isActive(payload.sid, userId))) {
    throw new AppError(401, 'Sesi sudah berakhir');
  }

  req.user = { id: userId, sessionId: payload.sid, expiresAt: payload.exp * 1000 };
  next();
};

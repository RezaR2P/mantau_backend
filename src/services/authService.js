const bcrypt = require('bcrypt');
const userModel = require('../models/userModel');
const sessionModel = require('../models/sessionModel');
const tokenService = require('./tokenService');
const AppError = require('../utils/AppError');

const ROUNDS = 12;
// Dipakai saat email tidak ditemukan agar waktu respons tetap serupa
const DUMMY_HASH = bcrypt.hashSync('bukan-password-asli', ROUNDS);

const toPublicUser = (user) => ({
  id: `usr_${String(user.id).padStart(3, '0')}`,
  name: user.name,
  email: user.email,
  avatar_url: user.avatar_url,
  created_at: user.created_at.toISOString(),
});

const respond = async (user) => ({
  user: toPublicUser(user),
  token: await tokenService.createSession(user.id),
});

exports.register = async ({ name, email, password }) => {
  const passwordHash = await bcrypt.hash(password, ROUNDS);
  try {
    return await respond(await userModel.create({ name, email, passwordHash }));
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new AppError(409, 'Email sudah terdaftar');
    throw err;
  }
};

exports.login = async ({ email, password }) => {
  const user = await userModel.findByEmail(email);
  const valid = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !valid) throw new AppError(401, 'Email atau password salah');
  return respond(user);
};

exports.refresh = async (refreshToken) => {
  const session = await sessionModel.findByTokenHash(tokenService.hashToken(refreshToken));
  if (!session || !(await sessionModel.revoke(session.id))) {
    throw new AppError(401, 'Refresh token tidak valid');
  }
  return respond(await userModel.findById(session.user_id));
};

exports.logout = (sessionId) => sessionModel.revoke(sessionId);

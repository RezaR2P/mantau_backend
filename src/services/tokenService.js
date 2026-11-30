const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const sessionModel = require('../models/sessionModel');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const createSession = async (userId) => {
  const sessionId = crypto.randomUUID();
  const refreshToken = crypto.randomBytes(48).toString('base64url');

  await sessionModel.create({
    id: sessionId,
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.refreshTokenDays * 86400000),
  });

  const accessToken = jwt.sign({ sid: sessionId }, env.jwtSecret, {
    algorithm: 'HS256', subject: String(userId), expiresIn: env.accessTokenTtl,
  });

  return { access_token: accessToken, refresh_token: refreshToken, expires_in: env.accessTokenTtl };
};

const verifyAccessToken = (token) =>
  jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });

module.exports = { hashToken, createSession, verifyAccessToken };

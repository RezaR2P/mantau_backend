const authService = require('../services/authService');

exports.register = async (req, res) => {
  res.status(201).json({ status: 'success', data: await authService.register(req.body) });
};

exports.login = async (req, res) => {
  res.json({ status: 'success', data: await authService.login(req.body) });
};

exports.refresh = async (req, res) => {
  res.json({ status: 'success', data: await authService.refresh(req.body.refresh_token) });
};

exports.logout = async (req, res) => {
  await authService.logout(req.user.sessionId);
  res.json({ status: 'success', message: 'Berhasil logout' });
};

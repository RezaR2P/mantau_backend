const locationModel = require('../models/locationModel');

exports.storeLocation = async (req, res) => {
  await locationModel.create({ deviceId: req.device.id, ...req.location });
  res.status(201).json({ status: 'success' });
};

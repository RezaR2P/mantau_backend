const locationModel = require('../models/locationModel');
const geofenceService = require('../services/geofenceService');

exports.storeLocation = async (req, res) => {
  await locationModel.create({ deviceId: req.device.id, ...req.location });

  // Lokasi sudah tersimpan, jadi kegagalan pengecekan geofence tidak boleh menggagalkan kiriman
  try {
    await geofenceService.check({ deviceId: req.device.id, ...req.location });
  } catch (err) {
    console.error('Pengecekan geofence gagal:', err);
  }

  res.status(201).json({ status: 'success' });
};

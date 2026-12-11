const locationModel = require('../models/locationModel');
const geofenceService = require('../services/geofenceService');
const realtime = require('../services/realtimeService');

exports.storeLocation = async (req, res) => {
  await locationModel.create({ deviceId: req.device.id, ...req.location });

  // Tidak ditunggu dan tidak pernah gagal: pengguna yang sedang terhubung langsung melihat posisi baru
  realtime.vehicleUpdatedByDevice(req.device.id);

  // Lokasi sudah tersimpan, jadi kegagalan pengecekan geofence tidak boleh menggagalkan kiriman
  try {
    await geofenceService.check({ deviceId: req.device.id, ...req.location });
  } catch (err) {
    console.error('Pengecekan geofence gagal:', err);
  }

  res.status(201).json({ status: 'success' });
};

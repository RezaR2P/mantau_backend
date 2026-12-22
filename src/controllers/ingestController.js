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

// Batch titik dari buffer offline perangkat (setelah koneksi kembali).
// Duplikat (device_id, recorded_at) dilewati, bukan error, supaya perangkat
// aman mengirim ulang tanpa tahu mana yang sudah sampai.
exports.storeLocations = async (req, res) => {
  // Semua titik bisa tertolak per-titik (mis. recorded_at masa depan):
  // tetap 201 dengan rejected terhitung, supaya firmware membuang batch
  // rusak itu dari antrian dan lanjut ke titik berikutnya.
  const inserted = req.locations.length === 0
    ? 0
    : await locationModel.createMany(req.device.id, req.locations);

  if (req.locations.length > 0) {
    realtime.vehicleUpdatedByDevice(req.device.id);

    // Geofence hanya dicek untuk titik terbaru: titik lama dari buffer tidak
    // boleh memicu notifikasi masuk/keluar area yang sudah lewat.
    const latest = req.locations.reduce((a, b) => (b.recordedAt > a.recordedAt ? b : a));
    try {
      await geofenceService.check({ deviceId: req.device.id, ...latest });
    } catch (err) {
      console.error('Pengecekan geofence gagal:', err);
    }
  }

  res.status(201).json({
    status: 'success',
    received: req.locations.length + req.duplicates + req.rejected,
    inserted,
    duplicates: req.duplicates + (req.locations.length - inserted),
    rejected: req.rejected,
  });
};

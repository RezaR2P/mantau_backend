const vehicleModel = require('../models/vehicleModel');
const locationModel = require('../models/locationModel');
const startOfToday = require('../utils/startOfToday');

exports.stats = async (req, res) => {
  const [summary, distanceKm] = await Promise.all([
    vehicleModel.summarize(req.user.id),
    locationModel.sumDistanceKm(req.user.id, startOfToday()),
  ]);

  res.json({
    status: 'success',
    data: {
      total_vehicles: summary.total,
      active_vehicles: summary.active,
      idle_vehicles: summary.idle,
      offline_vehicles: summary.offline,
      // Selalu 0 sampai fitur peringatan dan notifikasi dibuat
      alert_count: 0,
      unread_notifications: 0,
      total_distance_today_km: Math.round(distanceKm * 10) / 10,
      total_devices: summary.totalDevices,
      online_devices: summary.onlineDevices,
    },
  });
};

const vehicleModel = require('../models/vehicleModel');
const locationModel = require('../models/locationModel');
const notificationModel = require('../models/notificationModel');
const startOfToday = require('../utils/startOfToday');

exports.stats = async (req, res) => {
  const [summary, distanceKm, unread] = await Promise.all([
    vehicleModel.summarize(req.user.id),
    locationModel.sumDistanceKm(req.user.id, startOfToday()),
    notificationModel.countUnread(req.user.id),
  ]);

  res.json({
    status: 'success',
    data: {
      total_vehicles: summary.total,
      active_vehicles: summary.active,
      idle_vehicles: summary.idle,
      offline_vehicles: summary.offline,
      // Peringatan aktif belum dibuat, jadi selalu 0
      alert_count: 0,
      unread_notifications: unread,
      total_distance_today_km: Math.round(distanceKm * 10) / 10,
      total_devices: summary.totalDevices,
      online_devices: summary.onlineDevices,
    },
  });
};

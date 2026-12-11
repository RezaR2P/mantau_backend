// Menyusun muatan kejadian realtime lalu menyiarkannya ke pemilik data.
// Tidak pernah melempar galat: kegagalan realtime tidak boleh menggagalkan
// kiriman lokasi dari perangkat.

const createRealtime = ({ bus, loaders }) => {
  const safe = (label, fn) => async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      console.error(`Siaran realtime gagal (${label}):`, err);
    }
  };

  // Dari data perangkat (kiriman lokasi). Dilewati jika pemiliknya tidak sedang terhubung.
  const vehicleUpdatedByDevice = safe('vehicle.updated', async (deviceId) => {
    const owner = await loaders.vehicleOwnerByDevice(deviceId);
    if (!owner || !bus.hasSubscribers(owner.userId)) return;
    const vehicle = await loaders.vehicle(owner.vehicleId, owner.userId);
    if (vehicle) bus.publish(owner.userId, 'vehicle.updated', { vehicle });
  });

  // Dari pemantau offline: id kendaraan dan pemiliknya sudah diketahui
  const vehicleUpdated = safe('vehicle.updated', async (vehicleId, userId) => {
    if (!bus.hasSubscribers(userId)) return;
    const vehicle = await loaders.vehicle(vehicleId, userId);
    if (vehicle) bus.publish(userId, 'vehicle.updated', { vehicle });
  });

  const notificationCreated = safe('notification.created', async (userId, notificationId) => {
    if (!bus.hasSubscribers(userId)) return;
    const [notification, unreadCount] = await Promise.all([
      loaders.notification(notificationId, userId),
      loaders.unreadCount(userId),
    ]);
    if (notification) {
      bus.publish(userId, 'notification.created', {
        notification,
        unread_count: unreadCount,
      });
    }
  });

  return { vehicleUpdatedByDevice, vehicleUpdated, notificationCreated };
};

// Model dimuat saat dipakai agar modul ini bisa diuji tanpa database
const defaultLoaders = {
  vehicleOwnerByDevice: (deviceId) => require('../models/vehicleModel').findOwnerByDevice(deviceId),
  vehicle: async (vehicleId, userId) => {
    const row = await require('../models/vehicleModel').findById(vehicleId, userId);
    return row ? require('../utils/serializers').toVehicle(row) : null;
  },
  notification: async (id, userId) => {
    const row = await require('../models/notificationModel').findById(id, userId);
    return row ? require('../utils/serializers').toNotification(row) : null;
  },
  unreadCount: (userId) => require('../models/notificationModel').countUnread(userId),
};

module.exports = createRealtime({ bus: require('./eventBus'), loaders: defaultLoaders });
module.exports.createRealtime = createRealtime;

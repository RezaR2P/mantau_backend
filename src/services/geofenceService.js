const geofenceModel = require('../models/geofenceModel');
const notificationModel = require('../models/notificationModel');
const isInsideArea = require('../utils/geofenceArea');
const { parseData } = require('../utils/serializers');
const geofenceEvent = require('../utils/geofenceEvent');
const realtime = require('./realtimeService');

// Data yang lebih lama dari ini tidak dinilai agar kiriman tertunda tidak memicu notifikasi palsu
const MAX_AGE_MS = 5 * 60 * 1000;

const TEXT = {
  enter: { type: 'geofence_enter', title: 'Masuk Area', verb: 'masuk ke' },
  exit: { type: 'geofence_exit', title: 'Keluar Area', verb: 'keluar dari' },
};

const check = async ({ deviceId, latitude, longitude, recordedAt }) => {
  if (Date.now() - recordedAt.getTime() > MAX_AGE_MS) return;

  const rows = await geofenceModel.findActiveForDevice(deviceId);
  for (const row of rows) {
    const inside = isInsideArea({
      shape: row.shape,
      latitude: row.latitude,
      longitude: row.longitude,
      radiusMeters: row.radius_meters,
      polygon: row.shape === 'polygon' ? parseData(row.polygon) : null,
    }, { latitude, longitude });
    const previous = row.is_inside === null ? null : Boolean(row.is_inside);
    if (previous === inside) continue;

    const changed = await geofenceModel.setInside(row.geofence_id, row.vehicle_id, previous, inside);
    const event = changed ? geofenceEvent(previous, inside, row.type) : null;
    if (!event) continue;

    const notificationId = await notificationModel.create({
      userId: row.user_id,
      vehicleId: row.vehicle_id,
      type: TEXT[event].type,
      title: TEXT[event].title,
      message: `${row.plate_number} ${TEXT[event].verb} ${row.geofence_name}`,
      data: {
        geofence_id: `geo_${String(row.geofence_id).padStart(3, '0')}`,
        geofence_name: row.geofence_name,
        latitude,
        longitude,
      },
    });
    realtime.notificationCreated(row.user_id, notificationId);
  }
};

module.exports = { check };

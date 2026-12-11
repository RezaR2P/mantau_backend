const db = require('../config/database');
const notificationModel = require('../models/notificationModel');
const realtime = require('../services/realtimeService');

const OFFLINE_AFTER_MS = 10 * 60 * 1000;
// Perangkat yang sudah mati lebih lama dari ini tidak diberitahukan lagi
const IGNORE_AFTER_MS = 24 * 60 * 60 * 1000;
const INTERVAL_MS = 60 * 1000;

// Satu notifikasi per periode offline: dicatat jika belum ada sejak data terakhir
const run = async () => {
  const now = Date.now();
  const [rows] = await db.query(
    `SELECT v.id AS vehicle_id, v.user_id, d.id AS device_id, d.serial_number, last.recorded_at
     FROM vehicles v
     JOIN devices d ON d.id = v.device_id
     JOIN (SELECT device_id, MAX(recorded_at) AS recorded_at
           FROM locations GROUP BY device_id) last ON last.device_id = d.id
     WHERE v.user_id IS NOT NULL
       AND last.recorded_at < ? AND last.recorded_at > ?
       AND NOT EXISTS (
         SELECT 1 FROM notifications n
         WHERE n.vehicle_id = v.id AND n.type = 'device_offline'
           AND n.created_at >= last.recorded_at)`,
    [new Date(now - OFFLINE_AFTER_MS), new Date(now - IGNORE_AFTER_MS)]);

  for (const row of rows) {
    const minutes = Math.floor((now - row.recorded_at.getTime()) / 60000);
    const notificationId = await notificationModel.create({
      userId: row.user_id,
      vehicleId: row.vehicle_id,
      type: 'device_offline',
      title: 'Perangkat Offline',
      message: `${row.serial_number} tidak mengirim sinyal sejak ${minutes} menit`,
      data: {
        device_id: `dev_${String(row.device_id).padStart(3, '0')}`,
        last_seen_at: row.recorded_at.toISOString(),
      },
    });
    // Status kendaraan berubah menjadi offline: kabari pengguna yang sedang terhubung
    realtime.vehicleUpdated(row.vehicle_id, row.user_id);
    realtime.notificationCreated(row.user_id, notificationId);
  }
};

const start = () => {
  const timer = setInterval(() => {
    run().catch((err) => console.error('Pemantau offline gagal:', err));
  }, INTERVAL_MS);
  timer.unref();
};

module.exports = { run, start };

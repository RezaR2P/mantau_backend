const publicId = require('./publicId');

const toNumber = (value) => (value === null ? null : Number(value));

// MariaDB mengembalikan kolom JSON sebagai teks, MySQL sebagai objek
const parseData = (value) => (typeof value === 'string' ? JSON.parse(value) : value);

const toVehicle = (row) => ({
  id: publicId.format('vhc', row.id),
  name: row.name,
  plate_number: row.plate_number,
  type: row.type,
  device_id: row.device_id === null ? null : publicId.format('dev', row.device_id),
  status: row.status,
  location: row.recorded_at === null ? null : {
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    address: null,
    heading: toNumber(row.heading),
    // Status diam berarti kecepatan terakhir sudah tidak berlaku
    speed_kmh: row.status === 'idle' && row.speed_kmh !== null ? 0 : toNumber(row.speed_kmh),
    updated_at: row.recorded_at.toISOString(),
  },
  stats: null,
});

const toNotification = (row) => ({
  id: publicId.format('notif', row.id),
  type: row.type,
  title: row.title,
  message: row.message,
  vehicle_id: row.vehicle_id === null ? null : publicId.format('vhc', row.vehicle_id),
  is_read: Boolean(row.is_read),
  data: parseData(row.data) ?? {},
  created_at: row.created_at.toISOString(),
});

module.exports = { toNumber, parseData, toVehicle, toNotification };

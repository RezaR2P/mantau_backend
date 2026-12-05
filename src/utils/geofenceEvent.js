/**
 * Menentukan kejadian dari perubahan posisi: 'enter', 'exit', atau null.
 * previous bernilai null jika posisi sebelumnya belum diketahui, dan saat itu
 * tidak ada kejadian karena kendaraan belum tentu berpindah.
 */
const geofenceEvent = (previous, inside, type) => {
  if (previous === null || previous === inside) return null;
  const event = inside ? 'enter' : 'exit';
  return type === 'both' || type === event ? event : null;
};

module.exports = geofenceEvent;

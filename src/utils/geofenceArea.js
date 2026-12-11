const { distanceKm, pointInPolygon } = require('./geo');

// Apakah titik ada di dalam geofence (lingkaran atau poligon).
// area: { shape, latitude, longitude, radiusMeters, polygon }
module.exports = (area, point) => {
  const center = { latitude: Number(area.latitude), longitude: Number(area.longitude) };
  const withinRadius = distanceKm(center, point) * 1000 <= area.radiusMeters;

  if (area.shape !== 'polygon') return withinRadius;
  // Jari-jari pembatas dipakai sebagai penyaring cepat sebelum ray casting
  return withinRadius && pointInPolygon(point, area.polygon);
};

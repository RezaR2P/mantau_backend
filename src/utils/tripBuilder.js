const { distanceKm } = require('./geo');

// Di bawah kecepatan ini kendaraan dianggap diam (pergeseran GPS)
const MOVING_KMH = 3;
// Berhenti selama ini atau lebih mengakhiri perjalanan
const STOP_MS = 3 * 60 * 1000;
// Data yang terputus selama ini juga mengakhiri perjalanan
const MAX_GAP_MS = 10 * 60 * 1000;
// Perjalanan yang lebih pendek dari ini dibuang
const MIN_DISTANCE_KM = 0.05;

const isMoving = (point) => point.speedKmh !== null && point.speedKmh >= MOVING_KMH;

const summarize = (points) => {
  let distance = 0;
  let maxSpeed = 0;
  points.forEach((point, i) => {
    if (i > 0) distance += distanceKm(points[i - 1], point);
    if (point.speedKmh !== null) maxSpeed = Math.max(maxSpeed, point.speedKmh);
  });

  const durationMs = points.at(-1).time - points[0].time;
  const hours = durationMs / 3600000;
  return {
    points,
    distanceKm: distance,
    durationMinutes: Math.round(durationMs / 60000),
    maxSpeedKmh: maxSpeed,
    avgSpeedKmh: hours > 0 ? distance / hours : 0,
  };
};

/**
 * Memecah titik lokasi (urut waktu) menjadi perjalanan.
 * Setiap titik: { latitude, longitude, speedKmh, time (ms) }.
 */
exports.buildTrips = (points) => {
  const trips = [];
  let current = [];
  let pending = []; // titik diam yang belum pasti bagian perjalanan
  let lastMovingTime = 0;
  let previousTime = null;

  const close = () => {
    if (current.length > 1) {
      const trip = summarize(current);
      if (trip.distanceKm >= MIN_DISTANCE_KM) trips.push(trip);
    }
    current = [];
    pending = [];
  };

  for (const point of points) {
    if (previousTime !== null && point.time - previousTime > MAX_GAP_MS) close();
    previousTime = point.time;

    if (isMoving(point)) {
      current.push(...pending, point);
      pending = [];
      lastMovingTime = point.time;
    } else if (current.length > 0) {
      if (point.time - lastMovingTime >= STOP_MS) close();
      else pending.push(point);
    }
  }
  close();
  return trips;
};

// Menyisakan paling banyak `max` titik dengan titik awal dan akhir tetap ada
exports.downsample = (points, max) => {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
};

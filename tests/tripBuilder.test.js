const test = require('node:test');
const assert = require('node:assert/strict');
const { buildTrips, downsample } = require('../src/utils/tripBuilder');

const T0 = Date.parse('2026-12-05T01:00:00Z');
// Titik tiap 30 detik; lintang bertambah 0.001 (sekitar 111 m) saat bergerak
const track = (steps) => {
  const points = [];
  let lat = -6.2;
  let time = T0;
  for (const [count, speed, gapMs = 30000] of steps) {
    for (let i = 0; i < count; i++) {
      time += gapMs;
      if (speed > 0) lat += 0.001;
      points.push({ latitude: lat, longitude: 106.8, speedKmh: speed, time });
    }
  }
  return points;
};

test('satu perjalanan terus menerus', () => {
  const trips = buildTrips(track([[20, 40]]));
  assert.equal(trips.length, 1);
  assert.equal(trips[0].points.length, 20);
  assert.ok(Math.abs(trips[0].distanceKm - 19 * 0.111) < 0.05);
  assert.equal(trips[0].maxSpeedKmh, 40);
});

test('berhenti 3 menit atau lebih memisahkan perjalanan', () => {
  const trips = buildTrips(track([[10, 40], [8, 0], [10, 40]]));
  assert.equal(trips.length, 2);
});

test('berhenti singkat tetap satu perjalanan', () => {
  const trips = buildTrips(track([[10, 40], [3, 0], [10, 40]]));
  assert.equal(trips.length, 1);
  assert.equal(trips[0].points.length, 23);
});

test('kendaraan diam dengan GPS bergeser tidak jadi perjalanan', () => {
  assert.equal(buildTrips(track([[30, 1]])).length, 0);
});

test('data terputus lebih dari 10 menit memisahkan perjalanan', () => {
  const trips = buildTrips(track([[10, 40], [10, 40, 30000]]).map((p, i) =>
    i >= 10 ? { ...p, time: p.time + 15 * 60000 } : p));
  assert.equal(trips.length, 2);
});

test('downsample menjaga titik awal dan akhir', () => {
  const points = Array.from({ length: 1000 }, (_, i) => i);
  const result = downsample(points, 300);
  assert.equal(result.length, 300);
  assert.equal(result[0], 0);
  assert.equal(result.at(-1), 999);
});

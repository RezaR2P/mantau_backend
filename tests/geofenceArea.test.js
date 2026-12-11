const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../src/utils/geo');
const isInside = require('../src/utils/geofenceArea');

test('lingkaran: dalam dan luar radius', () => {
  const area = { shape: 'circle', latitude: -6.9, longitude: 107.6, radiusMeters: 200, polygon: null };
  assert.equal(isInside(area, { latitude: -6.9005, longitude: 107.6 }), true);
  assert.equal(isInside(area, { latitude: -6.9030, longitude: 107.6 }), false);
});

test('shape tidak diketahui diperlakukan sebagai lingkaran (data lama)', () => {
  const area = { shape: undefined, latitude: -6.9, longitude: 107.6, radiusMeters: 200 };
  assert.equal(isInside(area, { latitude: -6.9, longitude: 107.6 }), true);
});

test('poligon: memakai bentuk, bukan lingkaran pembatas', () => {
  const polygon = [
    { latitude: 0.0000, longitude: 0.0000 }, { latitude: 0.0000, longitude: 0.0020 },
    { latitude: 0.0010, longitude: 0.0020 }, { latitude: 0.0010, longitude: 0.0010 },
    { latitude: 0.0020, longitude: 0.0010 }, { latitude: 0.0020, longitude: 0.0000 },
  ];
  const center = geo.polygonCentroid(polygon);
  const area = {
    shape: 'polygon',
    latitude: center.latitude,
    longitude: center.longitude,
    radiusMeters: geo.boundingRadiusMeters(polygon, center),
    polygon,
  };
  assert.equal(isInside(area, { latitude: 0.0005, longitude: 0.0015 }), true);
  // di dalam lingkaran pembatas, tetapi di lekukan L
  assert.equal(isInside(area, { latitude: 0.0015, longitude: 0.0015 }), false);
  // jauh di luar
  assert.equal(isInside(area, { latitude: 0.5, longitude: 0.5 }), false);
});

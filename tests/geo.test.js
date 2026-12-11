const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../src/utils/geo');

// Persegi sekitar 200 m x 200 m di Bandung
const square = [
  { latitude: -6.9000, longitude: 107.6000 },
  { latitude: -6.9000, longitude: 107.6018 },
  { latitude: -6.9018, longitude: 107.6018 },
  { latitude: -6.9018, longitude: 107.6000 },
];

// Huruf L (cekung)
const lShape = [
  { latitude: 0.0000, longitude: 0.0000 },
  { latitude: 0.0000, longitude: 0.0020 },
  { latitude: 0.0010, longitude: 0.0020 },
  { latitude: 0.0010, longitude: 0.0010 },
  { latitude: 0.0020, longitude: 0.0010 },
  { latitude: 0.0020, longitude: 0.0000 },
];

test('titik di dalam dan di luar persegi', () => {
  assert.equal(geo.pointInPolygon({ latitude: -6.9009, longitude: 107.6009 }, square), true);
  assert.equal(geo.pointInPolygon({ latitude: -6.8990, longitude: 107.6009 }, square), false);
  assert.equal(geo.pointInPolygon({ latitude: -6.9009, longitude: 107.6030 }, square), false);
});

test('poligon cekung: lekukan berada di luar', () => {
  assert.equal(geo.pointInPolygon({ latitude: 0.0005, longitude: 0.0015 }, lShape), true);
  assert.equal(geo.pointInPolygon({ latitude: 0.0015, longitude: 0.0005 }, lShape), true);
  // di dalam kotak pembatas tetapi di lekukan L
  assert.equal(geo.pointInPolygon({ latitude: 0.0015, longitude: 0.0015 }, lShape), false);
});

test('titik tepat di tepi atau sudut dianggap di dalam', () => {
  assert.equal(geo.pointInPolygon({ latitude: -6.9000, longitude: 107.6009 }, square), true);
  assert.equal(geo.pointInPolygon(square[0], square), true);
});

test('urutan titik searah atau berlawanan jarum jam sama hasilnya', () => {
  const reversed = [...square].reverse();
  const inside = { latitude: -6.9009, longitude: 107.6009 };
  assert.equal(geo.pointInPolygon(inside, reversed), true);
  assert.equal(geo.polygonAreaSqm(reversed), geo.polygonAreaSqm(square));
});

test('luas persegi sekitar 200 x 200 meter', () => {
  const area = geo.polygonAreaSqm(square);
  assert.ok(area > 38000 && area < 42000, `luas ${area}`);
});

test('titik berat persegi ada di tengah', () => {
  const c = geo.polygonCentroid(square);
  assert.ok(Math.abs(c.latitude - -6.9009) < 1e-6);
  assert.ok(Math.abs(c.longitude - 107.6009) < 1e-6);
});

test('titik berat poligon tanpa luas jatuh ke rata-rata', () => {
  const line = [
    { latitude: 1, longitude: 1 }, { latitude: 2, longitude: 2 }, { latitude: 3, longitude: 3 },
  ];
  const c = geo.polygonCentroid(line);
  assert.equal(c.latitude, 2);
  assert.equal(c.longitude, 2);
});

test('jari-jari pembatas mencakup semua sudut', () => {
  const center = geo.polygonCentroid(square);
  const radius = geo.boundingRadiusMeters(square, center);
  for (const p of square) {
    assert.ok(geo.distanceKm(center, p) * 1000 <= radius);
  }
  assert.ok(radius > 120 && radius < 160, `radius ${radius}`);
});

test('poligon sederhana tidak berpotongan sendiri', () => {
  assert.equal(geo.hasSelfIntersection(square), false);
  assert.equal(geo.hasSelfIntersection(lShape), false);
});

test('bentuk pita (dasi) berpotongan sendiri', () => {
  const bowtie = [square[0], square[2], square[1], square[3]];
  assert.equal(geo.hasSelfIntersection(bowtie), true);
});

test('sisi yang bersentuhan di satu titik terdeteksi', () => {
  // sudut ke-4 menyentuh sisi pertama
  const touching = [
    { latitude: 0, longitude: 0 }, { latitude: 0, longitude: 2 },
    { latitude: 2, longitude: 2 }, { latitude: 0, longitude: 1 },
  ];
  assert.equal(geo.hasSelfIntersection(touching), true);
});

test('segitiga tidak pernah berpotongan sendiri', () => {
  assert.equal(geo.hasSelfIntersection(square.slice(0, 3)), false);
});

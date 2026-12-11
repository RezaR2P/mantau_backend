const test = require('node:test');
const assert = require('node:assert/strict');
const { validateGeofence } = require('../src/validators/geofenceValidator');

const run = (body) => {
  const req = { body };
  let called = false;
  validateGeofence(req, {}, () => { called = true; });
  return { req, called };
};
const fails = (body, pattern) => assert.throws(() => run(body), (err) => err.status === 400 && pattern.test(err.message));

const base = { name: 'Rumah', type: 'both', vehicle_ids: ['vhc_001'] };
const square = [
  { latitude: -6.9000, longitude: 107.6000 },
  { latitude: -6.9000, longitude: 107.6018 },
  { latitude: -6.9018, longitude: 107.6018 },
  { latitude: -6.9018, longitude: 107.6000 },
];

test('lingkaran tanpa shape tetap diterima (kompatibel)', () => {
  const { req, called } = run({ ...base, center: { latitude: -6.9, longitude: 107.6 }, radius_meters: 200 });
  assert.equal(called, true);
  assert.equal(req.geofence.shape, 'circle');
  assert.equal(req.geofence.polygon, null);
  assert.equal(req.geofence.radiusMeters, 200);
});

test('lingkaran tetap memvalidasi pusat dan radius', () => {
  fails({ ...base, radius_meters: 200 }, /pusat/i);
  fails({ ...base, center: { latitude: -6.9, longitude: 107.6 }, radius_meters: 10 }, /Radius/);
});

test('poligon diterima; pusat dan radius dihitung server', () => {
  const { req } = run({
    ...base, shape: 'polygon', polygon: square,
    center: { latitude: 0, longitude: 0 }, radius_meters: 1, // diabaikan
  });
  assert.equal(req.geofence.shape, 'polygon');
  assert.equal(req.geofence.polygon.length, 4);
  assert.ok(Math.abs(req.geofence.latitude - -6.9009) < 1e-6);
  assert.ok(req.geofence.radiusMeters > 100);
});

test('titik penutup yang sama dengan titik awal dibuang', () => {
  const { req } = run({ ...base, shape: 'polygon', polygon: [...square, square[0]] });
  assert.equal(req.geofence.polygon.length, 4);
});

test('jumlah titik harus 3 sampai 50', () => {
  fails({ ...base, shape: 'polygon', polygon: square.slice(0, 2) }, /3-50/);
  const many = Array.from({ length: 51 }, (_, i) => ({
    latitude: Math.cos(i / 8) * 0.01, longitude: Math.sin(i / 8) * 0.01,
  }));
  fails({ ...base, shape: 'polygon', polygon: many }, /3-50/);
});

test('titik di luar rentang atau bukan angka ditolak', () => {
  fails({ ...base, shape: 'polygon', polygon: [...square.slice(0, 3), { latitude: 95, longitude: 0 }] }, /tidak valid/);
  fails({ ...base, shape: 'polygon', polygon: [...square.slice(0, 3), { latitude: '1', longitude: '2' }] }, /tidak valid/);
  fails({ ...base, shape: 'polygon', polygon: [...square.slice(0, 3), null] }, /tidak valid/);
  fails({ ...base, shape: 'polygon' }, /daftar titik/);
});

test('sisi yang saling berpotongan ditolak', () => {
  fails({ ...base, shape: 'polygon', polygon: [square[0], square[2], square[1], square[3]] }, /berpotongan/);
});

test('poligon terlalu kecil ditolak', () => {
  const tiny = [
    { latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0.00001 }, { latitude: 0.00001, longitude: 0 },
  ];
  fails({ ...base, shape: 'polygon', polygon: tiny }, /Luas/);
});

test('poligon terlalu besar ditolak', () => {
  const huge = [
    { latitude: 0, longitude: 0 }, { latitude: 0, longitude: 2 }, { latitude: 2, longitude: 2 }, { latitude: 2, longitude: 0 },
  ];
  fails({ ...base, shape: 'polygon', polygon: huge }, /terlalu besar/);
});

test('shape tidak dikenal ditolak', () => {
  fails({ ...base, shape: 'bintang' }, /shape/);
});

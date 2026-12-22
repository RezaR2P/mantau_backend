const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLocation, validateLocations, MAX_BATCH } = require('../src/validators/locationValidator');

const runSingle = (body) => {
  const req = { body };
  let called = false;
  validateLocation(req, {}, () => { called = true; });
  return { req, called };
};
const runBatch = (body) => {
  const req = { body };
  let called = false;
  validateLocations(req, {}, () => { called = true; });
  return { req, called };
};
// Tanggal relatif terhadap sekarang agar test tidak basi
const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString();
const MENIT = 60 * 1000;
const HARI = 24 * 60 * MENIT;
const point = (recorded_at, extra = {}) => ({
  latitude: -6.9, longitude: 107.6, speed_kmh: 40, recorded_at, ...extra,
});

test('titik tunggal yang valid tetap diterima', () => {
  const at = iso(-MENIT);
  const { req, called } = runSingle(point(at));
  assert.equal(called, true);
  assert.equal(req.location.latitude, -6.9);
  assert.equal(req.location.recordedAt.toISOString(), at);
});

test('batch valid diterima dan terpetakan ke bentuk internal', () => {
  const { req, called } = runBatch({
    locations: [point(iso(-2 * MENIT)), point(iso(-MENIT), { heading: 90 })],
  });
  assert.equal(called, true);
  assert.equal(req.locations.length, 2);
  assert.equal(req.locations[1].heading, 90);
  assert.equal(req.duplicates, 0);
  assert.equal(req.rejected, 0);
});

test('duplikat recorded_at dalam satu batch dibuang, yang pertama dipertahankan', () => {
  const at = iso(-MENIT);
  const { req } = runBatch({
    locations: [
      point(at, { latitude: -6.9 }),
      point(at, { latitude: -6.8 }),
      point(iso(-MENIT / 2)),
    ],
  });
  assert.equal(req.locations.length, 2);
  assert.equal(req.locations[0].latitude, -6.9);
  assert.equal(req.duplicates, 1);
});

test('batch kosong, bukan array, atau melebihi batas ditolak', () => {
  for (const body of [{}, { locations: [] }, { locations: 'x' },
                      { locations: Array.from({ length: MAX_BATCH + 1 }, () => point(iso(-MENIT))) }]) {
    assert.throws(() => runBatch(body), (err) => err.status === 400);
  }
});

test('titik lama dari antrian offline tetap diterima (berhari-hari, bukan cuma <24 jam)', () => {
  for (const umur of [2 * HARI, 30 * HARI, 300 * HARI]) {
    const { req, called } = runBatch({ locations: [point(iso(-umur))] });
    assert.equal(called, true);
    assert.equal(req.locations.length, 1);
    assert.equal(req.rejected, 0);
  }
  const { called } = runSingle(point(iso(-7 * HARI)));
  assert.equal(called, true);
});

test('titik masa depan ditolak: tunggal 400, dalam batch dihitung rejected', () => {
  // Toleransi kecil (selisih jam) masih diterima
  assert.equal(runSingle(point(iso(2 * MENIT))).called, true);
  // Jauh di masa depan: kendaraan tidak boleh tak pernah terdeteksi offline
  assert.throws(() => runSingle(point(iso(HARI))), (err) => err.status === 400);
  assert.throws(() => runSingle(point(iso(365 * HARI))), (err) => err.status === 400);

  const { req, called } = runBatch({
    locations: [point(iso(-MENIT)), point(iso(HARI)), point(iso(-MENIT / 2))],
  });
  assert.equal(called, true);
  assert.equal(req.locations.length, 2);
  assert.equal(req.rejected, 1);
});

test('tanggal sampah sangat lama ditolak per-titik', () => {
  const { req } = runBatch({ locations: [point('1970-01-01T00:00:00Z'), point(iso(-MENIT))] });
  assert.equal(req.locations.length, 1);
  assert.equal(req.rejected, 1);
});

test('satu titik tidak valid tidak membuang titik sah lain dalam batch', () => {
  const { req, called } = runBatch({
    locations: [point(iso(-MENIT)), point('bukan-tanggal'), point(iso(-MENIT / 2), { latitude: 91 })],
  });
  assert.equal(called, true);
  assert.equal(req.locations.length, 1);
  assert.equal(req.rejected, 2);
});

test('batch yang semua titiknya tidak valid tetap lolos validator dengan rejected penuh', () => {
  // Controller menjawab 201 inserted=0 agar firmware membuang batch rusak
  // dari antrian, bukan macet mengulanginya selamanya.
  const { req, called } = runBatch({ locations: [point(iso(HARI)), point('bukan-tanggal')] });
  assert.equal(called, true);
  assert.equal(req.locations.length, 0);
  assert.equal(req.rejected, 2);
});

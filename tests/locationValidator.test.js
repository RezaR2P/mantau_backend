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
const point = (recorded_at, extra = {}) => ({
  latitude: -6.9, longitude: 107.6, speed_kmh: 40, recorded_at, ...extra,
});

test('titik tunggal yang valid tetap diterima', () => {
  const { req, called } = runSingle(point('2026-12-19T10:00:00Z'));
  assert.equal(called, true);
  assert.equal(req.location.latitude, -6.9);
  assert.equal(req.location.recordedAt.toISOString(), '2026-12-19T10:00:00.000Z');
});

test('batch valid diterima dan terpetakan ke bentuk internal', () => {
  const { req, called } = runBatch({
    locations: [point('2026-12-19T10:00:00Z'), point('2026-12-19T10:00:05Z', { heading: 90 })],
  });
  assert.equal(called, true);
  assert.equal(req.locations.length, 2);
  assert.equal(req.locations[1].heading, 90);
  assert.equal(req.duplicates, 0);
});

test('duplikat recorded_at dalam satu batch dibuang, yang pertama dipertahankan', () => {
  const { req } = runBatch({
    locations: [
      point('2026-12-19T10:00:00Z', { latitude: -6.9 }),
      point('2026-12-19T10:00:00Z', { latitude: -6.8 }),
      point('2026-12-19T10:00:05Z'),
    ],
  });
  assert.equal(req.locations.length, 2);
  assert.equal(req.locations[0].latitude, -6.9);
  assert.equal(req.duplicates, 1);
});

test('batch kosong, bukan array, atau melebihi batas ditolak', () => {
  for (const body of [{}, { locations: [] }, { locations: 'x' },
                      { locations: Array.from({ length: MAX_BATCH + 1 }, () => point('2026-12-19T10:00:00Z')) }]) {
    assert.throws(() => runBatch(body), (err) => err.status === 400);
  }
});

test('satu titik tidak valid menggagalkan seluruh batch', () => {
  assert.throws(
    () => runBatch({ locations: [point('2026-12-19T10:00:00Z'), point('bukan-tanggal')] }),
    (err) => err.status === 400);
  assert.throws(
    () => runBatch({ locations: [point('2026-12-19T10:00:00Z', { latitude: 91 })] }),
    (err) => err.status === 400);
});

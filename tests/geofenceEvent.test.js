const test = require('node:test');
const assert = require('node:assert/strict');
const geofenceEvent = require('../src/utils/geofenceEvent');

test('posisi pertama yang diketahui tidak menghasilkan kejadian', () => {
  assert.equal(geofenceEvent(null, true, 'both'), null);
  assert.equal(geofenceEvent(null, false, 'both'), null);
});

test('masuk dan keluar terdeteksi', () => {
  assert.equal(geofenceEvent(false, true, 'both'), 'enter');
  assert.equal(geofenceEvent(true, false, 'both'), 'exit');
});

test('tidak berubah berarti tidak ada kejadian', () => {
  assert.equal(geofenceEvent(true, true, 'both'), null);
});

test('tipe membatasi kejadian yang dilaporkan', () => {
  assert.equal(geofenceEvent(false, true, 'exit'), null);
  assert.equal(geofenceEvent(true, false, 'enter'), null);
  assert.equal(geofenceEvent(true, false, 'exit'), 'exit');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const p = require('../src/utils/deviceProvision');

test('nomor seri pertama jika belum ada perangkat', () => {
  assert.equal(p.nextSerial([]), 'MNT-001');
});

test('nomor seri berikutnya dari angka terbesar, bukan jumlah', () => {
  assert.equal(p.nextSerial(['MNT-001', 'MNT-002']), 'MNT-003');
  assert.equal(p.nextSerial(['MNT-001', 'MNT-010']), 'MNT-011');
});

test('awalan lain dan format bebas tidak ikut dihitung', () => {
  // tidak satu pun cocok dengan MNT-<angka>, jadi mulai dari 001
  assert.equal(p.nextSerial(['TRK-007', 'MNT-abc', 'XMNT-009', 'MNT-002-B']), 'MNT-001');
  assert.equal(p.nextSerial(['TRK-007', 'MNT-004', 'MNT-abc']), 'MNT-005');
  assert.equal(p.nextSerial(['MNT-001', 'TRK-007'], 'TRK'), 'TRK-008');
});

test('awalan dicocokkan tanpa membedakan huruf besar kecil dan dicetak kapital', () => {
  assert.equal(p.nextSerial(['mnt-004'], 'mnt'), 'MNT-005');
});

test('lebih dari tiga digit tetap berurutan', () => {
  assert.equal(p.nextSerial(['MNT-999']), 'MNT-1000');
});

test('awalan tidak valid ditolak', () => {
  assert.throws(() => p.nextSerial([], 'M'), /Awalan/);
  assert.throws(() => p.nextSerial([], 'MNT.*'), /Awalan/);
});

test('tautan klaim bisa dibuat lalu dibaca kembali', () => {
  const key = 'abcDEF123_-abcDEF123_-abcDEF12';
  const uri = p.claimUri('MNT-002', key);
  assert.equal(uri, `mantau://claim?serial=MNT-002&key=${key}`);
  assert.deepEqual(p.parseClaimUri(uri), { serial: 'MNT-002', key });
});

test('tautan klaim yang tidak valid ditolak', () => {
  const key = 'abcDEF123_-abcDEF123_-abcDEF12';
  assert.equal(p.parseClaimUri('https://claim?serial=MNT-002&key=' + key), null);
  assert.equal(p.parseClaimUri('mantau://lain?serial=MNT-002&key=' + key), null);
  assert.equal(p.parseClaimUri('mantau://claim?serial=MNT-002'), null);
  assert.equal(p.parseClaimUri(`mantau://claim?serial=MN%20T&key=${key}`), null);
  assert.equal(p.parseClaimUri('mantau://claim?serial=MNT-002&key=pendek'), null);
  assert.equal(p.parseClaimUri('bukan tautan'), null);
  assert.equal(p.parseClaimUri(''), null);
});

test('potongan config.h memuat serial dan kunci', () => {
  assert.equal(
    p.configSnippet('MNT-002', 'kunci'),
    '#define DEVICE_SERIAL "MNT-002"\n#define DEVICE_KEY    "kunci"');
});

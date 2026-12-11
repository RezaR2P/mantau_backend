const test = require('node:test');
const assert = require('node:assert/strict');
const { formatEvent, formatComment, formatRetry } = require('../src/utils/sse');

test('kejadian berformat event dan data satu baris', () => {
  assert.equal(formatEvent('ready', { a: 1 }), 'event: ready\ndata: {"a":1}\n\n');
});

test('baris baru di dalam teks tidak memecah bingkai', () => {
  const frame = formatEvent('x', { message: 'baris1\nbaris2' });
  // hanya dua baris berisi (event, data) lalu satu baris kosong penutup
  assert.equal(frame.split('\n').length, 4);
  assert.deepEqual(JSON.parse(frame.split('\n')[1].slice(6)), { message: 'baris1\nbaris2' });
});

test('komentar dan retry', () => {
  assert.equal(formatComment('ping'), ': ping\n\n');
  assert.equal(formatRetry(5000), 'retry: 5000\n\n');
});

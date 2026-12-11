const test = require('node:test');
const assert = require('node:assert/strict');
const { createEventBus } = require('../src/services/eventBus');

const collector = () => {
  const received = [];
  return { received, send: (event, data) => received.push([event, data]), close() { this.closed = true; } };
};

test('kejadian hanya sampai ke pemiliknya', () => {
  const bus = createEventBus();
  const a = collector();
  const b = collector();
  bus.subscribe(1, a);
  bus.subscribe(2, b);

  bus.publish(1, 'vehicle.updated', { x: 1 });

  assert.deepEqual(a.received, [['vehicle.updated', { x: 1 }]]);
  assert.deepEqual(b.received, []);
});

test('beberapa koneksi satu pengguna sama-sama menerima', () => {
  const bus = createEventBus();
  const a = collector();
  const b = collector();
  bus.subscribe(1, a);
  bus.subscribe(1, b);
  assert.equal(bus.count(1), 2);

  bus.publish(1, 'ready', {});
  assert.equal(a.received.length, 1);
  assert.equal(b.received.length, 1);
});

test('berhenti berlangganan membersihkan data pengguna', () => {
  const bus = createEventBus();
  const a = collector();
  const off = bus.subscribe(1, a);
  assert.equal(bus.hasSubscribers(1), true);

  off();
  off(); // dua kali tidak apa-apa
  assert.equal(bus.hasSubscribers(1), false);
  assert.equal(bus.count(1), 0);

  bus.publish(1, 'ready', {});
  assert.deepEqual(a.received, []);
});

test('pelanggan yang error tidak mengganggu pelanggan lain', () => {
  const bus = createEventBus();
  const good = collector();
  bus.subscribe(1, { send() { throw new Error('putus'); }, close() {} });
  bus.subscribe(1, good);

  const original = console.error;
  console.error = () => {};
  try {
    bus.publish(1, 'ready', {});
  } finally {
    console.error = original;
  }
  assert.equal(good.received.length, 1);
});

test('closeAll menutup semua koneksi', () => {
  const bus = createEventBus();
  const a = collector();
  const b = collector();
  bus.subscribe(1, a);
  bus.subscribe(2, b);

  bus.closeAll();
  assert.equal(a.closed, true);
  assert.equal(b.closed, true);
});

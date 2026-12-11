const test = require('node:test');
const assert = require('node:assert/strict');
const { createEventBus } = require('../src/services/eventBus');
const { createRealtime } = require('../src/services/realtimeService');

const setup = (overrides = {}) => {
  const bus = createEventBus();
  const calls = [];
  const loaders = {
    vehicleOwnerByDevice: async (deviceId) => { calls.push(['owner', deviceId]); return { vehicleId: 3, userId: 7 }; },
    vehicle: async (vehicleId) => { calls.push(['vehicle', vehicleId]); return { id: 'vhc_003' }; },
    notification: async (id) => ({ id: `notif_${id}` }),
    unreadCount: async () => 4,
    ...overrides,
  };
  const events = [];
  bus.subscribe(7, { send: (event, data) => events.push([event, data]), close() {} });
  return { realtime: createRealtime({ bus, loaders }), bus, calls, events };
};

test('posisi baru disiarkan ke pemilik yang sedang terhubung', async () => {
  const { realtime, events } = setup();
  await realtime.vehicleUpdatedByDevice(11);
  assert.deepEqual(events, [['vehicle.updated', { vehicle: { id: 'vhc_003' } }]]);
});

test('tanpa pelanggan, data kendaraan tidak diambil dari database', async () => {
  const { realtime, bus, calls } = setup();
  // pemilik lain tidak punya koneksi
  const lonely = createRealtime({ bus, loaders: {
    vehicleOwnerByDevice: async () => ({ vehicleId: 9, userId: 99 }),
    vehicle: async () => { calls.push(['vehicle', 9]); return { id: 'x' }; },
  } });
  await lonely.vehicleUpdatedByDevice(1);
  assert.deepEqual(calls, []);
  void realtime;
});

test('perangkat tanpa pemilik diabaikan', async () => {
  const { realtime, events } = setup({ vehicleOwnerByDevice: async () => null });
  await realtime.vehicleUpdatedByDevice(11);
  assert.deepEqual(events, []);
});

test('notifikasi baru membawa jumlah belum dibaca', async () => {
  const { realtime, events } = setup();
  await realtime.notificationCreated(7, 5);
  assert.deepEqual(events, [['notification.created', {
    notification: { id: 'notif_5' }, unread_count: 4,
  }]]);
});

test('galat database tidak dilempar ke pemanggil', async () => {
  const { realtime, events } = setup({ vehicle: async () => { throw new Error('db mati'); } });
  const original = console.error;
  console.error = () => {};
  try {
    await realtime.vehicleUpdatedByDevice(11);
  } finally {
    console.error = original;
  }
  assert.deepEqual(events, []);
});

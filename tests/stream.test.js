const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const errorHandler = require('../src/middlewares/errorHandler');
const { createEventBus } = require('../src/services/eventBus');
const { createStream } = require('../src/controllers/streamController');

// Server sungguhan di port acak; autentikasi diganti pengguna tiruan
const start = async ({ expiresInMs = 60_000, heartbeatMs = 40, maxConnections = 2, active = true } = {}) => {
  const bus = createEventBus();
  const handler = createStream({
    bus,
    isSessionActive: async () => active,
    heartbeatMs,
    maxConnections,
  });
  const app = express();
  app.get('/stream', (req, res, next) => {
    req.user = { id: 7, sessionId: 's1', expiresAt: Date.now() + expiresInMs };
    next();
  }, handler);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const close = () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); });
  return { bus, port, close };
};

// Membuka stream dan mengumpulkan teks yang diterima
const open = (port) => new Promise((resolve, reject) => {
  const req = http.get({ port, path: '/stream' }, (res) => {
    const client = {
      res,
      text: '',
      ended: false,
      waitFor: (needle, timeout = 2000) => new Promise((ok, fail) => {
        const started = Date.now();
        const timer = setInterval(() => {
          if (client.text.includes(needle)) { clearInterval(timer); ok(); }
          else if (Date.now() - started > timeout) { clearInterval(timer); fail(new Error(`tidak muncul: ${needle}\n${client.text}`)); }
        }, 5);
      }),
      destroy: () => req.destroy(),
    };
    res.setEncoding('utf8');
    res.on('data', (chunk) => { client.text += chunk; });
    res.on('end', () => { client.ended = true; });
    res.on('error', () => {});
    resolve(client);
  });
  req.on('error', (err) => { if (err.code !== 'ECONNRESET') reject(err); });
});

test('header SSE benar dan event ready terkirim', async () => {
  const { port, close } = await start();
  try {
    const c = await open(port);
    assert.equal(c.res.statusCode, 200);
    assert.match(c.res.headers['content-type'], /^text\/event-stream/);
    assert.equal(c.res.headers['cache-control'], 'no-cache, no-transform');
    assert.equal(c.res.headers['x-accel-buffering'], 'no');
    await c.waitFor('event: ready');
    assert.match(c.text, /retry: 5000/);
    c.destroy();
  } finally { await close(); }
});

test('kejadian dari bus diteruskan ke klien', async () => {
  const { bus, port, close } = await start();
  try {
    const c = await open(port);
    await c.waitFor('event: ready');
    bus.publish(7, 'vehicle.updated', { vehicle: { id: 'vhc_001' } });
    await c.waitFor('event: vehicle.updated');
    await c.waitFor('"vhc_001"');
    bus.publish(8, 'vehicle.updated', { vehicle: { id: 'vhc_999' } });
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(!c.text.includes('vhc_999'));
    c.destroy();
  } finally { await close(); }
});

test('detak jantung dikirim berkala', async () => {
  const { port, close } = await start({ heartbeatMs: 30 });
  try {
    const c = await open(port);
    await c.waitFor(': ping');
    c.destroy();
  } finally { await close(); }
});

test('koneksi ke-N+1 ditolak dengan 429', async () => {
  const { port, close } = await start({ maxConnections: 2 });
  try {
    const a = await open(port);
    const b = await open(port);
    await a.waitFor('event: ready');
    await b.waitFor('event: ready');
    const c = await open(port);
    assert.equal(c.res.statusCode, 429);
    a.destroy(); b.destroy();
  } finally { await close(); }
});

test('koneksi diputus dibersihkan dari bus', async () => {
  const { bus, port, close } = await start();
  try {
    const c = await open(port);
    await c.waitFor('event: ready');
    assert.equal(bus.count(7), 1);
    c.destroy();
    const started = Date.now();
    while (bus.count(7) > 0 && Date.now() - started < 1000) await new Promise((r) => setTimeout(r, 10));
    assert.equal(bus.count(7), 0);
  } finally { await close(); }
});

test('token kedaluwarsa menutup stream dengan event expired', async () => {
  const { bus, port, close } = await start({ expiresInMs: 80 });
  try {
    const c = await open(port);
    await c.waitFor('event: expired');
    const started = Date.now();
    while (!c.ended && Date.now() - started < 1000) await new Promise((r) => setTimeout(r, 10));
    assert.equal(c.ended, true);
    assert.equal(bus.count(7), 0);
  } finally { await close(); }
});

test('sesi yang sudah keluar menutup stream', async () => {
  const { port, close } = await start({ active: false, heartbeatMs: 30 });
  try {
    const c = await open(port);
    await c.waitFor('event: expired');
  } finally { await close(); }
});

test('closeAll mengirim shutdown lalu menutup', async () => {
  const { bus, port, close } = await start();
  try {
    const c = await open(port);
    await c.waitFor('event: ready');
    bus.closeAll();
    await c.waitFor('event: shutdown');
  } finally { await close(); }
});

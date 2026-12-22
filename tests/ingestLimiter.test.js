const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createIngestLimiter } = require('../src/middlewares/ingestLimiter');

// Aplikasi mini: deviceAuth diganti header X-Test-Device agar limiter
// per-perangkat bisa diuji tanpa database.
const startApp = async (limiterOptions) => {
  const app = express();
  app.use((req, res, next) => {
    req.device = { id: Number(req.get('X-Test-Device') || 1) };
    next();
  });
  app.post('/ingest', createIngestLimiter(limiterOptions), (req, res) => {
    res.status(201).json({ status: 'success' });
  });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/ingest` };
};

const post = (url, deviceId) => fetch(url, {
  method: 'POST',
  headers: { 'X-Test-Device': String(deviceId) },
}).then((res) => res.status);

test('flush antrian sah tidak terblokir batas bawaan (60/menit)', async (t) => {
  const { server, url } = await startApp(); // batas produksi
  t.after(() => server.close());
  // Pola sah terpadat firmware: 12 titik tunggal + 12 batch flush per menit.
  // Uji 2x lipatnya (48 permintaan) sekaligus: semuanya harus 201.
  const statuses = [];
  for (let i = 0; i < 48; i += 1) statuses.push(await post(url, 1));
  assert.deepEqual([...new Set(statuses)], [201]);
});

test('perangkat yang membanjiri dibatasi 429, perangkat lain tidak ikut terblokir', async (t) => {
  const { server, url } = await startApp({ windowMs: 60 * 1000, limit: 5 });
  t.after(() => server.close());

  for (let i = 0; i < 5; i += 1) assert.equal(await post(url, 1), 201);
  assert.equal(await post(url, 1), 429);
  // Perangkat lain (kunci hitungan berbeda) tetap bisa mengirim
  assert.equal(await post(url, 2), 201);
  assert.equal(await post(url, 2), 201);
});

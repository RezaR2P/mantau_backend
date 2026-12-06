const app = require('./app');
const env = require('./config/env');
const db = require('./config/database');
const offlineMonitor = require('./jobs/offlineMonitor');

const server = app.listen(env.port, (err) => {
  if (err) throw err;
  console.log(`API di port ${env.port}`);
  offlineMonitor.start();
});

// Docker mengirim SIGTERM saat berhenti atau deploy: selesaikan permintaan yang berjalan dulu
const shutdown = (signal) => {
  console.log(`${signal} diterima, mematikan server`);
  const force = setTimeout(() => process.exit(1), 8000);
  force.unref();
  server.close(async () => {
    await db.end().catch(() => {});
    process.exit(0);
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

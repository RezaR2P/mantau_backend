const AppError = require('../utils/AppError');
const { formatEvent, formatComment, formatRetry } = require('../utils/sse');

const HEARTBEAT_MS = 25 * 1000; // batas diam Cloudflare sekitar 100 detik
const MAX_CONNECTIONS_PER_USER = 5;
const RETRY_MS = 5000;
// Klien yang tidak membaca: putuskan daripada menimbun data di memori
const MAX_BUFFERED_BYTES = 1024 * 1024;
const MAX_TIMER_MS = 2 ** 31 - 1;

const createStream = ({
  bus,
  isSessionActive,
  heartbeatMs = HEARTBEAT_MS,
  maxConnections = MAX_CONNECTIONS_PER_USER,
}) => async (req, res) => {
  const { id: userId, sessionId, expiresAt } = req.user;

  if (bus.count(userId) >= maxConnections) {
    throw new AppError(429, 'Terlalu banyak koneksi realtime');
  }

  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
  req.socket.setTimeout(0);
  req.socket.setNoDelay(true);

  let closed = false;
  let unsubscribe = () => {};
  let heartbeat;
  let expiry;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    unsubscribe();
    clearInterval(heartbeat);
    clearTimeout(expiry);
  };

  const write = (chunk) => {
    if (closed) return;
    res.write(chunk);
    if (res.writableLength > MAX_BUFFERED_BYTES) {
      cleanup();
      res.destroy();
    }
  };

  const finish = (event) => {
    if (closed) return;
    if (event) write(formatEvent(event, {}));
    cleanup();
    res.end();
  };

  unsubscribe = bus.subscribe(userId, {
    send: (event, data) => write(formatEvent(event, data)),
    close: () => finish('shutdown'),
  });

  req.on('close', cleanup);

  write(formatRetry(RETRY_MS));
  write(formatEvent('ready', {
    heartbeat_seconds: Math.round(heartbeatMs / 1000),
    expires_at: new Date(expiresAt).toISOString(),
  }));

  heartbeat = setInterval(async () => {
    write(formatComment('ping'));
    // Sesi yang sudah keluar tidak boleh terus menerima data
    try {
      if (!(await isSessionActive(sessionId, userId))) finish('expired');
    } catch (err) {
      console.error('Cek sesi stream gagal:', err.message);
    }
  }, heartbeatMs);

  // Token kedaluwarsa: tutup supaya klien tersambung ulang dengan token baru
  expiry = setTimeout(() => finish('expired'), Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMER_MS));
};

module.exports = {
  createStream,
  stream: createStream({
    bus: require('../services/eventBus'),
    isSessionActive: (sessionId, userId) => require('../models/sessionModel').isActive(sessionId, userId),
  }),
  HEARTBEAT_MS,
  MAX_CONNECTIONS_PER_USER,
};

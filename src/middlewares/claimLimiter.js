const rateLimit = require('express-rate-limit');

// Terpisah dari authLimiter agar percobaan login dan klaim perangkat tidak saling menghabiskan jatah
module.exports = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { status: 'error', message: 'Terlalu banyak percobaan, coba lagi nanti' },
});

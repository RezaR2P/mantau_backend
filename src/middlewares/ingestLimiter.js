const rateLimit = require('express-rate-limit');

// Batas kiriman per perangkat (bukan per IP: banyak perangkat bisa berbagi
// IP/NAT yang sama, dan yang perlu dibatasi adalah satu perangkat yang
// membanjiri server). Dipasang SETELAH deviceAuth agar req.device tersedia.
//
// Angka disesuaikan pola kirim firmware: siklus kirim 5 detik saat bergerak
// (12 permintaan/menit titik tunggal) + flush antrian 1 batch 20 titik per
// siklus yang sama (12 batch/menit) = maks sah ±24 permintaan/menit, dan
// antrian penuh 500 titik habis dalam ±25 siklus (±2 menit). Batas 60/menit
// memberi ruang 2,5x untuk retry tanpa pernah memblokir flush sah, tapi
// tetap memotong banjir dari perangkat/kunci yang bocor.
// Penyimpanan in-memory bawaan cukup untuk satu instance; hitungan reset
// saat server restart.
const createIngestLimiter = ({ windowMs = 60 * 1000, limit = 60 } = {}) => rateLimit({
  windowMs,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.device.id),
  message: { status: 'error', message: 'Terlalu banyak kiriman, coba lagi nanti' },
});

module.exports = createIngestLimiter();
module.exports.createIngestLimiter = createIngestLimiter;

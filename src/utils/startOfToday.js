// "Hari ini" mengikuti WIB (UTC+7), sedangkan database menyimpan waktu UTC
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

module.exports = (now = Date.now()) =>
  new Date(Math.floor((now + WIB_OFFSET_MS) / DAY_MS) * DAY_MS - WIB_OFFSET_MS);

// Format Server-Sent Events. Data selalu satu baris JSON, jadi tidak ada
// pemisah baris di dalamnya yang bisa memecah bingkai.

const formatEvent = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

// Komentar (diawali ':') diabaikan klien, dipakai agar koneksi tidak dianggap diam
const formatComment = (text) => `: ${text}\n\n`;

const formatRetry = (ms) => `retry: ${ms}\n\n`;

module.exports = { formatEvent, formatComment, formatRetry };

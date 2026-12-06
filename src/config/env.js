const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length)
  throw new Error(`Variabel .env belum diisi: ${missing.join(', ')}`);

if (process.env.JWT_SECRET.length < 32)
  throw new Error('JWT_SECRET minimal 32 karakter');

module.exports = {
  jwtSecret: process.env.JWT_SECRET,
  accessTokenTtl: 3600, // 1 jam
  refreshTokenDays: 30,
  port: Number(process.env.PORT) || 3000,
  // Jumlah proxy di depan API (Cloudflare Tunnel = 1), agar IP asli klien terbaca
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
};

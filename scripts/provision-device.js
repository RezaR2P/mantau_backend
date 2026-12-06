// Mendaftarkan perangkat baru dan mencetak kuncinya SATU KALI.
//   node scripts/provision-device.js MNT-002
// Kunci diisi ke firmware (DEVICE_KEY) dan dipakai pengguna saat menambah perangkat di aplikasi.
// Hanya hash-nya yang disimpan, jadi kunci yang hilang tidak bisa dilihat lagi.
const crypto = require('node:crypto');
const db = require('../src/config/database');

const main = async () => {
  const serial = (process.argv[2] || '').trim();
  if (!/^[A-Za-z0-9-]{3,50}$/.test(serial)) {
    throw new Error('Nomor seri wajib diisi: huruf, angka, dan tanda hubung, 3-50 karakter');
  }

  const key = crypto.randomBytes(24).toString('base64url');
  const hash = crypto.createHash('sha256').update(key).digest('hex');

  try {
    await db.execute('INSERT INTO devices (serial_number, api_key_hash) VALUES (?, ?)', [serial, hash]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new Error(`Nomor seri ${serial} sudah terdaftar`);
    throw err;
  }

  console.log(`Nomor seri : ${serial}`);
  console.log(`Kunci      : ${key}`);
  console.log('Simpan kunci ini sekarang, tidak akan ditampilkan lagi.');
};

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());

// Mendaftarkan perangkat baru dan mencetak kuncinya SATU KALI.
//
//   node scripts/provision-device.js MNT-002              nomor seri manual
//   node scripts/provision-device.js --auto               nomor seri berikutnya (MNT-NNN)
//   node scripts/provision-device.js --auto --count 5     lima perangkat sekaligus
//   node scripts/provision-device.js --auto --prefix TRK   awalan lain (TRK-001, ...)
//   node scripts/provision-device.js --auto --png ./provisioned   simpan juga QR sebagai PNG
//   node scripts/provision-device.js --auto --no-qr        tanpa QR di terminal
//
// Setiap perangkat menghasilkan: nomor seri, kunci, potongan config.h untuk firmware,
// dan QR berisi tautan klaim yang dipindai aplikasi. Hanya hash kunci yang disimpan,
// jadi kunci yang hilang tidak bisa dilihat lagi.
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { parseArgs } = require('node:util');
const QRCode = require('qrcode');
const db = require('../src/config/database');
const provision = require('../src/utils/deviceProvision');

const MAX_COUNT = 50;
const MAX_ATTEMPTS = 5;

const options = {
  auto: { type: 'boolean', default: false },
  count: { type: 'string', default: '1' },
  prefix: { type: 'string', default: 'MNT' },
  png: { type: 'string' },
  'no-qr': { type: 'boolean', default: false },
  help: { type: 'boolean', short: 'h', default: false },
};

const USAGE = `Pemakaian:
  provision-device.js <NOMOR-SERI>
  provision-device.js --auto [--count N] [--prefix AWALAN] [--png FOLDER] [--no-qr]`;

const readArgs = () => {
  const { values, positionals } = parseArgs({ options, allowPositionals: true });
  if (values.help) {
    console.log(USAGE);
    process.exit(0);
  }

  const count = /^\d+$/.test(values.count) ? Number(values.count) : 0;
  if (count < 1 || count > MAX_COUNT) throw new Error(`--count harus 1-${MAX_COUNT}`);

  if (values.auto) {
    if (positionals.length > 0) throw new Error('Pilih salah satu: nomor seri manual atau --auto');
    if (!provision.isValidPrefix(values.prefix)) throw new Error('--prefix harus 2-10 huruf');
    return { ...values, count, serials: null };
  }

  const serial = (positionals[0] || '').trim();
  if (count > 1) throw new Error('--count hanya bisa dipakai bersama --auto');
  if (!provision.isValidSerial(serial)) {
    throw new Error('Nomor seri wajib diisi: huruf, angka, dan tanda hubung, 3-50 karakter (atau pakai --auto)');
  }
  return { ...values, count, serials: [serial] };
};

const existingSerials = async (prefix) => {
  const [rows] = await db.execute(
    'SELECT serial_number FROM devices WHERE serial_number LIKE ?', [`${prefix}-%`]);
  return rows.map((row) => row.serial_number);
};

// Kembalian: { serial, key }. Pada --auto, bentrok nomor seri (dua proses bersamaan) dicoba lagi.
const insertDevice = async (serial, prefix) => {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const chosen = serial ?? provision.nextSerial(await existingSerials(prefix), prefix);
    const key = crypto.randomBytes(24).toString('base64url');
    const hash = crypto.createHash('sha256').update(key).digest('hex');

    try {
      await db.execute('INSERT INTO devices (serial_number, api_key_hash) VALUES (?, ?)', [chosen, hash]);
      return { serial: chosen, key };
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      if (serial !== null) throw new Error(`Nomor seri ${serial} sudah terdaftar`);
    }
  }
  throw new Error('Gagal mendapat nomor seri yang bebas, coba lagi');
};

const show = async ({ serial, key }, { qr, png }) => {
  const uri = provision.claimUri(serial, key);

  console.log(`\n=== ${serial} ===`);
  console.log(`Nomor seri : ${serial}`);
  console.log(`Kunci      : ${key}`);
  console.log('\nconfig.h (firmware):');
  console.log(provision.configSnippet(serial, key).replace(/^/gm, '  '));
  console.log(`\nTautan klaim: ${uri}`);

  if (qr) {
    console.log('\nPindai di aplikasi: Perangkat > Tambah > Pindai QR\n');
    console.log(await QRCode.toString(uri, { type: 'utf8', errorCorrectionLevel: 'L' }));
  }
  if (png) {
    await fs.mkdir(png, { recursive: true, mode: 0o700 });
    const file = path.join(png, `${serial}.png`);
    await QRCode.toFile(file, uri, { width: 480, margin: 2, errorCorrectionLevel: 'L' });
    await fs.chmod(file, 0o600);
    console.log(`QR disimpan: ${file}`);
  }
};

const main = async () => {
  const args = readArgs();
  const done = [];

  for (let i = 0; i < args.count; i += 1) {
    const device = await insertDevice(args.serials ? args.serials[i] : null, args.prefix.toUpperCase());
    done.push(device.serial);
    await show(device, { qr: !args['no-qr'], png: args.png });
  }

  console.log(`\nDibuat: ${done.join(', ')}`);
  console.log('Simpan kunci sekarang (password manager). Tidak akan ditampilkan lagi.');
  if (args.png) console.log('Berkas PNG berisi rahasia: jangan di-commit atau dibagikan.');
};

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());

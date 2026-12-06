// Menjalankan file database/migrations/*.sql yang belum pernah dijalankan, berurutan.
//   node scripts/migrate.js              jalankan migrasi yang tertunda
//   node scripts/migrate.js --baseline   tandai semua file sebagai sudah dijalankan
//                                        (untuk database lama yang dibuat dengan cara manual)
const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

const DIR = path.join(__dirname, '..', 'database', 'migrations');
const LOCK = 'mantau_migrate';

const main = async () => {
  const baseline = process.argv.includes('--baseline');
  const conn = await mysql.createConnection({ ...env.db, timezone: 'Z', multipleStatements: true });

  try {
    // Satu proses saja yang boleh bermigrasi pada satu waktu
    const [[lock]] = await conn.query('SELECT GET_LOCK(?, 60) AS ok', [LOCK]);
    if (lock.ok !== 1) throw new Error('Migrasi lain sedang berjalan');

    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      applied_at DATETIME NOT NULL
    )`);

    const files = (await fs.readdir(DIR)).filter((name) => name.endsWith('.sql')).sort();
    const [rows] = await conn.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((row) => row.name));
    const pending = files.filter((name) => !applied.has(name));

    if (!baseline && applied.size === 0) {
      // Database lama tanpa catatan migrasi akan gagal di file pertama dan berantakan
      const [tables] = await conn.query("SHOW TABLES LIKE 'devices'");
      if (tables.length > 0) {
        throw new Error('Tabel sudah ada tetapi belum ada catatan migrasi. ' +
          'Jalankan sekali dengan --baseline jika skemanya sudah mutakhir.');
      }
    }

    for (const name of pending) {
      if (!baseline) {
        console.log(`Menjalankan ${name}`);
        await conn.query(await fs.readFile(path.join(DIR, name), 'utf8'));
      }
      await conn.query('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [name, new Date()]);
      if (baseline) console.log(`Ditandai sudah dijalankan: ${name}`);
    }

    console.log(pending.length ? `Selesai: ${pending.length} file` : 'Tidak ada migrasi baru');
    await conn.query('SELECT RELEASE_LOCK(?)', [LOCK]);
  } finally {
    await conn.end();
  }
};

main().catch((err) => {
  console.error(`Migrasi gagal: ${err.message}`);
  process.exit(1);
});

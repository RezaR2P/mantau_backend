// Fungsi murni untuk menyiapkan perangkat baru: nomor seri, tautan klaim, potongan config.h.

const SERIAL_PATTERN = /^[A-Za-z0-9-]{3,50}$/;
const PREFIX_PATTERN = /^[A-Za-z]{2,10}$/;
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,200}$/;
const CLAIM_SCHEME = 'mantau:';
const CLAIM_HOST = 'claim';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Nomor seri berikutnya: angka terbesar yang sudah dipakai + 1, minimal 3 digit.
// existing: daftar nomor seri yang sudah ada (boleh berisi awalan lain).
exports.nextSerial = (existing, prefix = 'MNT') => {
  if (!PREFIX_PATTERN.test(prefix)) throw new Error('Awalan harus 2-10 huruf');
  const pattern = new RegExp(`^${escapeRegex(prefix)}-(\\d+)$`, 'i');

  const highest = existing.reduce((max, serial) => {
    const match = pattern.exec(serial);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `${prefix.toUpperCase()}-${String(highest + 1).padStart(3, '0')}`;
};

exports.isValidSerial = (serial) => SERIAL_PATTERN.test(serial);
exports.isValidPrefix = (prefix) => PREFIX_PATTERN.test(prefix);

// mantau://claim?serial=MNT-002&key=... (dipindai aplikasi untuk mengisi form perangkat)
exports.claimUri = (serial, key) => {
  const url = new URL(`${CLAIM_SCHEME}//${CLAIM_HOST}`);
  url.searchParams.set('serial', serial);
  url.searchParams.set('key', key);
  return url.toString();
};

// Kembalian: { serial, key }, atau null jika bukan tautan klaim Mantau yang valid
exports.parseClaimUri = (text) => {
  let url;
  try {
    url = new URL(String(text).trim());
  } catch {
    return null;
  }
  if (url.protocol !== CLAIM_SCHEME || url.hostname !== CLAIM_HOST) return null;

  const serial = url.searchParams.get('serial') ?? '';
  const key = url.searchParams.get('key') ?? '';
  if (!SERIAL_PATTERN.test(serial) || !KEY_PATTERN.test(key)) return null;
  return { serial, key };
};

exports.configSnippet = (serial, key) =>
  `#define DEVICE_SERIAL "${serial}"\n#define DEVICE_KEY    "${key}"`;

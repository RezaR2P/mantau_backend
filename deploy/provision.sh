#!/usr/bin/env bash
# Mendaftarkan perangkat baru dari VM server, dalam satu perintah.
#   ./provision.sh --auto                 satu perangkat dengan nomor seri berikutnya
#   ./provision.sh --auto --count 5       lima perangkat
#   ./provision.sh MNT-050                nomor seri manual
# Kunci dan QR ditampilkan SEKALI di terminal; tidak ada berkas yang ditulis di server.
set -euo pipefail

cd "$(dirname "$0")"
ENV_FILE="${MANTAU_ENV:-/opt/mantau/.env}"

# -T: tanpa TTY agar bisa dipanggil lewat SSH
exec docker compose --env-file "$ENV_FILE" exec -T api node scripts/provision-device.js "$@"

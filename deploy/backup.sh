#!/usr/bin/env bash
# Cadangan database harian, disimpan 14 hari. Jalankan lewat cron (lihat deploy/README.md).
set -euo pipefail

DIR=/opt/mantau/backups
KEEP_DAYS=14
mkdir -p "$DIR"
cd /opt/mantau/repo/deploy
set -a; . /opt/mantau/.env; set +a

FILE="$DIR/mantau-$(date +%Y%m%d-%H%M%S).sql.gz"
docker compose --env-file /opt/mantau/.env exec -T db \
  mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines "$MYSQL_DATABASE" \
  | gzip > "$FILE"

# Berkas kosong atau terlalu kecil berarti dump gagal
[[ "$(stat -c %s "$FILE")" -gt 1000 ]] || { echo "Cadangan gagal: $FILE terlalu kecil" >&2; rm -f "$FILE"; exit 1; }
chmod 600 "$FILE"
find "$DIR" -name 'mantau-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "Cadangan: $FILE"

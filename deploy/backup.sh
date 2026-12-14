#!/usr/bin/env bash
# Cadangan database. Jalankan harian lewat cron (lihat deploy/README.md).
#
#   backup.sh          buat cadangan baru lalu rapikan yang lama
#   backup.sh status   tampilkan sisa disk dan daftar cadangan
#   backup.sh prune N  sisakan N cadangan terbaru, hapus sisanya (bawaan: KEEP_COUNT)
#
# Aturan agar disk tidak penuh (bisa diubah lewat variabel lingkungan):
#   KEEP_COUNT=14     simpan paling banyak 14 cadangan terbaru
#   MAX_TOTAL_MB=500  total folder cadangan tidak boleh lebih dari 500 MB
#   MIN_FREE_MB=1000  sisa disk di bawah 1000 MB: buang cadangan lama dulu, lalu
#                     tolak membuat cadangan baru bila tetap kurang
#   WARN_PERCENT=80   tulis peringatan di log bila disk terpakai di atas 80%
# Tiga cadangan terbaru tidak pernah dihapus otomatis.
set -euo pipefail

DIR="${BACKUP_DIR:-/opt/mantau/backups}"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/mantau/repo/deploy}"
ENV_FILE="${ENV_FILE:-/opt/mantau/.env}"
KEEP_COUNT="${KEEP_COUNT:-14}"
MAX_TOTAL_MB="${MAX_TOTAL_MB:-500}"
MIN_FREE_MB="${MIN_FREE_MB:-1000}"
WARN_PERCENT="${WARN_PERCENT:-80}"
MIN_KEEP=3
PARTIAL=""

# Daftar cadangan, terbaru lebih dulu (nama berkas memuat tanggal dan jam)
list() { ls -1t "$DIR"/mantau-*.sql.gz 2>/dev/null || true; }
count() { list | wc -l; }
total_bytes() { list | xargs -r stat -c %s | awk '{ s += $1 } END { print s + 0 }'; }
free_mb() { df -Pm "$DIR" | awk 'NR == 2 { print $4 }'; }
used_percent() { df -P "$DIR" | awk 'NR == 2 { gsub("%", "", $5); print $5 }'; }

# Buang cadangan paling lama sampai batas jumlah dan ukuran terpenuhi
prune() {
  local keep="${1:-$KEEP_COUNT}"
  list | tail -n +"$((keep + 1))" | xargs -r rm -f --
  while [ "$(total_bytes)" -gt $((MAX_TOTAL_MB * 1024 * 1024)) ] && [ "$(count)" -gt "$MIN_KEEP" ]; do
    list | tail -n 1 | xargs -r rm -f --
  done
}

status() {
  mkdir -p "$DIR"
  echo "Disk       : $(df -Ph "$DIR" | awk 'NR == 2 { print $3 " terpakai dari " $2 " (" $5 "), sisa " $4 }')"
  echo "Cadangan   : $(count) berkas, $(numfmt --to=iec "$(total_bytes)")"
  echo "Batas      : paling banyak $KEEP_COUNT berkas dan $MAX_TOTAL_MB MB"
  if [ "$(count)" -gt 0 ]; then
    echo
    list | xargs -r ls -lht --time-style='+%Y-%m-%d %H:%M' | awk '{ print "  " $6 " " $7 "  " $5 "  " $8 }'
  fi
}

run() {
  mkdir -p "$DIR"

  if [ "$(used_percent)" -ge "$WARN_PERCENT" ]; then
    echo "PERINGATAN: disk terpakai $(used_percent)%. Lihat 'docker system df' dan 'du -sh /var/lib/docker'." >&2
  fi

  if [ "$(free_mb)" -lt "$MIN_FREE_MB" ]; then
    echo "Sisa disk $(free_mb) MB, di bawah $MIN_FREE_MB MB. Membuang cadangan lama." >&2
    prune "$MIN_KEEP"
    if [ "$(free_mb)" -lt "$MIN_FREE_MB" ]; then
      echo "Cadangan dibatalkan: sisa disk $(free_mb) MB. Kosongkan disk lalu jalankan lagi." >&2
      exit 1
    fi
  fi

  cd "$DEPLOY_DIR"
  set -a; . "$ENV_FILE"; set +a

  local file
  file="$DIR/mantau-$(date +%Y%m%d-%H%M%S).sql.gz"
  PARTIAL="$file.partial"
  # Hasil setengah jadi tidak boleh tertinggal bila dump gagal
  trap '[ -z "$PARTIAL" ] || rm -f "$PARTIAL"' EXIT

  docker compose --env-file "$ENV_FILE" exec -T db \
    mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines "$MYSQL_DATABASE" \
    | gzip > "$PARTIAL"

  # Berkas kosong atau terlalu kecil berarti dump gagal
  [ "$(stat -c %s "$PARTIAL")" -gt 1000 ] || { echo "Cadangan gagal: hasil terlalu kecil" >&2; exit 1; }
  chmod 600 "$PARTIAL"
  mv "$PARTIAL" "$file"
  PARTIAL=""

  prune
  echo "Cadangan: $file ($(numfmt --to=iec "$(stat -c %s "$file")"))"
}

case "${1:-run}" in
  run) run ;;
  status) status ;;
  prune)
    [[ "${2:-}" =~ ^[1-9][0-9]*$ ]] || { echo "Pemakaian: backup.sh prune JUMLAH_YANG_DISISAKAN" >&2; exit 2; }
    prune "$2"
    status
    ;;
  *) echo "Pemakaian: backup.sh [run|status|prune N]" >&2; exit 2 ;;
esac

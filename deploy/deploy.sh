#!/usr/bin/env bash
# Menerapkan versi (commit) tertentu: tarik image, migrasi database, mulai ulang,
# lalu tunggu sehat. Jika gagal sehat, kembali ke versi sebelumnya.
# Dijalankan oleh ssh-entry.sh, atau manual: ./deploy.sh <sha-commit-lengkap>
set -euo pipefail

TAG="${1:?pakai: deploy.sh <sha-commit>}"
[[ "$TAG" =~ ^[0-9a-f]{40}$ ]] || { echo "Tag bukan sha commit 40 karakter" >&2; exit 2; }

cd "$(dirname "$0")"
[[ -f .env ]] || { echo "File .env belum ada di $(pwd)" >&2; exit 2; }

compose() { docker compose --env-file .env "$@"; }
set_tag() {
  if grep -q '^TAG=' .env; then sed -i "s/^TAG=.*/TAG=$1/" .env; else echo "TAG=$1" >> .env; fi
}
api_status() { docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q api)" 2>/dev/null || echo none; }

wait_healthy() {
  for _ in $(seq 1 30); do
    [[ "$(api_status)" == "healthy" ]] && return 0
    sleep 3
  done
  return 1
}

PREVIOUS="$(grep '^TAG=' .env | cut -d= -f2 || true)"
echo ">> Versi sekarang: $PREVIOUS"
echo ">> Versi baru    : $TAG"

set_tag "$TAG"
compose pull api cloudflared db

# Database dijalankan lebih dulu agar migrasi punya tujuan
compose up -d --wait db
echo ">> Migrasi database"
if ! compose run --rm --no-deps api node scripts/migrate.js; then
  echo "!! Migrasi gagal, versi tidak diganti" >&2
  set_tag "$PREVIOUS"
  exit 1
fi

echo ">> Memulai ulang layanan"
compose up -d --remove-orphans

if wait_healthy; then
  echo ">> Sehat. Deploy selesai."
  docker image prune -f >/dev/null
  exit 0
fi

echo "!! API tidak sehat setelah 90 detik. Log terakhir:" >&2
compose logs --tail=40 api >&2 || true

if [[ "$PREVIOUS" =~ ^[0-9a-f]{40}$ ]]; then
  echo "!! Kembali ke $PREVIOUS" >&2
  set_tag "$PREVIOUS"
  compose up -d api
  wait_healthy && echo "!! Rollback berhasil" >&2 || echo "!! Rollback pun tidak sehat" >&2
fi
exit 1

#!/usr/bin/env bash
# Satu-satunya perintah yang boleh dijalankan kunci SSH milik GitHub Actions.
# Dipasang di authorized_keys sebagai:  restrict,command="/opt/mantau/ssh-entry.sh" ssh-ed25519 AAAA...
# Hanya menerima: deploy <sha-commit-40-karakter>
set -euo pipefail

REPO=/opt/mantau/repo
read -r action sha extra <<<"${SSH_ORIGINAL_COMMAND:-}"

if [[ "$action" != "deploy" || ! "${sha:-}" =~ ^[0-9a-f]{40}$ || -n "${extra:-}" ]]; then
  echo "Perintah ditolak" >&2
  exit 2
fi

# Skrip dan compose mengikuti commit yang dideploy
git -C "$REPO" fetch --quiet origin
git -C "$REPO" checkout --quiet --detach "$sha"

# Salinan sementara, karena berkas aslinya bisa berganti saat checkout berikutnya
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -r "$REPO/deploy/." "$tmp/"
cp /opt/mantau/.env "$tmp/.env"
cd "$tmp"
./deploy.sh "$sha"
# Simpan TAG baru ke .env asli agar deploy berikutnya tahu versi sebelumnya
cp "$tmp/.env" /opt/mantau/.env

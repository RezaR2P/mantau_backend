# Deploy Mantau Backend ke Proxmox

Panduan ini memasang backend di VM Ubuntu pada Proxmox, dengan deploy otomatis setiap kali `main` berubah.

## Gambaran

```
GitHub (push ke main)
  └─ Actions: test → build image → push ke GHCR → deploy
                                                     │ Tailscale (tanpa port terbuka)
                                                     ▼
Internet ── Cloudflare ── Tunnel ──▶ VM Ubuntu (Docker)
 (HTTPS)    api.ezaa.me             ├─ cloudflared  ← satu-satunya jalur masuk
                                    ├─ api          ← image dari GHCR, non-root, read-only
                                    └─ db (MySQL)   ← tidak punya port ke luar
```

Tidak ada port yang dibuka di router. HTTPS ditangani Cloudflare. Kunci SSH milik GitHub hanya bisa menjalankan satu perintah: `deploy <sha-commit>`.

Contoh di bawah memakai domain `api.ezaa.me`. Ganti jika berbeda.

## 1. Siapkan VM

Pada VM Ubuntu Server (`192.168.1.49`):

```bash
# Pembaruan keamanan otomatis dan jam yang akurat (JWT dan data GPS bergantung pada waktu)
sudo apt update && sudo apt install -y unattended-upgrades git
sudo timedatectl set-ntp true

# Pengguna khusus deploy, tanpa kata sandi
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
sudo install -d -o deploy -g deploy -m 755 /opt/mantau /opt/mantau/backups

# Firewall: hanya SSH. Tidak ada port aplikasi yang perlu dibuka.
sudo ufw default deny incoming && sudo ufw allow OpenSSH && sudo ufw enable
```

Anggota grup `docker` setara root di VM ini. Risikonya ditekan dengan kunci SSH yang dibatasi (langkah 5), akses hanya lewat Tailscale (langkah 4), dan akun tanpa kata sandi.

Pengaturan di Proxmox untuk VM ini:
- **Start at boot** aktif, dan **QEMU Guest Agent** aktif.
- **Backup terjadwal** (Datacenter → Backup): harian ke penyimpanan yang berbeda dari disk VM, simpan 7 hari. Ambil **snapshot** manual sebelum deploy pertama.
- Sumber daya yang cukup: 2 vCPU, 2–3 GB RAM.

## 2. Cloudflare Tunnel

1. Cloudflare Zero Trust → **Networks → Tunnels → Create a tunnel** (tipe *Cloudflared*), beri nama `mantau`.
2. Pada halaman instalasi, salin **token** (string panjang setelah `--token`). Jangan jalankan perintah instalasinya, karena `cloudflared` sudah ada di compose.
3. Tab **Public Hostname → Add**: subdomain `api`, domain `ezaa.me`, service **HTTP** `api:3000`.
4. Di Cloudflare → SSL/TLS, pastikan **Always Use HTTPS** aktif.

Jika permintaan dari ESP32 mendapat `403`, matikan **Bot Fight Mode** atau tambahkan aturan WAF *Skip* untuk path `/v1/ingest/location`.

## 3. Ambil kode dan isi .env (di VM, sebagai `deploy`)

```bash
sudo -iu deploy
git clone https://github.com/RezaR2P/mantau_backend.git /opt/mantau/repo
cp /opt/mantau/repo/deploy/.env.example /opt/mantau/.env
chmod 600 /opt/mantau/.env
nano /opt/mantau/.env     # isi semua nilai kosong
```

Kata sandi dibuat dengan `openssl rand -base64 24`, dan `JWT_SECRET` dengan `openssl rand -hex 32`. Berkas `.env` hanya ada di server, tidak pernah di-commit.

Pasang pintu masuk SSH sebagai milik root, agar tidak bisa diubah oleh akun `deploy`:

```bash
sudo install -m 755 -o root -g root /opt/mantau/repo/deploy/ssh-entry.sh /opt/mantau/ssh-entry.sh
```
Ulangi perintah ini hanya jika `ssh-entry.sh` di repo berubah.

## 4. Tailscale

GitHub Actions masuk ke jaringan Anda lewat Tailscale sementara (node ephemeral).

1. Pada VM: `sudo tailscale up --advertise-tags=tag:server` (instal Tailscale dulu jika belum ada).
2. Tailscale admin → **Access controls**, tambahkan:
   ```json
   "tagOwners": { "tag:ci": ["autogroup:admin"], "tag:server": ["autogroup:admin"] },
   "grants": [ { "src": ["tag:ci"], "dst": ["tag:server"], "ip": ["tcp:22"] } ]
   ```
   Artinya `tag:ci` hanya bisa mengakses port 22 pada `tag:server`.
3. **Settings → OAuth clients → Generate**: scope **Auth Keys: write**, tag `tag:ci`. Catat *client ID* dan *secret*.

## 5. Kunci SSH untuk GitHub Actions

Di laptop Anda:

```bash
ssh-keygen -t ed25519 -N "" -C github-actions-mantau -f ~/mantau-deploy
```

Di VM, sebagai `deploy`, pasang kunci publik dengan batasan (satu baris):

```bash
install -d -m 700 ~/.ssh
echo 'restrict,command="/opt/mantau/ssh-entry.sh" '"$(cat mantau-deploy.pub)" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```
(Salin isi `mantau-deploy.pub` ke VM, atau tempel manual setelah `restrict,command="..." `.)

Kunci ini tidak bisa membuka shell. Ia hanya bisa menjalankan `deploy <sha-commit-40-karakter>`.

Ambil sidik jari server agar koneksi tidak bisa dibelokkan:

```bash
ssh-keyscan -t ed25519 <alamat-tailscale-VM>
```

## 6. Pengaturan GitHub

Di repo `mantau_backend` → **Settings**:

1. **Environments → New environment** bernama `production`. Opsional: aktifkan *Required reviewers* agar setiap deploy menunggu persetujuan Anda.
2. Pada environment itu, tambahkan **Secrets**:

   | Nama | Isi |
   |---|---|
   | `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` | dari langkah 4 |
   | `DEPLOY_SSH_KEY` | isi `~/mantau-deploy` (kunci **privat**) |
   | `DEPLOY_KNOWN_HOSTS` | hasil `ssh-keyscan` di langkah 5 |
   | `DEPLOY_USER` | `deploy` |
   | `DEPLOY_HOST` | alamat Tailscale VM (`100.x.y.z` atau nama MagicDNS) |

3. **Settings → Secrets and variables → Actions → Variables**: `PUBLIC_API_URL` = `https://api.ezaa.me`.
4. Disarankan: **Settings → Branches → Branch protection** untuk `main`, dengan *Require status checks* (job `test`). Alur Anda sekarang (merge lokal lalu push ke `main`) tetap jalan, dan commit yang gagal tes tidak akan sampai ke deploy.
5. Setelah image pertama terbit: jika `docker pull` di server menjawab `unauthorized`, buka **Packages → mantau_backend → Package settings** dan ubah visibilitas menjadi **Public** (image tidak berisi rahasia). Alternatifnya, `docker login ghcr.io` di VM dengan token berhak `read:packages`.

## 7. Deploy pertama

Hapus folder `deploy-key` privat dari laptop jika tidak diperlukan lagi, lalu push ke `main`. Pantau di tab **Actions**: `test → build → deploy`. Jika job deploy gagal karena image belum ada saat server menariknya, jalankan ulang job-nya.

Pemeriksaan di VM:

```bash
cd /opt/mantau/repo/deploy
docker compose --env-file /opt/mantau/.env ps
curl -s https://api.ezaa.me/v1/health        # {"status":"ok"}
```

## 8. Mendaftarkan perangkat

Pada produksi tidak ada data contoh. Perangkat didaftarkan dengan satu perintah yang membuat nomor seri dan kunci acak lalu menampilkannya **sekali**, lengkap dengan potongan `config.h` dan QR untuk aplikasi:

```bash
cd /opt/mantau/repo/deploy
./provision.sh --auto                # satu perangkat, nomor seri berikutnya (MNT-NNN)
./provision.sh --auto --count 5      # lima perangkat sekaligus
./provision.sh MNT-050               # nomor seri manual
```

Pada layar muncul:
- **Nomor seri dan kunci.** Simpan di password manager. Server hanya menyimpan hash kunci.
- **Potongan `config.h`.** Tempel dua baris `DEVICE_SERIAL` dan `DEVICE_KEY` ke `include/config.h` di firmware.
- **QR.** Di aplikasi buka **Profil → Perangkat → Tambah → Pindai QR**, maka serial dan kunci terisi otomatis. Mengetik manual tetap bisa.

Tidak ada berkas yang ditulis di server. Untuk menyimpan QR sebagai PNG, jalankan skrip di laptop dengan `npm run provision-device -- --auto --png provisioned` (folder `provisioned/` sudah diabaikan git). QR dan PNG berisi kunci, jadi perlakukan seperti kata sandi.

Setelah `git pull` di server, perintah ini baru tersedia setelah deploy terbaru selesai, karena skripnya ada di dalam image.

Aplikasi diarahkan ke server dengan:

```bash
flutter run --dart-define=API_BASE_URL=https://api.ezaa.me/v1
```

## 9. Operasi sehari-hari

```bash
cd /opt/mantau/repo/deploy
docker compose --env-file /opt/mantau/.env logs -f api      # log API
docker compose --env-file /opt/mantau/.env ps               # status
./deploy.sh <sha-lama-40-karakter>                          # kembali ke versi tertentu
```

- **Rollback otomatis:** jika versi baru tidak sehat dalam 90 detik, `deploy.sh` kembali ke versi sebelumnya. Migrasi hanya maju, jadi perubahan database harus kompatibel dengan versi lama.
- **Migrasi database:** tambahkan file `database/migrations/00N_nama.sql`. File dijalankan otomatis dan hanya sekali saat deploy.

### Cadangan database

```bash
crontab -e     # sebagai deploy
0 3 * * * /opt/mantau/repo/deploy/backup.sh >> /opt/mantau/backups/backup.log 2>&1
```

Cadangan berjalan tiap pukul 03.00 waktu VM (cek dengan `timedatectl`) dan disimpan di `/opt/mantau/backups`. Agar disk tidak penuh, skrip menerapkan batas berikut (bisa diubah lewat variabel lingkungan di baris cron):

| Batas | Bawaan | Arti |
|---|---|---|
| `KEEP_COUNT` | 14 | paling banyak 14 cadangan terbaru |
| `MAX_TOTAL_MB` | 500 | total folder cadangan tidak lebih dari 500 MB |
| `MIN_FREE_MB` | 1000 | sisa disk di bawah ini: cadangan lama dibuang dulu, lalu cadangan baru ditolak bila tetap kurang |
| `WARN_PERCENT` | 80 | peringatan di log bila disk terpakai di atas ini |

Tiga cadangan terbaru tidak pernah dihapus otomatis. Cadangan dibuat ke berkas `.partial` lalu diganti namanya, jadi dump yang gagal tidak meninggalkan berkas rusak.

Melihat keadaan dan membersihkan kapan saja:

```bash
/opt/mantau/repo/deploy/backup.sh status      # sisa disk dan daftar cadangan
/opt/mantau/repo/deploy/backup.sh prune 3     # sisakan 3 cadangan terbaru
rm /opt/mantau/backups/mantau-XXXX.sql.gz     # atau hapus satu berkas langsung
```

Satu salinan di VM yang sama bukan cadangan yang aman. Salin juga ke tempat lain, misalnya Nextcloud Anda atau disk terpisah dengan `rclone`.

Pemulihan:

```bash
gunzip -c /opt/mantau/backups/mantau-XXXX.sql.gz | \
  docker compose --env-file /opt/mantau/.env exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" mantau'
```

### Pemantauan
Tambahkan monitor HTTP di Uptime Kuma (jika Anda memakainya) ke `https://api.ezaa.me/v1/health`, interval 1 menit.

## Pemecahan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| Deploy gagal: `Perintah ditolak` | Perintah yang dikirim bukan `deploy <sha 40 karakter>`. Periksa workflow. |
| `unauthorized` saat menarik image | Visibilitas paket GHCR, lihat langkah 6.5. |
| Login dibatasi untuk semua orang | `TRUST_PROXY` salah. Di belakang Tunnel nilainya `1` (sudah diatur di compose). |
| `403` dari ESP32 | Bot Fight Mode Cloudflare, lihat langkah 2. |
| `Tabel sudah ada tetapi belum ada catatan migrasi` | Database lama dibuat manual. Jalankan `node scripts/migrate.js --baseline` sekali. |
| API tidak sehat setelah deploy | `docker compose logs --tail=100 api`. Biasanya `.env` kurang satu nilai. |

# Mantau Backend

## Menjalankan
1. `npm install`
2. `cp .env.example .env`, lalu isi `JWT_SECRET` (`openssl rand -hex 32`)
3. Database kosong: impor `database/schema.sql` (sudah berisi data contoh khusus pengembangan). Database yang sudah ada: `npm run migrate -- --baseline` sekali, lalu `npm run migrate` setiap ada file migrasi baru
4. `npm run dev`
5. Register, lalu hubungkan kendaraan contoh: `UPDATE vehicles SET user_id = (SELECT id FROM users WHERE email = 'reza@email.com') WHERE plate_number = 'B 1234 XYZ';`
6. `npm run simulate`

## Dokumentasi
Impor `docs/mantau.postman_collection.json` ke Postman.

## Realtime (SSE)
`GET /v1/stream` dengan header `Authorization: Bearer <token>` membuka aliran `text/event-stream`. Server mengirim `ready`, lalu `vehicle.updated` (saat perangkat mengirim lokasi atau kendaraan menjadi offline) dan `notification.created` (beserta `unread_count`). Komentar `: ping` dikirim tiap 25 detik. Server menutup aliran dengan event `expired` saat token habis atau sesi keluar, dan `shutdown` saat deploy; klien lalu menyambung ulang. Maksimal 5 koneksi per pengguna (lebih dari itu: 429). Siaran berjalan di memori satu proses, jadi API harus tetap satu instans.

Uji manual: `curl -N https://api.ezaa.me/v1/stream -H "Authorization: Bearer $TOKEN"`, lalu kirim lokasi dari perangkat atau `npm run simulate`.

## Geofence
Dua bentuk: lingkaran (`shape: "circle"`, bawaan, dengan `center` dan `radius_meters`) dan poligon (`shape: "polygon"` dengan `polygon: [{latitude, longitude}]`, 3-50 titik, sisi tidak boleh berpotongan). Untuk poligon, `center` dan `radius_meters` dihitung server (titik berat dan jari-jari pembatas) dan dikembalikan di respons, sehingga klien lama tetap bisa membacanya. Migrasi `004_geofence_polygon.sql` berjalan otomatis saat deploy.

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server dengan muat ulang otomatis |
| `npm test` | Tes otomatis |
| `npm run migrate` | Menjalankan migrasi yang belum dijalankan |
| `npm run provision-device -- --auto` | Mendaftarkan perangkat (serial otomatis), mencetak kunci, potongan `config.h`, dan QR. Opsi: `--count N`, `--prefix AWALAN`, `--png FOLDER`, `--no-qr`, atau nomor seri manual |
| `npm run simulate` | Mengirim lokasi palsu dari perangkat contoh |

## Produksi
Image Docker, CI/CD, dan panduan pemasangan di Proxmox ada di [`deploy/README.md`](deploy/README.md). Setiap push ke `main` menjalankan tes, membangun image, lalu mendeploynya.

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

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server dengan muat ulang otomatis |
| `npm test` | Tes otomatis |
| `npm run migrate` | Menjalankan migrasi yang belum dijalankan |
| `npm run provision-device -- MNT-002` | Mendaftarkan perangkat dan mencetak kuncinya sekali |
| `npm run simulate` | Mengirim lokasi palsu dari perangkat contoh |

## Produksi
Image Docker, CI/CD, dan panduan pemasangan di Proxmox ada di [`deploy/README.md`](deploy/README.md). Setiap push ke `main` menjalankan tes, membangun image, lalu mendeploynya.

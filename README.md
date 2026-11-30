# Mantau Backend

## Menjalankan
1. `npm install`
2. `cp .env.example .env`, lalu isi `JWT_SECRET` (`openssl rand -hex 32`)
3. Database kosong: impor `database/schema.sql`. Database lama: jalankan `database/migrations/002_auth.sql` satu kali
4. `npm run dev`
5. Register, lalu hubungkan kendaraan contoh: `UPDATE vehicles SET user_id = (SELECT id FROM users WHERE email = 'reza@email.com') WHERE plate_number = 'B 1234 XYZ';`
6. `npm run simulate`

## Dokumentasi
Impor `docs/mantau.postman_collection.json` ke Postman.

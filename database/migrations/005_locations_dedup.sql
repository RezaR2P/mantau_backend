-- Deduplikasi titik lokasi: satu perangkat tidak boleh punya dua baris dengan
-- recorded_at yang sama. Kiriman ulang dari buffer offline perangkat akan
-- dilewati INSERT IGNORE, bukan menjadi baris ganda.
-- Baris ganda lama (bila ada) dibersihkan dulu, yang dipertahankan id terkecil.
DELETE l1 FROM locations l1
JOIN locations l2
  ON l1.device_id = l2.device_id
 AND l1.recorded_at = l2.recorded_at
 AND l1.id > l2.id;

ALTER TABLE locations
  ADD UNIQUE KEY uq_locations_device_recorded (device_id, recorded_at);

-- Data contoh khusus pengembangan. Jalankan sekali.
SET @user_id = (SELECT id FROM users WHERE email = 'reza@email.com');

INSERT INTO devices (serial_number, api_key_hash) VALUES
  ('DEMO-002', SHA2(UUID(), 256)),
  ('DEMO-003', SHA2(UUID(), 256));

INSERT INTO vehicles (name, plate_number, type, device_id, user_id)
SELECT 'Honda Vario', 'D 2345 DEV', 'motorcycle', id, @user_id
FROM devices WHERE serial_number = 'DEMO-002';

INSERT INTO vehicles (name, plate_number, type, device_id, user_id)
SELECT 'Mitsubishi Fuso', 'D 3456 DEV', 'truck', id, @user_id
FROM devices WHERE serial_number = 'DEMO-003';

INSERT INTO vehicles (name, plate_number, type, user_id)
VALUES ('Isuzu Elf', 'D 4567 DEV', 'bus', @user_id);

-- Status bergerak dan diam hanya bertahan 10 menit sejak dijalankan
INSERT INTO locations (device_id, latitude, longitude, speed_kmh, recorded_at)
SELECT id, -6.1900, 106.8200, IF(serial_number = 'DEMO-002', 42, 0), UTC_TIMESTAMP()
FROM devices WHERE serial_number IN ('DEMO-002', 'DEMO-003');

-- Untuk database kosong
CREATE TABLE devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  serial_number VARCHAR(50) NOT NULL UNIQUE,
  api_key_hash CHAR(64) NOT NULL
);

CREATE TABLE locations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  speed_kmh DECIMAL(6,2),
  heading DECIMAL(5,2),
  recorded_at DATETIME NOT NULL,
  INDEX (device_id, recorded_at),
  FOREIGN KEY (device_id) REFERENCES devices(id)
);

CREATE TABLE vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  plate_number VARCHAR(20) NOT NULL UNIQUE,
  type ENUM('car','motorcycle','truck','bus','other') NOT NULL,
  device_id INT UNIQUE,
  FOREIGN KEY (device_id) REFERENCES devices(id)
);

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(72) NOT NULL,
  avatar_url VARCHAR(255),
  created_at DATETIME NOT NULL
);

-- Satu baris per sesi login. Refresh token hanya disimpan dalam bentuk hash.
CREATE TABLE refresh_tokens (
  id CHAR(36) PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

ALTER TABLE vehicles
  ADD COLUMN user_id INT,
  ADD FOREIGN KEY (user_id) REFERENCES users(id);


-- Area melingkar atau poligon. Satu geofence bisa dipasang ke banyak kendaraan.
-- Poligon: latitude/longitude = titik berat, radius_meters = jari-jari pembatas.
CREATE TABLE geofences (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  shape VARCHAR(10) NOT NULL DEFAULT 'circle',
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  radius_meters INT NOT NULL,
  polygon JSON NULL,
  type VARCHAR(10) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  INDEX (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- is_inside: posisi terakhir kendaraan terhadap area (NULL = belum diketahui)
CREATE TABLE geofence_vehicles (
  geofence_id INT NOT NULL,
  vehicle_id INT NOT NULL,
  is_inside TINYINT(1),
  PRIMARY KEY (geofence_id, vehicle_id),
  FOREIGN KEY (geofence_id) REFERENCES geofences(id) ON DELETE CASCADE,
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

CREATE TABLE notifications (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  vehicle_id INT,
  type VARCHAR(30) NOT NULL,
  title VARCHAR(100) NOT NULL,
  message VARCHAR(255) NOT NULL,
  data JSON,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  INDEX (user_id, is_read, created_at),
  INDEX (vehicle_id, type, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
);

-- Data contoh khusus pengembangan
INSERT INTO devices (serial_number, api_key_hash)
VALUES ('MNT-001', SHA2('rahasia-dev-001', 256));

INSERT INTO vehicles (name, plate_number, type, device_id)
SELECT 'Toyota Avanza', 'B 1234 XYZ', 'car', id
FROM devices WHERE serial_number = 'MNT-001';

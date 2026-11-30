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

-- Data contoh khusus pengembangan
INSERT INTO devices (serial_number, api_key_hash)
VALUES ('MNT-001', SHA2('rahasia-dev-001', 256));

INSERT INTO vehicles (name, plate_number, type, device_id)
SELECT 'Toyota Avanza', 'B 1234 XYZ', 'car', id
FROM devices WHERE serial_number = 'MNT-001';

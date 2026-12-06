-- Tabel dasar. Data contoh pengembangan ada di schema.sql dan seed_dev.sql, bukan di sini.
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

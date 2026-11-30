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

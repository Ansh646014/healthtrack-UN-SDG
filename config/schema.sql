-- HealthTrack Advanced v2.0 — Database Schema
-- SDG 3: Good Health and Well-Being

CREATE DATABASE IF NOT EXISTS healthtrack_db;
USE healthtrack_db;

-- Drop in correct order (foreign keys first)
DROP TABLE IF EXISTS medication_logs;
DROP TABLE IF EXISTS health_vitals;
DROP TABLE IF EXISTS health_goals;
DROP TABLE IF EXISTS medications;
DROP TABLE IF EXISTS users;

-- Users
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100)    NOT NULL,
  email         VARCHAR(150)    UNIQUE NOT NULL,
  password_hash VARCHAR(255)    NOT NULL,
  age           INT,
  weight        DECIMAL(5,2),
  height        DECIMAL(5,2),
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Medications
CREATE TABLE medications (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  name         VARCHAR(100) NOT NULL,
  dosage       VARCHAR(50)  NOT NULL,
  frequency    VARCHAR(50)  NOT NULL,
  time_of_day  VARCHAR(50)  NOT NULL,
  start_date   DATE         NOT NULL,
  end_date     DATE,
  notes        TEXT,
  is_active    BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Medication Logs
CREATE TABLE medication_logs (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  medication_id INT NOT NULL,
  user_id       INT NOT NULL,
  status        ENUM('taken','missed','skipped') NOT NULL,
  log_date      DATE NOT NULL,
  log_time      TIME,
  notes         TEXT,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (medication_id) REFERENCES medications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)       REFERENCES users(id)       ON DELETE CASCADE
);

-- Health Vitals
CREATE TABLE health_vitals (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  vital_type  ENUM('blood_pressure','heart_rate','blood_sugar','weight','temperature','oxygen_level') NOT NULL,
  value1      DECIMAL(6,2) NOT NULL,
  value2      DECIMAL(6,2),
  unit        VARCHAR(20)  NOT NULL,
  recorded_at DATETIME     NOT NULL,
  notes       TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Health Goals
CREATE TABLE health_goals (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  goal_type    VARCHAR(100) NOT NULL,
  description  TEXT         NOT NULL,
  target_value VARCHAR(100),
  target_date  DATE,
  status       ENUM('active','completed','abandoned') DEFAULT 'active',
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

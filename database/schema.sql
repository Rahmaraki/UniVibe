-- =============================================================================
-- UniVibe – University Events Management System
-- MySQL database schema (SDD Section 6.4.4)
--
-- Three tables: user, event, registration.
-- Run with:  npm run db:setup   (creates the database, tables and sample data)
-- or manually in MySQL Workbench: run this file, then `npm run seed`.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS univibe
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE univibe;

-- Drop in reverse dependency order so the script can be re-run safely.
DROP TABLE IF EXISTS registration;
DROP TABLE IF EXISTS event;
DROP TABLE IF EXISTS `user`;

-- -----------------------------------------------------------------------------
-- USER: students and administrators (Table 53)
-- Administrator accounts are created in advance by the seed script
-- (FR-ADM-LOG-07); the registration form only ever creates Student accounts.
-- -----------------------------------------------------------------------------
CREATE TABLE `user` (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,           -- bcrypt hash, never plain text
  phone_number   VARCHAR(20)  NULL,               -- optional, added in profile
  role           ENUM('Student','Administrator') NOT NULL
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- EVENT: events published by administrators (Table 54)
-- available_seats = capacity - number of Registered registrations.
-- -----------------------------------------------------------------------------
CREATE TABLE event (
  event_id         INT AUTO_INCREMENT PRIMARY KEY,
  created_by       INT NOT NULL,
  title            VARCHAR(150) NOT NULL,
  description      TEXT NOT NULL,
  event_date       DATE NOT NULL,
  event_time       TIME NOT NULL,
  location         VARCHAR(150) NOT NULL,
  category         VARCHAR(50)  NOT NULL,         -- Academic, Workshops, Cultural, Sports, Social, Other
  capacity         INT NOT NULL,
  available_seats  INT NOT NULL,
  CONSTRAINT fk_event_admin FOREIGN KEY (created_by)
    REFERENCES `user`(user_id) ON DELETE RESTRICT,
  CONSTRAINT ck_capacity CHECK (capacity > 0),
  CONSTRAINT ck_seats CHECK (available_seats >= 0 AND available_seats <= capacity),
  INDEX idx_event_date (event_date),
  INDEX idx_event_category (category)
) ENGINE=InnoDB;

-- -----------------------------------------------------------------------------
-- REGISTRATION: links a student to an event (Table 55)
-- Cancelled registrations are kept with status 'Cancelled' (FR-STU-CREG-05).
-- -----------------------------------------------------------------------------
CREATE TABLE registration (
  registration_id        INT AUTO_INCREMENT PRIMARY KEY,
  student_id             INT NOT NULL,
  event_id               INT NOT NULL,
  registration_datetime  DATETIME NOT NULL,
  status                 ENUM('Registered','Cancelled') NOT NULL,
  CONSTRAINT fk_reg_student FOREIGN KEY (student_id)
    REFERENCES `user`(user_id) ON DELETE RESTRICT,
  CONSTRAINT fk_reg_event FOREIGN KEY (event_id)
    REFERENCES event(event_id) ON DELETE RESTRICT,
  INDEX idx_reg_event_status (event_id, status),
  INDEX idx_reg_student (student_id)
) ENGINE=InnoDB;

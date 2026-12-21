-- ============================================================
-- ResQnow Emergency Response & Crash Detection Database Schema
-- Database: MySQL (resqnow_db)
-- ============================================================

CREATE DATABASE IF NOT EXISTS `resqnow_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `resqnow_db`;

-- 1. Users Table (Core Auth & Profile)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('user', 'ambulance', 'hospital') NOT NULL DEFAULT 'user',
  `is_verified` BOOLEAN DEFAULT FALSE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_users_email` (`email`),
  INDEX `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Ambulance Drivers Table
CREATE TABLE IF NOT EXISTS `ambulance_drivers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `license_no` VARCHAR(100) NOT NULL,
  `vehicle_no` VARCHAR(100) NOT NULL,
  `vehicle_type` VARCHAR(50) DEFAULT 'Standard ALS Ambulance',
  `base_location` VARCHAR(255) DEFAULT 'Bangalore Central Depot',
  `is_verified` BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_amb_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Hospitals Table
CREATE TABLE IF NOT EXISTS `hospitals` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `name` VARCHAR(255) NOT NULL,
  `registration_no` VARCHAR(100) NOT NULL,
  `address` TEXT NOT NULL,
  `contact_no` VARCHAR(50) NOT NULL,
  `bed_capacity` INT DEFAULT 20,
  `available_beds` INT DEFAULT 5,
  `lat` DECIMAL(10, 8) DEFAULT 12.9716,
  `lng` DECIMAL(11, 8) DEFAULT 77.5946,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_hosp_location` (`lat`, `lng`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Emergency Contacts Table
CREATE TABLE IF NOT EXISTS `emergency_contacts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `relationship` VARCHAR(100) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_contacts_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. OTP Verifications Table
CREATE TABLE IF NOT EXISTS `otp_verifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `email` VARCHAR(255) NOT NULL,
  `otp_hash` VARCHAR(255) NOT NULL,
  `purpose` VARCHAR(50) NOT NULL DEFAULT 'verification',
  `expires_at` DATETIME NOT NULL,
  `used` BOOLEAN DEFAULT FALSE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_otp_email_purpose` (`email`, `purpose`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Emergency Incidents Table
CREATE TABLE IF NOT EXISTS `emergency_incidents` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `ambulance_id` INT NULL,
  `hospital_id` INT NULL,
  `status` ENUM('triggered', 'assigned', 'in_transit', 'resolved', 'cancelled') DEFAULT 'triggered',
  `lat` DECIMAL(10, 8) NOT NULL,
  `lng` DECIMAL(11, 8) NOT NULL,
  `speed_before` FLOAT DEFAULT 0,
  `impact_magnitude` FLOAT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` TIMESTAMP NULL,
  INDEX `idx_incident_status` (`status`),
  INDEX `idx_incident_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Refresh Tokens Table
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `token_hash` VARCHAR(255) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- INITIAL SEED DATA
-- ============================================================

INSERT INTO `hospitals` (`name`, `registration_no`, `address`, `contact_no`, `bed_capacity`, `available_beds`, `lat`, `lng`) 
VALUES
('Manipal Hospital HAL Airport Road', 'HOSP-BLR-001', '98, HAL Old Airport Rd, Kodihalli, Bengaluru, Karnataka 560017', '+91 80 2502 4444', 40, 12, 12.95820000, 77.64930000),
('Fortis Hospital Bannerghatta Road', 'HOSP-BLR-002', '154/9, Bannerghatta Main Rd, Opposite IIM, Bengaluru, Karnataka 560076', '+91 80 6621 4444', 50, 8, 12.89480000, 77.59850000),
('Apollo Hospital Sheshadripuram', 'HOSP-BLR-003', '1, Old No. 28, Platform Rd, Sheshadripuram, Bengaluru, Karnataka 560020', '+91 80 4668 8888', 35, 15, 12.98970000, 77.57320000)
ON DUPLICATE KEY UPDATE `id`=`id`;

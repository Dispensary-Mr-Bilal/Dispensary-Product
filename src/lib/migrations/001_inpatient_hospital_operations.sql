-- ============================================================================
-- Migration: 001_inpatient_hospital_operations.sql
-- Description: Extends ERP Dost Operations module to support Inpatient (IPD),
--              Rooms, Beds, Patient Admissions, and Operation Theaters.
-- Safety: Preserves all existing tables and relationships.
-- ============================================================================

-- 1. Inpatient Rooms Table
CREATE TABLE IF NOT EXISTS rooms (
    id INT AUTO_INCREMENT PRIMARY KEY,
    room_number VARCHAR(30) UNIQUE NOT NULL,
    room_name VARCHAR(100) NOT NULL,
    department VARCHAR(80) NOT NULL DEFAULT 'General Ward',
    floor VARCHAR(30) NOT NULL DEFAULT 'Ground Floor',
    room_type ENUM('general', 'semi_private', 'private', 'deluxe', 'icu', 'isolation') NOT NULL DEFAULT 'general',
    charge_per_day DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    capacity INT NOT NULL DEFAULT 1,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_room_department (department),
    INDEX idx_room_type (room_type),
    INDEX idx_room_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Hospital Beds Table
CREATE TABLE IF NOT EXISTS beds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    room_id INT NOT NULL,
    bed_number VARCHAR(30) NOT NULL,
    bed_type ENUM('standard', 'electric', 'fowler', 'icu', 'pediatric') NOT NULL DEFAULT 'standard',
    daily_charge DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status ENUM('available', 'occupied', 'reserved', 'maintenance') NOT NULL DEFAULT 'available',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_room_bed (room_id, bed_number),
    INDEX idx_bed_status (status),
    INDEX idx_bed_active (is_active),
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Inpatient Admissions (IPD) Table
CREATE TABLE IF NOT EXISTS patient_admissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admission_number VARCHAR(30) UNIQUE NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT,
    department VARCHAR(80) NOT NULL DEFAULT 'Inpatient',
    room_id INT NOT NULL,
    bed_id INT NOT NULL,
    admission_date DATETIME NOT NULL,
    discharge_date DATETIME NULL,
    reason TEXT NOT NULL,
    diagnosis TEXT NULL,
    status ENUM('admitted', 'discharged', 'transferred', 'cancelled') NOT NULL DEFAULT 'admitted',
    discharge_summary TEXT NULL,
    discharge_condition VARCHAR(100) NULL,
    invoice_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_adm_patient (patient_id),
    INDEX idx_adm_status (status),
    INDEX idx_adm_date (admission_date),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE SET NULL,
    FOREIGN KEY (room_id) REFERENCES rooms(id),
    FOREIGN KEY (bed_id) REFERENCES beds(id),
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bed Assignment History Table
CREATE TABLE IF NOT EXISTS bed_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admission_id INT NOT NULL,
    bed_id INT NOT NULL,
    patient_id INT NOT NULL,
    assigned_at DATETIME NOT NULL,
    released_at DATETIME NULL,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ba_admission (admission_id),
    INDEX idx_ba_bed (bed_id),
    INDEX idx_ba_patient (patient_id),
    FOREIGN KEY (admission_id) REFERENCES patient_admissions(id) ON DELETE CASCADE,
    FOREIGN KEY (bed_id) REFERENCES beds(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Operation Theaters Table
CREATE TABLE IF NOT EXISTS operation_theaters (
    id INT AUTO_INCREMENT PRIMARY KEY,
    theater_code VARCHAR(30) UNIQUE NOT NULL,
    theater_name VARCHAR(100) NOT NULL,
    department VARCHAR(80) NOT NULL DEFAULT 'Surgery',
    floor VARCHAR(30) NOT NULL DEFAULT '2nd Floor',
    status ENUM('active', 'maintenance', 'inactive') NOT NULL DEFAULT 'active',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ot_status (status),
    INDEX idx_ot_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Operation Theater Bookings Table
CREATE TABLE IF NOT EXISTS theater_bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_number VARCHAR(30) UNIQUE NOT NULL,
    theater_id INT NOT NULL,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    procedure_name VARCHAR(200) NOT NULL,
    scheduled_start DATETIME NOT NULL,
    scheduled_end DATETIME NOT NULL,
    actual_start DATETIME NULL,
    actual_end DATETIME NULL,
    status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tb_theater (theater_id),
    INDEX idx_tb_patient (patient_id),
    INDEX idx_tb_doctor (doctor_id),
    INDEX idx_tb_schedule (scheduled_start, scheduled_end),
    INDEX idx_tb_status (status),
    FOREIGN KEY (theater_id) REFERENCES operation_theaters(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

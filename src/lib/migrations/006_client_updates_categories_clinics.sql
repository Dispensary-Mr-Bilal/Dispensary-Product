-- Migration 006: Client Requested Patient, Category, Doctor Specialty & Relationship Updates
-- Additive, idempotent migration preserving all existing tables, foreign keys, and records.

-- 1. Make patients.dob optional (NULL allowed) and patients.last_name default '' for single-name patients
ALTER TABLE patients MODIFY COLUMN last_name VARCHAR(60) NOT NULL DEFAULT '';
ALTER TABLE patients MODIFY COLUMN dob DATE NULL;

-- 2. Add patient_type ('paid', 'free') to patients
SET @has_patient_type := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'patient_type'
);
SET @sql_pt := IF(@has_patient_type = 0,
  "ALTER TABLE patients ADD COLUMN patient_type ENUM('paid', 'free') NOT NULL DEFAULT 'paid' AFTER referral_source",
  'SELECT 1'
);
PREPARE stmt_pt FROM @sql_pt; EXECUTE stmt_pt; DEALLOCATE PREPARE stmt_pt;

-- 3. Add patient_category ('walk_in', 'regular', 'clinic_employee', 'employee_family') to patients
SET @has_patient_cat := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'patient_category'
);
SET @sql_pc := IF(@has_patient_cat = 0,
  "ALTER TABLE patients ADD COLUMN patient_category VARCHAR(40) NOT NULL DEFAULT 'regular' AFTER patient_type",
  'SELECT 1'
);
PREPARE stmt_pc FROM @sql_pc; EXECUTE stmt_pc; DEALLOCATE PREPARE stmt_pc;

-- Backfill patient_type & patient_category for any existing active employee/family benefit patients
UPDATE patients p
JOIN patient_employee_benefits peb ON peb.patient_id = p.id
JOIN employees e ON peb.employee_id = e.id
SET p.patient_category = peb.beneficiary_type,
    p.patient_type = IF(
      peb.eligibility_status = 'active'
      AND e.status = 'active'
      AND (peb.effective_from IS NULL OR peb.effective_from <= CURDATE())
      AND (peb.effective_to IS NULL OR peb.effective_to >= CURDATE()),
      'free',
      'paid'
    );

-- 4. Add 'husband' to patient_employee_benefits.relationship ENUM
ALTER TABLE patient_employee_benefits
  MODIFY COLUMN relationship ENUM('self', 'father', 'mother', 'husband', 'wife', 'son', 'daughter') NOT NULL;

-- 5. Create doctor_categories table for Doctor Specialty Category Management
CREATE TABLE IF NOT EXISTS doctor_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  code VARCHAR(30) NULL,
  description VARCHAR(255) NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default doctor specialty categories idempotently
INSERT IGNORE INTO doctor_categories (name, code, description, status) VALUES
  ('General Physician', 'GP', 'General outpatient primary care and consultations', 'active'),
  ('Internal Medicine', 'INTMED', 'Adult internal medicine and chronic disease care', 'active'),
  ('Pediatrics', 'PEDS', 'Child and adolescent healthcare', 'active'),
  ('Cardiology', 'CARD', 'Cardiovascular diagnosis and management', 'active'),
  ('Orthopedics', 'ORTHO', 'Musculoskeletal and bone care', 'active'),
  ('Dermatology', 'DERM', 'Skin, hair, and nail conditions', 'active'),
  ('Gynecology & Obstetrics', 'GYN', 'Women healthcare and obstetrics', 'active'),
  ('ENT', 'ENT', 'Ear, nose, and throat specialist', 'active'),
  ('Ophthalmology', 'OPHTH', 'Eye and vision care', 'active');

-- 6. Ensure core employee departments (Factory, Clinic, Dispensary) exist in departments table
INSERT IGNORE INTO departments (name, code, description, status) VALUES
  ('Factory', 'FAC', 'Factory workforce and industrial staff', 'active'),
  ('Clinic', 'CLN', 'Clinical and medical operations staff', 'active'),
  ('Dispensary', 'DSP', 'Dispensary and pharmacy operations staff', 'active');

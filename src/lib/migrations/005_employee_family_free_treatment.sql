-- Migration 005: Employee & Immediate Family Free-Treatment Benefit
-- Additive, idempotent migration preserving all existing tables, foreign keys, and records.

CREATE TABLE IF NOT EXISTS patient_employee_benefits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL UNIQUE,
  employee_id INT NOT NULL,
  beneficiary_type ENUM('clinic_employee', 'employee_family') NOT NULL,
  relationship ENUM('self', 'father', 'mother', 'wife', 'son', 'daughter') NOT NULL,
  eligibility_status ENUM('active', 'inactive', 'revoked') NOT NULL DEFAULT 'active',
  effective_from DATE NULL,
  effective_to DATE NULL,
  verified_by INT NULL,
  verified_at DATETIME NULL,
  notes VARCHAR(255) NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_peb_emp_status (employee_id, eligibility_status),
  INDEX idx_peb_type_status (beneficiary_type, eligibility_status),
  CONSTRAINT fk_peb_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  CONSTRAINT fk_peb_employee FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT,
  CONSTRAINT fk_peb_verified_by FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_peb_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @has_benefit_type := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'benefit_type'
);
SET @sql_bt := IF(@has_benefit_type = 0,
  'ALTER TABLE invoices ADD COLUMN benefit_type VARCHAR(40) NULL AFTER discount_amount',
  'SELECT 1'
);
PREPARE stmt_bt FROM @sql_bt; EXECUTE stmt_bt; DEALLOCATE PREPARE stmt_bt;

SET @has_benefit_emp := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'benefit_employee_id'
);
SET @sql_be := IF(@has_benefit_emp = 0,
  'ALTER TABLE invoices ADD COLUMN benefit_employee_id INT NULL AFTER benefit_type',
  'SELECT 1'
);
PREPARE stmt_be FROM @sql_be; EXECUTE stmt_be; DEALLOCATE PREPARE stmt_be;

SET @has_benefit_rel := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'benefit_relationship'
);
SET @sql_br := IF(@has_benefit_rel = 0,
  'ALTER TABLE invoices ADD COLUMN benefit_relationship VARCHAR(30) NULL AFTER benefit_employee_id',
  'SELECT 1'
);
PREPARE stmt_br FROM @sql_br; EXECUTE stmt_br; DEALLOCATE PREPARE stmt_br;

SET @has_benefit_amt := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'benefit_amount'
);
SET @sql_ba := IF(@has_benefit_amt = 0,
  'ALTER TABLE invoices ADD COLUMN benefit_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 AFTER benefit_relationship',
  'SELECT 1'
);
PREPARE stmt_ba FROM @sql_ba; EXECUTE stmt_ba; DEALLOCATE PREPARE stmt_ba;

SET @has_idx_benefit := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND INDEX_NAME = 'idx_inv_benefit'
);
SET @sql_ib := IF(@has_idx_benefit = 0,
  'ALTER TABLE invoices ADD INDEX idx_inv_benefit (benefit_type, benefit_employee_id)',
  'SELECT 1'
);
PREPARE stmt_ib FROM @sql_ib; EXECUTE stmt_ib; DEALLOCATE PREPARE stmt_ib;

SET @has_fk_benefit_emp := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND CONSTRAINT_NAME = 'fk_inv_benefit_employee'
);
SET @sql_fk := IF(@has_fk_benefit_emp = 0,
  'ALTER TABLE invoices ADD CONSTRAINT fk_inv_benefit_employee FOREIGN KEY (benefit_employee_id) REFERENCES employees(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk; EXECUTE stmt_fk; DEALLOCATE PREPARE stmt_fk;

-- Migration 004: Patient Advance Refunds Subledger & Explicit Reconciliation Approvals (RC12)
-- Additive, idempotent migration preserving all existing RC10/RC11 tables and data.

CREATE TABLE IF NOT EXISTS patient_advance_refunds (
  id INT AUTO_INCREMENT PRIMARY KEY,
  refund_number VARCHAR(50) NOT NULL UNIQUE,
  advance_id INT NOT NULL,
  refund_amount DECIMAL(14,2) NOT NULL,
  payment_method ENUM('cash','bank_transfer','card','cheque') NOT NULL,
  refund_date DATE NOT NULL,
  reference_number VARCHAR(100) NULL,
  idempotency_key VARCHAR(120) NULL UNIQUE,
  journal_entry_id INT NULL,
  refunded_by INT NULL,
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_adv_refund_advance (advance_id),
  INDEX idx_adv_refund_date (refund_date),
  INDEX idx_adv_refund_method (payment_method),
  CONSTRAINT fk_adv_refund_advance FOREIGN KEY (advance_id) REFERENCES patient_advances(id) ON DELETE RESTRICT,
  CONSTRAINT fk_adv_refund_je FOREIGN KEY (journal_entry_id) REFERENCES journal_entries(id) ON DELETE SET NULL,
  CONSTRAINT fk_adv_refund_user FOREIGN KEY (refunded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reconciliation_approvals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_code VARCHAR(32) NOT NULL UNIQUE,
  area_name VARCHAR(120) NOT NULL,
  status ENUM('APPROVED_NOT_APPLICABLE') NOT NULL DEFAULT 'APPROVED_NOT_APPLICABLE',
  reason TEXT NOT NULL,
  approved_by INT NOT NULL,
  approved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  revoked_at TIMESTAMP NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_rec_approval_user FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Additive Migration 003: Enterprise Accrual Financial Architecture (RC10)
-- Preserves all 59 existing tables, 66 FKs, and 22 existing Chart of Accounts definitions.

-- 1. Financial Periods
CREATE TABLE IF NOT EXISTS financial_periods (
  id INT AUTO_INCREMENT PRIMARY KEY,
  period_name VARCHAR(64) NOT NULL,
  fiscal_year INT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('open', 'closed', 'locked') NOT NULL DEFAULT 'open',
  closed_by INT NULL,
  closed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_period_dates (start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Journal Entries Enhancements (source_module, source_event, idempotency, period, branch, approval, reversal)
ALTER TABLE journal_entries
  MODIFY COLUMN status ENUM('draft', 'approved', 'posted', 'reversed') NOT NULL DEFAULT 'posted',
  ADD COLUMN source_module VARCHAR(64) NULL AFTER reference_type,
  ADD COLUMN source_event VARCHAR(64) NULL AFTER source_module,
  ADD COLUMN idempotency_key VARCHAR(128) NULL AFTER reference_id,
  ADD COLUMN period_id INT NULL AFTER entry_date,
  ADD COLUMN branch_id INT NULL AFTER created_by,
  ADD COLUMN approved_by INT NULL AFTER branch_id,
  ADD COLUMN reversed_entry_id INT NULL AFTER approved_by,
  ADD UNIQUE KEY uq_journal_idempotency (idempotency_key);

-- 3. Tax Codes (zero default rates invented; disabled/exempt until accountant configures)
CREATE TABLE IF NOT EXISTS tax_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tax_code VARCHAR(32) NOT NULL UNIQUE,
  tax_name VARCHAR(100) NOT NULL,
  tax_type ENUM('output', 'input', 'exempt') NOT NULL DEFAULT 'exempt',
  rate_percent DECIMAL(6,3) NOT NULL DEFAULT 0.000,
  is_inclusive TINYINT(1) NOT NULL DEFAULT 0,
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  account_code VARCHAR(20) NOT NULL DEFAULT '2030',
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3b. Invoices Enhancements (consolidated enum, due_date, tax_code_id, accrual_journal_id, is_finalized)
ALTER TABLE invoices
  MODIFY COLUMN invoice_type ENUM('consultation','pharmacy','laboratory','procedure','ipd','consolidated') NOT NULL DEFAULT 'procedure',
  ADD COLUMN tax_code_id INT NULL AFTER tax_amount,
  ADD COLUMN due_date DATE NULL AFTER payment_status,
  ADD COLUMN accrual_journal_id INT NULL AFTER notes,
  ADD COLUMN is_finalized TINYINT(1) NOT NULL DEFAULT 1 AFTER accrual_journal_id;

-- 4. Supplier Payments & Allocations
CREATE TABLE IF NOT EXISTS supplier_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  payment_number VARCHAR(40) NOT NULL UNIQUE,
  supplier_id INT NOT NULL,
  payment_date DATE NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  payment_method ENUM('cash', 'bank_transfer', 'cheque', 'online') NOT NULL DEFAULT 'bank_transfer',
  reference_number VARCHAR(80) NULL,
  idempotency_key VARCHAR(128) NULL UNIQUE,
  status ENUM('posted', 'reversed') NOT NULL DEFAULT 'posted',
  journal_entry_id INT NULL,
  created_by INT NULL,
  approved_by INT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sp_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS supplier_payment_allocations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  supplier_payment_id INT NOT NULL,
  grn_id INT NULL,
  allocated_amount DECIMAL(14,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_spa_payment FOREIGN KEY (supplier_payment_id) REFERENCES supplier_payments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Patient Advances & Applications
CREATE TABLE IF NOT EXISTS patient_advances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  advance_number VARCHAR(40) NOT NULL UNIQUE,
  patient_id INT NOT NULL,
  collection_date DATE NOT NULL,
  original_amount DECIMAL(14,2) NOT NULL,
  remaining_amount DECIMAL(14,2) NOT NULL,
  refunded_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  payment_method ENUM('cash', 'card', 'bank_transfer', 'online') NOT NULL DEFAULT 'cash',
  reference_number VARCHAR(80) NULL,
  status ENUM('active', 'exhausted', 'refunded') NOT NULL DEFAULT 'active',
  journal_entry_id INT NULL,
  created_by INT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pa_patient FOREIGN KEY (patient_id) REFERENCES patients(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_advance_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  advance_id INT NOT NULL,
  invoice_id INT NOT NULL,
  applied_amount DECIMAL(14,2) NOT NULL,
  journal_entry_id INT NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_paa_advance FOREIGN KEY (advance_id) REFERENCES patient_advances(id),
  CONSTRAINT fk_paa_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Inventory Adjustments & Write-Offs
CREATE TABLE IF NOT EXISTS inventory_adjustments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  adjustment_number VARCHAR(40) NOT NULL UNIQUE,
  medicine_id INT NOT NULL,
  batch_id INT NOT NULL,
  adjustment_type ENUM('expired_writeoff', 'damaged_writeoff', 'supplier_return', 'patient_return', 'positive_adj', 'negative_adj') NOT NULL,
  quantity_change INT NOT NULL,
  unit_cost DECIMAL(14,2) NOT NULL,
  total_value DECIMAL(14,2) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  reference_doc VARCHAR(80) NULL,
  journal_entry_id INT NULL,
  created_by INT NULL,
  approved_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ia_medicine FOREIGN KEY (medicine_id) REFERENCES medicines(id),
  CONSTRAINT fk_ia_batch FOREIGN KEY (batch_id) REFERENCES medicine_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Credit Notes & Itemized Credit Note Lines
CREATE TABLE IF NOT EXISTS credit_notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  credit_note_number VARCHAR(40) NOT NULL UNIQUE,
  invoice_id INT NOT NULL,
  patient_id INT NOT NULL,
  issue_date DATE NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL,
  tax_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(14,2) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  journal_entry_id INT NULL,
  created_by INT NULL,
  approved_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cn_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  CONSTRAINT fk_cn_patient FOREIGN KEY (patient_id) REFERENCES patients(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS credit_note_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  credit_note_id INT NOT NULL,
  invoice_item_id INT NULL,
  item_type VARCHAR(40) NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(14,2) NOT NULL,
  tax_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  line_total DECIMAL(14,2) NOT NULL,
  CONSTRAINT fk_cni_cn FOREIGN KEY (credit_note_id) REFERENCES credit_notes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Fixed Asset Capitalization, Depreciation & Disposal Columns + Runs (reuses existing assets.salvage_value)
ALTER TABLE assets
  ADD COLUMN in_service_date DATE NULL AFTER purchase_date,
  ADD COLUMN useful_life_months INT NULL AFTER in_service_date,
  ADD COLUMN accumulated_depreciation DECIMAL(14,2) NOT NULL DEFAULT 0.00 AFTER salvage_value;

CREATE TABLE IF NOT EXISTS asset_depreciation_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  asset_id INT NOT NULL,
  period_id INT NOT NULL,
  depreciation_amount DECIMAL(14,2) NOT NULL,
  journal_entry_id INT NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_asset_period_dep (asset_id, period_id),
  CONSTRAINT fk_adr_asset FOREIGN KEY (asset_id) REFERENCES assets(id),
  CONSTRAINT fk_adr_period FOREIGN KEY (period_id) REFERENCES financial_periods(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Payroll Journal References
ALTER TABLE payrolls
  ADD COLUMN accrual_journal_id INT NULL AFTER paid_at,
  ADD COLUMN payment_journal_id INT NULL AFTER accrual_journal_id;

-- 10. Internal Cash/Bank Fund Transfers & Bank Reconciliation
CREATE TABLE IF NOT EXISTS fund_transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transfer_number VARCHAR(40) NOT NULL UNIQUE,
  transfer_date DATE NOT NULL,
  from_account_code VARCHAR(20) NOT NULL,
  to_account_code VARCHAR(20) NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  reference_number VARCHAR(80) NULL,
  journal_entry_id INT NULL,
  created_by INT NULL,
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bank_reconciliations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reconciliation_number VARCHAR(40) NOT NULL UNIQUE,
  account_code VARCHAR(20) NOT NULL,
  statement_date DATE NOT NULL,
  statement_balance DECIMAL(14,2) NOT NULL,
  book_balance DECIMAL(14,2) NOT NULL,
  difference DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('draft', 'reconciled') NOT NULL DEFAULT 'draft',
  reconciled_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bank_reconciliation_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reconciliation_id INT NOT NULL,
  journal_entry_id INT NULL,
  description VARCHAR(255) NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  is_cleared TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_bri_rec FOREIGN KEY (reconciliation_id) REFERENCES bank_reconciliations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Opening Balances Register
CREATE TABLE IF NOT EXISTS opening_balances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  batch_number VARCHAR(40) NOT NULL,
  period_id INT NULL,
  entry_date DATE NOT NULL,
  account_code VARCHAR(20) NOT NULL,
  debit DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  credit DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  subledger_type VARCHAR(40) NULL,
  subledger_ref VARCHAR(80) NULL,
  journal_entry_id INT NULL,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Proposed COA Extension (9 accounts, preserving all 22 existing accounts)
INSERT IGNORE INTO chart_of_accounts (account_code, account_name, account_type, is_active, current_balance) VALUES
('1039', 'Allowance for Doubtful Receivables', 'Asset', 1, 0.00),
('1590', 'Accumulated Depreciation', 'Asset', 1, 0.00),
('2040', 'Patient Advances & Deposits', 'Liability', 1, 0.00),
('2050', 'Payroll Deductions & Withholdings Payable', 'Liability', 1, 0.00),
('3020', 'Retained Earnings', 'Equity', 1, 0.00),
('4050', 'IPD Room & Bed Revenue', 'Revenue', 1, 0.00),
('4060', 'Operation Theater & Surgical Revenue', 'Revenue', 1, 0.00),
('5080', 'Inventory Write-Off & Adjustment Expense', 'Expense', 1, 0.00),
('5090', 'Bad Debt Expense', 'Expense', 1, 0.00);

-- Migration 007: Enterprise Multi-Branch Architecture (3-Dispensary Support)
-- Additive, idempotent migration preserving all existing tables, foreign keys, and records.
-- Does NOT guess or alter historical branch_id values on existing operational records.

-- 1. Enhance branches table with responsible manager and operational config
SET @has_mgr_id := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'branches' AND COLUMN_NAME = 'manager_user_id'
);
SET @sql_bm1 := IF(@has_mgr_id = 0,
  'ALTER TABLE branches ADD COLUMN manager_user_id INT NULL AFTER phone',
  'SELECT 1'
);
PREPARE s_bm1 FROM @sql_bm1; EXECUTE s_bm1; DEALLOCATE PREPARE s_bm1;

SET @has_mgr_name := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'branches' AND COLUMN_NAME = 'manager_name'
);
SET @sql_bm2 := IF(@has_mgr_name = 0,
  'ALTER TABLE branches ADD COLUMN manager_name VARCHAR(120) NULL AFTER manager_user_id',
  'SELECT 1'
);
PREPARE s_bm2 FROM @sql_bm2; EXECUTE s_bm2; DEALLOCATE PREPARE s_bm2;

SET @has_cfg := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'branches' AND COLUMN_NAME = 'config_json'
);
SET @sql_bm3 := IF(@has_cfg = 0,
  'ALTER TABLE branches ADD COLUMN config_json TEXT NULL AFTER status',
  'SELECT 1'
);
PREPARE s_bm3 FROM @sql_bm3; EXECUTE s_bm3; DEALLOCATE PREPARE s_bm3;

SET @has_fk_bm := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'branches' AND CONSTRAINT_NAME = 'fk_branches_manager'
);
SET @sql_fk_bm := IF(@has_fk_bm = 0,
  'ALTER TABLE branches ADD CONSTRAINT fk_branches_manager FOREIGN KEY (manager_user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE s_fkb FROM @sql_fk_bm; EXECUTE s_fkb; DEALLOCATE PREPARE s_fkb;

-- 2. Explicit multi-branch access table for central or cross-branch staff
CREATE TABLE IF NOT EXISTS user_branch_access (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  branch_id INT NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_branch (user_id, branch_id),
  INDEX idx_uba_branch (branch_id),
  CONSTRAINT fk_uba_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_uba_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Add registration_branch_id to global patients master (nullable, preserves all existing MRNs)
SET @has_pat_reg_br := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'registration_branch_id'
);
SET @sql_prb := IF(@has_pat_reg_br = 0,
  'ALTER TABLE patients ADD COLUMN registration_branch_id INT NULL AFTER created_by, ADD INDEX idx_patients_reg_branch (registration_branch_id), ADD CONSTRAINT fk_patients_reg_branch FOREIGN KEY (registration_branch_id) REFERENCES branches(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE s_prb FROM @sql_prb; EXECUTE s_prb; DEALLOCATE PREPARE s_prb;

-- 4. Add branch_id + index + FK to branch-scoped operational tables
SET @has_doc_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctors' AND COLUMN_NAME = 'branch_id');
SET @sql_doc_br := IF(@has_doc_br = 0, 'ALTER TABLE doctors ADD COLUMN branch_id INT NULL AFTER user_id, ADD INDEX idx_doctors_branch (branch_id), ADD CONSTRAINT fk_doctors_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_db FROM @sql_doc_br; EXECUTE s_db; DEALLOCATE PREPARE s_db;

SET @has_dr_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'doctor_rosters' AND COLUMN_NAME = 'branch_id');
SET @sql_dr_br := IF(@has_dr_br = 0, 'ALTER TABLE doctor_rosters ADD COLUMN branch_id INT NULL AFTER doctor_id, ADD INDEX idx_doctor_rosters_branch (branch_id), ADD CONSTRAINT fk_doctor_rosters_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_drb FROM @sql_dr_br; EXECUTE s_drb; DEALLOCATE PREPARE s_drb;

SET @has_emp_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'employees' AND COLUMN_NAME = 'branch_id');
SET @sql_emp_br := IF(@has_emp_br = 0, 'ALTER TABLE employees ADD COLUMN branch_id INT NULL AFTER department, ADD INDEX idx_employees_branch (branch_id), ADD CONSTRAINT fk_employees_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_eb FROM @sql_emp_br; EXECUTE s_eb; DEALLOCATE PREPARE s_eb;

SET @has_att_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'attendance' AND COLUMN_NAME = 'branch_id');
SET @sql_att_br := IF(@has_att_br = 0, 'ALTER TABLE attendance ADD COLUMN branch_id INT NULL AFTER employee_id, ADD INDEX idx_attendance_branch (branch_id), ADD CONSTRAINT fk_attendance_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_atb FROM @sql_att_br; EXECUTE s_atb; DEALLOCATE PREPARE s_atb;

SET @has_apt_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments' AND COLUMN_NAME = 'branch_id');
SET @sql_apt_br := IF(@has_apt_br = 0, 'ALTER TABLE appointments ADD COLUMN branch_id INT NULL AFTER doctor_id, ADD INDEX idx_appointments_branch (branch_id), ADD CONSTRAINT fk_appointments_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_apb FROM @sql_apt_br; EXECUTE s_apb; DEALLOCATE PREPARE s_apb;

SET @has_q_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'queues' AND COLUMN_NAME = 'branch_id');
SET @sql_q_br := IF(@has_q_br = 0, 'ALTER TABLE queues ADD COLUMN branch_id INT NULL AFTER appointment_id, ADD INDEX idx_queues_branch_date (branch_id, queue_date), ADD CONSTRAINT fk_queues_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_qb FROM @sql_q_br; EXECUTE s_qb; DEALLOCATE PREPARE s_qb;

SET @has_con_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'consultations' AND COLUMN_NAME = 'branch_id');
SET @sql_con_br := IF(@has_con_br = 0, 'ALTER TABLE consultations ADD COLUMN branch_id INT NULL AFTER queue_id, ADD INDEX idx_consultations_branch (branch_id), ADD CONSTRAINT fk_consultations_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_cb FROM @sql_con_br; EXECUTE s_cb; DEALLOCATE PREPARE s_cb;

SET @has_rx_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'prescriptions' AND COLUMN_NAME = 'branch_id');
SET @sql_rx_br := IF(@has_rx_br = 0, 'ALTER TABLE prescriptions ADD COLUMN branch_id INT NULL AFTER doctor_id, ADD INDEX idx_prescriptions_branch (branch_id), ADD CONSTRAINT fk_prescriptions_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_rxb FROM @sql_rx_br; EXECUTE s_rxb; DEALLOCATE PREPARE s_rxb;

SET @has_mb_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'medicine_batches' AND COLUMN_NAME = 'branch_id');
SET @sql_mb_br := IF(@has_mb_br = 0, 'ALTER TABLE medicine_batches ADD COLUMN branch_id INT NULL AFTER medicine_id, ADD INDEX idx_batches_branch_med (branch_id, medicine_id), ADD CONSTRAINT fk_batches_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_mbb FROM @sql_mb_br; EXECUTE s_mbb; DEALLOCATE PREPARE s_mbb;

-- Allow the same manufacturer batch_number to be stocked independently per branch
-- Add uq_med_branch_batch BEFORE dropping uq_med_batch so medicine_id FK always has a supporting index
SET @has_new_uq_mb := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'medicine_batches' AND INDEX_NAME = 'uq_med_branch_batch');
SET @sql_add_uq_mb := IF(@has_new_uq_mb = 0, 'ALTER TABLE medicine_batches ADD UNIQUE KEY uq_med_branch_batch (medicine_id, branch_id, batch_number)', 'SELECT 1');
PREPARE s_aum FROM @sql_add_uq_mb; EXECUTE s_aum; DEALLOCATE PREPARE s_aum;

SET @has_old_uq_mb := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'medicine_batches' AND INDEX_NAME = 'uq_med_batch');
SET @sql_drop_uq_mb := IF(@has_old_uq_mb > 0, 'ALTER TABLE medicine_batches DROP INDEX uq_med_batch', 'SELECT 1');
PREPARE s_dum FROM @sql_drop_uq_mb; EXECUTE s_dum; DEALLOCATE PREPARE s_dum;

SET @has_sl_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'stock_ledger' AND COLUMN_NAME = 'branch_id');
SET @sql_sl_br := IF(@has_sl_br = 0, 'ALTER TABLE stock_ledger ADD COLUMN branch_id INT NULL AFTER batch_id, ADD INDEX idx_stock_ledger_branch (branch_id), ADD CONSTRAINT fk_stock_ledger_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_slb FROM @sql_sl_br; EXECUTE s_slb; DEALLOCATE PREPARE s_slb;

ALTER TABLE stock_ledger
  MODIFY COLUMN transaction_type ENUM('purchase_receipt', 'sale_dispense', 'return_in', 'return_out', 'adjustment_add', 'adjustment_sub', 'transfer_out', 'transfer_in') NOT NULL;

SET @has_lo_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lab_orders' AND COLUMN_NAME = 'branch_id');
SET @sql_lo_br := IF(@has_lo_br = 0, 'ALTER TABLE lab_orders ADD COLUMN branch_id INT NULL AFTER consultation_id, ADD INDEX idx_lab_orders_branch (branch_id), ADD CONSTRAINT fk_lab_orders_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_lob FROM @sql_lo_br; EXECUTE s_lob; DEALLOCATE PREPARE s_lob;

SET @has_inv_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND COLUMN_NAME = 'branch_id');
SET @sql_inv_br := IF(@has_inv_br = 0, 'ALTER TABLE invoices ADD COLUMN branch_id INT NULL AFTER patient_id, ADD INDEX idx_invoices_branch (branch_id), ADD CONSTRAINT fk_invoices_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_ib FROM @sql_inv_br; EXECUTE s_ib; DEALLOCATE PREPARE s_ib;

SET @has_pay_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payments' AND COLUMN_NAME = 'branch_id');
SET @sql_pay_br := IF(@has_pay_br = 0, 'ALTER TABLE payments ADD COLUMN branch_id INT NULL AFTER invoice_id, ADD INDEX idx_payments_branch (branch_id), ADD CONSTRAINT fk_payments_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_pb FROM @sql_pay_br; EXECUTE s_pb; DEALLOCATE PREPARE s_pb;

SET @has_cs_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'cash_shifts' AND COLUMN_NAME = 'branch_id');
SET @sql_cs_br := IF(@has_cs_br = 0, 'ALTER TABLE cash_shifts ADD COLUMN branch_id INT NULL AFTER cashier_id, ADD INDEX idx_cash_shifts_branch (branch_id), ADD CONSTRAINT fk_cash_shifts_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_csb FROM @sql_cs_br; EXECUTE s_csb; DEALLOCATE PREPARE s_csb;

SET @has_exp_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'expenses' AND COLUMN_NAME = 'branch_id');
SET @sql_exp_br := IF(@has_exp_br = 0, 'ALTER TABLE expenses ADD COLUMN branch_id INT NULL AFTER account_id, ADD INDEX idx_expenses_branch (branch_id), ADD CONSTRAINT fk_expenses_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_exb FROM @sql_exp_br; EXECUTE s_exb; DEALLOCATE PREPARE s_exb;

SET @has_po_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'purchase_orders' AND COLUMN_NAME = 'branch_id');
SET @sql_po_br := IF(@has_po_br = 0, 'ALTER TABLE purchase_orders ADD COLUMN branch_id INT NULL AFTER supplier_id, ADD INDEX idx_po_branch (branch_id), ADD CONSTRAINT fk_po_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_pob FROM @sql_po_br; EXECUTE s_pob; DEALLOCATE PREPARE s_pob;

SET @has_grn_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'goods_receipt_notes' AND COLUMN_NAME = 'branch_id');
SET @sql_grn_br := IF(@has_grn_br = 0, 'ALTER TABLE goods_receipt_notes ADD COLUMN branch_id INT NULL AFTER purchase_order_id, ADD INDEX idx_grn_branch (branch_id), ADD CONSTRAINT fk_grn_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_gb FROM @sql_grn_br; EXECUTE s_gb; DEALLOCATE PREPARE s_gb;

SET @has_adm_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patient_admissions' AND COLUMN_NAME = 'branch_id');
SET @sql_adm_br := IF(@has_adm_br = 0, 'ALTER TABLE patient_admissions ADD COLUMN branch_id INT NULL AFTER patient_id, ADD INDEX idx_admissions_branch (branch_id), ADD CONSTRAINT fk_admissions_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_ab FROM @sql_adm_br; EXECUTE s_ab; DEALLOCATE PREPARE s_ab;

SET @has_sr_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'service_requests' AND COLUMN_NAME = 'branch_id');
SET @sql_sr_br := IF(@has_sr_br = 0, 'ALTER TABLE service_requests ADD COLUMN branch_id INT NULL AFTER doctor_id, ADD INDEX idx_service_requests_branch (branch_id), ADD CONSTRAINT fk_service_requests_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_srb FROM @sql_sr_br; EXECUTE s_srb; DEALLOCATE PREPARE s_srb;

SET @has_pr_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payrolls' AND COLUMN_NAME = 'branch_id');
SET @sql_pr_br := IF(@has_pr_br = 0, 'ALTER TABLE payrolls ADD COLUMN branch_id INT NULL AFTER employee_id, ADD INDEX idx_payrolls_branch (branch_id), ADD CONSTRAINT fk_payrolls_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_prb2 FROM @sql_pr_br; EXECUTE s_prb2; DEALLOCATE PREPARE s_prb2;

SET @has_lv_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leaves' AND COLUMN_NAME = 'branch_id');
SET @sql_lv_br := IF(@has_lv_br = 0, 'ALTER TABLE leaves ADD COLUMN branch_id INT NULL AFTER employee_id, ADD INDEX idx_leaves_branch (branch_id), ADD CONSTRAINT fk_leaves_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_lvb FROM @sql_lv_br; EXECUTE s_lvb; DEALLOCATE PREPARE s_lvb;

SET @has_ast_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assets' AND COLUMN_NAME = 'branch_id');
SET @sql_ast_br := IF(@has_ast_br = 0, 'ALTER TABLE assets ADD COLUMN branch_id INT NULL AFTER asset_code, ADD INDEX idx_assets_branch (branch_id), ADD CONSTRAINT fk_assets_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_astb FROM @sql_ast_br; EXECUTE s_astb; DEALLOCATE PREPARE s_astb;

SET @has_cfb_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'crm_feedbacks' AND COLUMN_NAME = 'branch_id');
SET @sql_cfb_br := IF(@has_cfb_br = 0, 'ALTER TABLE crm_feedbacks ADD COLUMN branch_id INT NULL AFTER patient_id, ADD INDEX idx_crm_feedbacks_branch (branch_id), ADD CONSTRAINT fk_crm_feedbacks_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_cfbb FROM @sql_cfb_br; EXECUTE s_cfbb; DEALLOCATE PREPARE s_cfbb;

SET @has_ccm_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'crm_complaints' AND COLUMN_NAME = 'branch_id');
SET @sql_ccm_br := IF(@has_ccm_br = 0, 'ALTER TABLE crm_complaints ADD COLUMN branch_id INT NULL AFTER patient_id, ADD INDEX idx_crm_complaints_branch (branch_id), ADD CONSTRAINT fk_crm_complaints_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_ccmb FROM @sql_ccm_br; EXECUTE s_ccmb; DEALLOCATE PREPARE s_ccmb;

SET @has_cc_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'crm_communications' AND COLUMN_NAME = 'branch_id');
SET @sql_cc_br := IF(@has_cc_br = 0, 'ALTER TABLE crm_communications ADD COLUMN branch_id INT NULL AFTER patient_id, ADD INDEX idx_crm_comms_branch (branch_id), ADD CONSTRAINT fk_crm_comms_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_ccb FROM @sql_cc_br; EXECUTE s_ccb; DEALLOCATE PREPARE s_ccb;

SET @has_sp_br := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'supplier_payments' AND COLUMN_NAME = 'branch_id');
SET @sql_sp_br := IF(@has_sp_br = 0, 'ALTER TABLE supplier_payments ADD COLUMN branch_id INT NULL AFTER supplier_id, ADD INDEX idx_supplier_payments_branch (branch_id), ADD CONSTRAINT fk_supplier_payments_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE s_spb FROM @sql_sp_br; EXECUTE s_spb; DEALLOCATE PREPARE s_spb;

-- 5. Auditable Inter-Branch Pharmacy Stock Transfers
CREATE TABLE IF NOT EXISTS stock_transfers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transfer_number VARCHAR(40) NOT NULL UNIQUE,
  from_branch_id INT NOT NULL,
  to_branch_id INT NOT NULL,
  status ENUM('pending', 'in_transit', 'completed', 'cancelled') NOT NULL DEFAULT 'completed',
  notes VARCHAR(255) NULL,
  requested_by INT NULL,
  approved_by INT NULL,
  completed_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  INDEX idx_st_from (from_branch_id),
  INDEX idx_st_to (to_branch_id),
  CONSTRAINT fk_st_from_branch FOREIGN KEY (from_branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_st_to_branch FOREIGN KEY (to_branch_id) REFERENCES branches(id) ON DELETE RESTRICT,
  CONSTRAINT fk_st_req_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_st_app_user FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_st_cmp_user FOREIGN KEY (completed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_transfer_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transfer_id INT NOT NULL,
  medicine_id INT NOT NULL,
  source_batch_id INT NOT NULL,
  destination_batch_id INT NULL,
  batch_number VARCHAR(50) NOT NULL,
  expiry_date DATE NOT NULL,
  quantity INT NOT NULL,
  unit_cost DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT fk_sti_transfer FOREIGN KEY (transfer_id) REFERENCES stock_transfers(id) ON DELETE CASCADE,
  CONSTRAINT fk_sti_med FOREIGN KEY (medicine_id) REFERENCES medicines(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sti_src_batch FOREIGN KEY (source_batch_id) REFERENCES medicine_batches(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

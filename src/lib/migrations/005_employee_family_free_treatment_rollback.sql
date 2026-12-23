-- Rollback for Migration 005: Employee & Immediate Family Free-Treatment Benefit
SET @has_fk_benefit_emp := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND CONSTRAINT_NAME = 'fk_inv_benefit_employee'
);
SET @sql_fk := IF(@has_fk_benefit_emp > 0,
  'ALTER TABLE invoices DROP FOREIGN KEY fk_inv_benefit_employee',
  'SELECT 1'
);
PREPARE stmt_fk FROM @sql_fk; EXECUTE stmt_fk; DEALLOCATE PREPARE stmt_fk;

SET @has_idx_benefit := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND INDEX_NAME = 'idx_inv_benefit'
);
SET @sql_ib := IF(@has_idx_benefit > 0,
  'ALTER TABLE invoices DROP INDEX idx_inv_benefit',
  'SELECT 1'
);
PREPARE stmt_ib FROM @sql_ib; EXECUTE stmt_ib; DEALLOCATE PREPARE stmt_ib;

ALTER TABLE invoices
  DROP COLUMN IF EXISTS benefit_amount,
  DROP COLUMN IF EXISTS benefit_relationship,
  DROP COLUMN IF EXISTS benefit_employee_id,
  DROP COLUMN IF EXISTS benefit_type;

DROP TABLE IF EXISTS patient_employee_benefits;

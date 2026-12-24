-- Rollback for Migration 006 (preserves existing data safely)
DROP TABLE IF EXISTS doctor_categories;

SET @has_patient_cat := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'patient_category'
);
SET @sql_pc := IF(@has_patient_cat > 0,
  'ALTER TABLE patients DROP COLUMN patient_category',
  'SELECT 1'
);
PREPARE stmt_pc FROM @sql_pc; EXECUTE stmt_pc; DEALLOCATE PREPARE stmt_pc;

SET @has_patient_type := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'patients' AND COLUMN_NAME = 'patient_type'
);
SET @sql_pt := IF(@has_patient_type > 0,
  'ALTER TABLE patients DROP COLUMN patient_type',
  'SELECT 1'
);
PREPARE stmt_pt FROM @sql_pt; EXECUTE stmt_pt; DEALLOCATE PREPARE stmt_pt;

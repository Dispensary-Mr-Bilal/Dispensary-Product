-- ============================================================================
-- Migration Rollback: 001_inpatient_hospital_operations_rollback.sql
-- Description: Safely drops hospital operations tables in reverse dependency order.
-- ============================================================================

DROP TABLE IF EXISTS theater_bookings;
DROP TABLE IF EXISTS operation_theaters;
DROP TABLE IF EXISTS bed_assignments;
DROP TABLE IF EXISTS patient_admissions;
DROP TABLE IF EXISTS beds;
DROP TABLE IF EXISTS rooms;

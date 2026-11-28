-- Rollback for Migration 004: Patient Advance Refunds Subledger & Explicit Reconciliation Approvals
DROP TABLE IF EXISTS reconciliation_approvals;
DROP TABLE IF EXISTS patient_advance_refunds;

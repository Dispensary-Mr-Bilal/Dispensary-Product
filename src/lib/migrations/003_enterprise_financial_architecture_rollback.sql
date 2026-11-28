-- Rollback Script for Failed Unpopulated Migration 003 ONLY
-- NOTE: MySQL DDL statements perform implicit commits. For partially failed migrations on any populated DB,
-- restore from the verified AES-256-GCM pre-migration backup instead of running DROP statements.

DROP TABLE IF EXISTS opening_balances;
DROP TABLE IF EXISTS bank_reconciliation_items;
DROP TABLE IF EXISTS bank_reconciliations;
DROP TABLE IF EXISTS fund_transfers;
DROP TABLE IF EXISTS asset_depreciation_runs;
DROP TABLE IF EXISTS credit_note_items;
DROP TABLE IF EXISTS credit_notes;
DROP TABLE IF EXISTS inventory_adjustments;
DROP TABLE IF EXISTS patient_advance_applications;
DROP TABLE IF EXISTS patient_advances;
DROP TABLE IF EXISTS supplier_payment_allocations;
DROP TABLE IF EXISTS supplier_payments;
DROP TABLE IF EXISTS tax_codes;
DROP TABLE IF EXISTS financial_periods;

DELETE FROM chart_of_accounts WHERE account_code IN ('1039','1590','2040','2050','3020','4050','4060','5080','5090');

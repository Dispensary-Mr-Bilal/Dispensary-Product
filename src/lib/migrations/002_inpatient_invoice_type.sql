-- ============================================================================
-- Migration: 002_inpatient_invoice_type.sql
-- Description: Extends invoices.invoice_type ENUM to include 'ipd' for
--              Inpatient (IPD) stay & discharge billing categorization.
-- Safety: Preserves all existing invoice_type values and existing rows.
-- ============================================================================

ALTER TABLE invoices
  MODIFY COLUMN invoice_type ENUM('consultation','pharmacy','laboratory','procedure','consolidated','ipd') NOT NULL;

ALTER TABLE invoice_items
  MODIFY COLUMN item_type ENUM('consultation','medicine','lab_test','procedure','room_charge','bed_charge') NOT NULL;

# DMS — READ-ONLY DATABASE CONTAMINATION INVESTIGATION REPORT

**Document ID:** `DMS-SEC-CONTAM-2026-001`  
**Investigated Database:** `dispensary_erp_clean_client`  
**Investigation Mode:** Strictly Read-Only (Zero deletions, truncations, or resets performed)  
**Pre-Correction Encrypted Backup:** Created under `backups/clean_client_contamination_evidence_*.sql.enc` (AES-256-GCM)

---

## 1. Root Cause Identified
- **Responsible Script:** `scripts/test-workflows.js` (lines 7–32).
- **Mechanism:** `scripts/test-workflows.js` directly loaded `.env.local` and fell back to `process.env.MYSQL_DATABASE` (`dispensary_erp_clean_client`), bypassing `scripts/isolated_test_env.js` and `dms_iso_*` database isolation.
- **Execution Timestamps Observed:** 4 runs (`2026-11-27T17:10:15Z`, `18:59:28Z`, `19:16:16Z`, and `2026-11-28T09:00:48Z`).

---

## 2. Complete Table-by-Table Contamination Inventory (All 59 Tables Audited)

- **Clean Baseline Tables (5 tables, 449 rows — Intact):** `branches` (`1`), `chart_of_accounts` (`22`, all `current_balance = 0.00`), `role_permissions` (`400`), `roles` (`15`), `system_settings` (`11`).
- **Empty Tables (35 tables, 0 rows):** Including `users` (`0`), `invoice_items` (`0`), `journal_entry_lines` (`0`), `audit_logs` (`0`), `user_sessions` (`0`), `password_reset_tokens` (`0`).
- **Contaminated Operational Tables (19 tables, 70 synthetic rows total):**
  - `1` row each: `doctors` (`DOC-TEST`), `lab_test_catalog` (`TEST-CBC`).
  - `4` rows each: `appointments`, `assets`, `attendance`, `consultations`, `crm_complaints`, `employees`, `invoices` (`id` `6`–`9`, `INV-TEST-*`, `Rs. 30.00`), `journal_entries` (`id` `6`–`9`, `JRN-TEST-*`, `Rs. 30.00`), `lab_orders`, `medicine_batches`, `medicines`, `patients` (`id` `15`–`18`), `payments` (`id` `6`–`9`, `PAY-TEST-*`, `Rs. 30.00`), `prescriptions`, `queues`, `stock_ledger`, `suppliers`.

---

## 3. Corrective & Preventive Actions
1. **Permanent Leakage Prevention:** `scripts/test-workflows.js` refactored to run exclusively via `scripts/isolated_test_env.js` (`dms_iso_workflows_*` + least-privilege `dmsiso_*` DB user + fail-closed `PROTECTED_DBS` denylist covering `dispensary_erp`, `dispensary_erp_clean_client`, and `dispensary_erp_rc10_clean_client`).
2. **Client Database Status:** `dispensary_erp_clean_client` preserved untouched pending explicit project sponsor authorization to provision a fresh `dispensary_erp_rc10_clean_client` from `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (SHA-256 `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`).

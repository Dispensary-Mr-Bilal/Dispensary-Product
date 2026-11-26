# DMS — FINAL CLEAN DATABASE & ADMINISTRATION AUDIT REPORT

**Project Name:** DMS — Dispensary Management System
**Document Code:** DMS-DOC-CLEAN-DB-ADMIN-2026-FINAL
**Classification:** `DMS — CLEAN CLIENT-NEUTRAL RELEASE CANDIDATE READY FOR AUTHORIZED CLIENT ONBOARDING`
**Release Baseline:** `dms-v1.0.0-rc.1` | Git Baseline: `4d265328cebe760aff408759f225f3051ae5e439`
**Verified Clean Production Backup:** `backups/dms_v1_0_0_rc1_final_clean_database_1795709697660.sql`
**Backup SHA-256 Checksum:** `b9160371f948ad72863a416602d9bbc75ab18a700f4d96ef110316d40f4ca7cb` (76,567 bytes)
**Database Tables:** 53 Tables | Foreign Key Constraints: 54 FKs Intact
**Operational Record Status:** Exactly 0 Operational Records Across 47 Empty Tables
**Preserved Baseline Rows:** Exactly 450 Configuration & Structural Records Across 6 Tables

---

## 1. Executive Summary

This report establishes the complete, audited, and mathematically reconciled inventory of the **DMS — Dispensary Management System** database (`dispensary_erp`).

All mock operational records, unapproved demonstration master catalog entries (demo clinical services, departments, designations, lab catalog definitions), and legacy branding elements have been removed through authorized cleanup procedures. Every retained record has an established architectural or application dependency.

---

## 2. Mathematical Reconciliation & Cleanup Phasing

The row count of the database has been reconciled across all development and cleanup milestones:

$$\text{Initial Pre-Cleanup Rows (608)} - \text{Phase 1 (129)} - \text{Phase 2 (21)} - \text{Phase 3 (8)} = \mathbf{450\text{ Baseline Configuration Rows}}$$

```
+-----------------------------------------------------------------------------------------------+
| CLEANUP PHASE            | ROWS REMOVED | CLASSIFICATION & TABLES TARGETED                    |
+--------------------------+--------------+-----------------------------------------------------+
| Phase 1: Operational     |     129      | Test patient visits, appointments, invoices,        |
|                          |              | mock consultations, prescriptions, stock entries,   |
|                          |              | test users, audit logs, login attempts, sessions.   |
| Phase 2: Demo Masters    |      21      | 10 demo services, 6 demo departments,               |
|                          |              | 5 demo designations (zero dependencies).            |
| Phase 3: Demo Lab Tests  |       8      | 8 demo lab test definitions in lab_test_catalog.    |
+--------------------------+--------------+-----------------------------------------------------+
| TOTAL RECORDS PURGED     |     158      | 100% Mock / Demo Data Eliminated                    |
+--------------------------+--------------+-----------------------------------------------------+
```

---

## 3. Complete Database Table-by-Table Inventory (53 Tables)

| Table Name | Before Cleanup | Rows Removed | Preserved Records | Final Count | Status & Classification |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `appointments` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `asset_maintenances` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `assets` | 3 | 3 | 0 | **0** | Clean (Operational) |
| `attendance` | 3 | 3 | 0 | **0** | Clean (Operational) |
| `audit_logs` | 36 | 36 | 0 | **0** | Clean (Operational) |
| `branches` | 1 | 0 | 1 | **1** | **Preserved:** Main Branch operational root |
| `cash_shifts` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `chart_of_accounts` | 22 | 0 | 22 | **22** | **Preserved:** Standard double-entry COA (0.00) |
| `consultations` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `crm_communications` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `crm_complaints` | 3 | 3 | 0 | **0** | Clean (Operational) |
| `crm_feedbacks` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `departments` | 6 | 6 | 0 | **0** | Clean (Awaiting client master config) |
| `designations` | 5 | 5 | 0 | **0** | Clean (Awaiting client master config) |
| `doctor_rosters` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `doctors` | 1 | 1 | 0 | **0** | Clean (Operational) |
| `employees` | 3 | 3 | 0 | **0** | Clean (Operational) |
| `expenses` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `goods_receipt_notes` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `grn_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `invoice_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `invoices` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `journal_entries` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `journal_entry_lines` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `lab_order_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `lab_orders` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `lab_test_catalog` | 8 | 8 | 0 | **0** | Clean (Awaiting client tariff approval) |
| `leaves` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `login_attempts` | 19 | 19 | 0 | **0** | Clean (Operational) |
| `medicine_batches` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `medicines` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `password_reset_tokens` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `patient_merges` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `patients` | 5 | 5 | 0 | **0** | Clean (Operational) |
| `payments` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `payrolls` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `prescription_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `prescriptions` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `purchase_order_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `purchase_orders` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `queues` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `role_permissions` | 400 | 0 | 400 | **400** | **Preserved:** Authoritative RBAC matrix |
| `roles` | 15 | 0 | 15 | **15** | **Preserved:** Canonical 15 system roles |
| `service_requests` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `services` | 10 | 10 | 0 | **0** | Clean (Awaiting client tariff approval) |
| `stock_ledger` | 4 | 4 | 0 | **0** | Clean (Operational) |
| `store_issuances` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `store_issue_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `store_items` | 0 | 0 | 0 | **0** | Clean (Operational) |
| `suppliers` | 3 | 3 | 0 | **0** | Clean (Operational) |
| `system_settings` | 11 | 0 | 11 | **11** | **Preserved:** Sanitized clinic configuration |
| `user_sessions` | 8 | 8 | 0 | **0** | Clean (Operational) |
| `users` | 2 | 1 | 1 | **1** | **Preserved:** Functioning SuperAdmin (zaini) |
| **TOTALS** | **608** | **158** | **450** | **450** | **53 Tables, 54 Foreign Keys, 100% Clean** |

---

## 4. Preserved Essential Master Configurations (450 Rows)

1. **role_permissions (400 rows):** Authoritative permissions matrix for 15 roles across 16 functional modules.
2. **roles (15 rows):** Canonical role definitions (`SuperAdmin`, `Admin`, `Accountant`, `Pharmacist`, `LabTechnician`, `LabAdmin`, `Doctor`, `Receptionist`, `Nurse`, `InventoryManager`, `HRManager`, `Cashier`, `MedicalDirector`, `Auditor`, `LabVerifier`).
3. **chart_of_accounts (22 rows):** Standard clinic double-entry ledger accounts (10 system-linked, 12 standard balance sheet accounts; all balances at `0.00`).
4. **system_settings (11 rows):** Application parameters sanitized to `clinic_name = 'Dispensary Management System'`.
5. **branches (1 row):** Main Branch (Code: `MAIN`, ID: 2, phone and address blank).
6. **users (1 row):** Functioning primary administrator (`zaini`, SuperAdmin) preserved for administrative handover.

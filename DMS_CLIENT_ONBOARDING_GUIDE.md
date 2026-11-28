# DMS â€” CLIENT ONBOARDING & MASTER DATA CONFIGURATION GUIDE

**Document ID:** DMS-DOC-ONB-2026-011-RC11
**System Name:** Dispensary Management System
**System Short Name:** DMS
**Applicable Baseline:** `dms-v1.0.0-rc.12` (Preserved RC11: `26cba66f2aeec35c1b16c45bdc022ad66fa64057`, RC10: `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`, RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)
**Base Currency:** Pakistani Rupee (`PKR` / `Rs.`, `en-PK`, 2 decimals)
**Preserved Prior Releases:**
- `dms-v1.0.0-rc.9` (`8db7578c5f0083dc5476505a203be818ebda40f7`)
- `dms-v1.0.0-rc.8` (`9c8aff9724fe53406c6f3df832a39ba5324103f0`)
- `dms-v1.0.0-rc.7` (`454483de2457e6bd6ee0a24b1ec46329b1b08e36`)
- `dms-v1.0.0-rc.6` (`87af043ebe5f5842cf42678f3f921615963cee8b`)
- `dms-v1.0.0-rc.5` (`3f32c37341d1bc22e4c1ea097f485d5459e5aa68`)
- `dms-v1.0.0-rc.4` (`4353959f0266ebf2c47c238bc99018be4474b751`)
- `dms-v1.0.0-rc.3` (`f724f5f7199c31cf80f4735453524cb941e3b716`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
- `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
**Revision Date:** November 27, 2026
**Audience:** Hospital Directors, Project Leads, Lead System Administrators, and Department Heads

---

## 1. Introduction & Onboarding Philosophy

The **Dispensary Management System (DMS)** is delivered as a clean, client-neutral enterprise healthcare ERP at **`dms-v1.0.0-rc.10`** (`c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`), running on Next.js `16.4.6`, React `19`, Nodemailer SMTP password recovery, and Zod `4.6.7` with **0 `npm audit` vulnerabilities**, for controlled local demonstration and authorized client onboarding. The technical team handles all server, database, and SMTP configuration; the client only opens `/setup`, creates their genuine SuperAdmin account, and enters authorized business data. Production deployment remains subject to:
1. Final Functional Acceptance (Gate 1)
2. Clinical Configuration Approval (Gate 2)
3. Financial & Chart of Accounts Approval (Gate 3)
4. External Infrastructure & Security Readiness (Gate 4)
5. Production Deployment Authorization (Gate 5)

To ensure complete data integrity, patient confidentiality, and regulatory compliance, the operational database contains **zero mock operational records, zero demonstration transactions, and zero dummy catalog entries**.

This guide defines the authoritative **12-Stage Onboarding Roadmap** for transitioning a newly deployed DMS instance from a fresh, clean database slate into a fully configured, operational healthcare facility ERP.

### 1.1. Clear Distinction of Operating Environments

To safeguard patient privacy and audit integrity, DMS strictly delineates four operational environments:

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ DMS OPERATING ENVIRONMENTS DISTINCTION MATRIX                          â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Environment Scope        â”‚ Database Target         â”‚ Purpose & Rules   â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ 1. Local Development /   â”‚ `dispensary_erp`        â”‚ Technical         â”‚
â”‚    Vendor Evaluation     â”‚ (Retained eval admin)   â”‚ verification only â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ 2. Isolated Training &   â”‚ Dedicated temporary UAT â”‚ Staff practice &  â”‚
â”‚    Client UAT            â”‚ instance (isolated DB)  â”‚ synthetic testing â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ 3. Genuine Client        â”‚ Restored from clean PKR â”‚ Clean slate:      â”‚
â”‚    Initialization        â”‚ SQL artifact (458 rows) â”‚ zero users/data   â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ 4. Authorized Production â”‚ Client production host  â”‚ Genuine live      â”‚
â”‚    Operation             â”‚ (Restricted access)     â”‚ healthcare care   â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

> [!CRITICAL]
> **SYNTHETIC TEST DATA SEPARATION MANDATE**:
> - All synthetic patient registrations, fake prescriptions, simulated lab orders, dummy invoices, and mock payments must take place **EXCLUSIVELY within the isolated Training / UAT environment**.
> - **NEVER** introduce test patients, dummy consultations, or fake financial transactions into the genuine client database or production instance.
> - **NEVER** use real patient identifying information in pre-production test environments.
> - During genuine client onboarding, populate exclusively genuine client-provided organization data, staff records, certified clinical catalogs, authentic tariffs, and actual physical inventory.

---

## 2. Technical System Baseline

| System Parameter | Authoritative Value | Verification Reference |
| :--- | :--- | :--- |
| **Clean Database Artifact (RC12 Enterprise Financial)** | `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` | 134,882 bytes, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1` |
| **Preserved RC8 Baseline Artifact (59 Tables)** | `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` | 112,392 bytes, SHA-256 `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb` |
| **Total Database Tables** | 73 Schema Tables (59 RC9 + 14 RC10 Financial) | MySQL 8.0 / 8.4 LTS InnoDB |
| **Foreign Key Constraints** | 79 Relational Constraints | Enforced Referential Integrity |
| **Populated Baseline Rows** | 458 Rows (400 Perms, 15 Roles, 31 Accounts, 11 Settings, 1 Branch) | Zero active `tax_codes` until accountant configures rates |
| **Operational Table Rows** | Exactly 0 Rows | 68 Empty Tables (0 Users, 0 Logs, 0 Clinical/IPD/Financial Records, 0 Active Tax Codes) |
| **Authoritative Currency** | Pakistani Rupee (`PKR` / `Rs.`) | `en-PK`, 2 decimal places |
| **Canonical Roles** | Exactly 15 Roles | Enforced in `roles` and `src/proxy.js` / API authorization |

---

## 3. The 12-Stage Onboarding Roadmap

```mermaid
flowchart TD
    S1["Stage 1: Clean Restoration & Mutex-Locked /setup"] --> S2["Stage 2: Facility Profile & PKR Currency Verification"]
    S2 --> S3["Stage 3: Departments & Organizational Structure"]
    S3 --> S4["Stage 4: Job Designations Setup"]
    S4 --> S5["Stage 5: Core Administrative & Operations Staff Accounts"]
    S5 --> S6["Stage 6: Clinical Service Master Catalog & Consultation Tariffs"]
    S6 --> S7["Stage 7: Laboratory Diagnostic Test Catalog Setup"]
    S7 --> S8["Stage 8: Pharmaceutical Formulary & Medicine Master Catalog"]
    S8 --> S9["Stage 9: Facility Physical Infrastructure (Wards, Rooms, Beds, Theaters)"]
    S9 --> S10["Stage 10: General Ledger Opening Balances (Double-Entry Verification)"]
    S10 --> S11["Stage 11: Initial Physical Inventory Opening Stock (FEFO Batches)"]
    S11 --> S12["Stage 12: Controlled End-to-End Clinical & Billing Go-Live"]
```

### Stage 1: Clean Restoration & Mutex-Locked Root Provisioning
1. **Installation Path Selection (Never restore a clean artifact over genuine existing data):**
   - **Fresh RC8 Installation (Empty DB):** Restore `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (59 tables, 66 FKs, 449 baseline rows, 0 users; SHA-256 `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`). Do NOT use the historical 53-table artifact (`dms_clean_client_initialization_pkr_1795762141688.sql`) for a fresh RC8 installation.
   - **Legacy 53-Table Installation:** Take an encrypted pre-migration backup first, then apply `001_inpatient_hospital_operations.sql` followed by `002_inpatient_invoice_type.sql`.
   - **Already-Migrated 59-Table Installation:** Requires no migration; do not rerun already applied DDL.
2. Ensure `SETUP_SECRET` (or `INITIAL_SETUP_TOKEN`) and `SMTP_*` / `APP_URL` are configured in `.env.production` by the technical team.
3. Navigate to `https://dms.facility.com/setup` (`GET /api/setup` returns `{"success":true,"data":{"needsSetup":true,"hasSuperAdmin":false,"tokenRequired":true,"setupConfigured":true}}`).
4. Supply the `SETUP_SECRET` and register the designated Hospital Director / Executive SuperAdmin account.
5. `POST /api/setup` acquires MySQL named lock `GET_LOCK('dms_setup_lock_<db>', 10)`, creates the SuperAdmin atomically, and permanently locks `POST /api/setup` (`HTTP 403 Forbidden` on all future setup requests, while `GET /api/setup` reports `{ needsSetup: false, hasSuperAdmin: true }`). Password recovery (`/forgot-password`) dispatches single-use 1-hour reset links via configured SMTP (`src/lib/mailer.js`) and invalidates all active sessions upon reset.

### Stage 2: Facility Profile & Currency Verification
1. Log in as SuperAdmin and navigate to **Administration -> Settings** (`/administration`).
2. Verify **Facility Name**, **Tax ID**, **Address**, and **Contact Numbers**.
3. Confirm **Base Currency** is set to `PKR` and **Currency Symbol** is `Rs.`. All financial calculations, fee schedules, and invoices will display `Rs. 0.00`.

### Stages 3 to 12: Authorized Master Data & Infrastructure Onboarding
Configure genuine facility data sequentially (never insert mock/synthetic records into production):
- **Org & Staff (Stages 3â€“5):** Branches, Departments, Job Designations (`/administration`), and Staff Accounts assigned to the 15 canonical roles.
- **Clinical & Diagnostic Catalogs (Stages 6â€“8):** Doctor profiles & consultation fees (`/doctors`), Clinical Services (`/operations`), Laboratory Test Catalog & reference ranges (`/laboratory`), Pharmacy Medicine Formulary (`/pharmacy`), and Suppliers (`/procurement`).
- **Physical Inpatient Infrastructure (Stage 9):** Hospital Rooms/Wards, Beds & daily tariffs, and Operation Theaters (`/operations`).
- **Accounting & Opening Stock (Stages 10â€“12):** Opening General Ledger balances (`/finance`, balanced debits = credits), initial FEFO medicine batches (`/pharmacy`), and controlled end-to-end clinical/IPD/billing verification.

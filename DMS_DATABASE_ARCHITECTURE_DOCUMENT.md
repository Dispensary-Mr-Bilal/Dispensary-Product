# Dispensary Management System (DMS)
# Database Architecture Document

---

| Field | Value |
|---|---|
| **Document ID** | DMS-DB-ARCH-2026-012-RC12 |
| **Document Title** | Database Architecture Document |
| **Product** | Dispensary Management System (DMS) |
| **Version** | 1.0.0 Release Candidate 12 |
| **Developer** | Blank Slate Technology Pvt. Ltd. |
| **Document Status** | Authoritative — RC12 Release |
| **Prepared Date** | 2026-11-29 |

---

## Table of Contents

1. [Database Overview](#1-database-overview)
2. [Clean Initialization Artifact](#2-clean-initialization-artifact)
3. [Database Migration History](#3-database-migration-history)
4. [Installation Paths](#4-installation-paths)
5. [Historical Database Preservation](#5-historical-database-preservation)
6. [Backup Strategy](#6-backup-strategy)
7. [Recovery Procedures](#7-recovery-procedures)

---

## 1. Database Overview

### 1.1 Engine & Configuration

| Parameter | Value |
|---|---|
| **Database Engine** | MySQL 8.x |
| **Storage Engine** | InnoDB (all tables) |
| **Character Set** | `utf8mb4` |
| **Collation** | `utf8mb4_unicode_ci` (recommended) |
| **Tables** | 75 |
| **Foreign Keys** | 83 |
| **Recommended Production Version** | MySQL 8.4 LTS |

### 1.2 Data Type Conventions

| Data Category | Storage Type | Notes |
|---|---|---|
| **Monetary values** | `DECIMAL(15,2)` | PKR — Pakistani Rupees |
| **Timestamps** | `DATETIME` | UTC timezone throughout |
| **Text fields** | `VARCHAR` / `TEXT` | `utf8mb4` character set |
| **Boolean flags** | `TINYINT(1)` | `1` = true, `0` = false |
| **Primary keys** | `INT UNSIGNED AUTO_INCREMENT` | Sequential integer PKs |

> **Important:** All monetary values are stored as `DECIMAL(15,2)` in PKR. No floating-point types are used for financial data. Application layer display formatting (e.g., `Rs. 1,234.56`) is applied at render time.

> **Important:** All `DATETIME` fields store UTC values. Time zone conversion for display is handled at the application layer.

### 1.3 Foreign Key Conventions

- All **83 foreign keys** use `InnoDB` referential integrity enforcement.
- Cascading behavior is defined per-relationship:
  - **Soft deletes** are preferred over `ON DELETE CASCADE` for operational records (invoices, patients, etc.) to preserve audit trails.
  - `ON DELETE RESTRICT` is applied where referential integrity must be strictly enforced.

### 1.4 Chart of Accounts

The DMS ships with **31 Chart of Accounts (COA) entries** in the clean initialization, covering:

- Assets (Current Assets, Fixed Assets)
- Liabilities (Current Liabilities)
- Equity
- Revenue
- Cost of Goods Sold (COGS)
- Expenses (Operating Expenses, Administrative)
- Special accounts (Patient Advances, Clearing accounts)

The COA is seeded in the clean initialization artifact and is intended to be reviewed and customized by the client's accountant before go-live.

### 1.5 Role & Permission Architecture

| Component | Count | Notes |
|---|---|---|
| **Canonical Roles** | 15 | Seeded at initialization |
| **Permission Records** | 400 | 15 roles × 14 modules × up to 5 permission columns |

Permission columns per role-module combination:
- `can_view`
- `can_create`
- `can_edit`
- `can_delete`
- `can_approve`

### 1.6 Financial Reconciliation Areas

The DMS implements **11 financial reconciliation areas** that link operational subledgers to the General Ledger. These are verified during period-end processing.

| Area | Description | Status (RC12) |
|---|---|---|
| 1 | Pharmacy Inventory | Configured |
| 2 | Accounts Receivable (Patient) | Configured |
| 3 | Accounts Payable (Supplier) | Configured |
| 4 | General Consumables (Account 1050) | `NOT_CONFIGURED` — pending client decision |
| 5 | Patient Advances | Configured |
| 6 | Cash & Bank | Configured |
| 7 | Lab Revenue | Configured |
| 8 | IPD Billing | Configured |
| 9 | Payroll Expense | Configured |
| 10 | Asset Depreciation | Configured |
| 11 | Tax Payable | Configured |

> **Note on Area 4:** The General Consumables subledger is not implemented in RC12. Reconciliation Area 4 reports `NOT_CONFIGURED`. This is a known limitation pending accountant review. See the Technical Specification (DMS-TECH-SPEC-2026-012-RC12, Section 9.3) for details.

---

## 2. Clean Initialization Artifact

### 2.1 File Details

The authoritative clean installation artifact for RC12 is:

| Attribute | Value |
|---|---|
| **File Path** | `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` |
| **File Size** | 134,882 bytes |
| **SHA-256 Checksum** | `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1` |

### 2.2 Artifact Contents

| Component | Count |
|---|---|
| **Tables** | 75 |
| **Foreign Keys** | 83 |
| **Chart of Accounts entries** | 31 |
| **Canonical Roles** | 15 |
| **Permission Records** | 400 |
| **Total Configuration Rows** | 458 |

### 2.3 Zero-State Guarantee

The clean initialization artifact is explicitly verified to contain:

- ✅ **Zero user accounts** — no SuperAdmin, no staff users. The first user is created via the `/api/setup` endpoint.
- ✅ **Zero operational records** — no patients, appointments, consultations, prescriptions, invoices, or any other transactional data.
- ✅ **Zero active tax codes** — all tax codes are seeded in an inactive state; activation requires explicit configuration by the accountant.
- ✅ **70 empty tables** — all operational tables are present but contain no rows.
- ✅ **458 essential configuration rows** — COA entries, roles, permissions, and system settings required for the application to function correctly from first login.

### 2.4 Checksum Verification

Before restoring the artifact to any client environment, verify the SHA-256 checksum:

```bash
sha256sum backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql
```

Expected output:
```
e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1  backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql
```

> **Critical:** Do not proceed with installation if the checksum does not match. The artifact may be corrupted or tampered with.

### 2.5 Restoration Command

```bash
mysql -u root -p dms_production < backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql
```

Ensure the target database (`dms_production`) is created and empty before restoration.

---

## 3. Database Migration History

The DMS database schema evolved through a **base schema** plus **4 sequential migrations**. Each migration has a corresponding rollback script.

### 3.1 Migration Table

| Migration | Description | Key Tables / Changes | Key Capabilities Introduced |
|---|---|---|---|
| **Base** | Initial DMS schema (53 tables) | Core OPD, clinical, pharmacy, billing, HR, procurement, RBAC | Core ERP workflows & authentication |
| **001** | Inpatient Hospital Operations | `rooms`, `beds`, `bed_assignments`, `patient_admissions`, `operation_theaters`, `theater_bookings` | Full IPD workflow: room/bed management, admissions, transfers, operation theatre booking |
| **002** | Inpatient Invoice Types | Updates to `invoices` (`invoice_type` enum/column) | IPD-specific billing support; OPD, IPD, or laboratory classification |
| **003** | Enterprise Financial Architecture | `chart_of_accounts`, `journal_entries`, `journal_entry_lines`, `expenses`, `financial_periods`, `opening_balances`, `tax_codes`, `fund_transfers`, `bank_reconciliations`, `bank_reconciliation_items` | Double-entry accrual accounting, GL, period control, tax codes, fund transfers, bank reconciliation |
| **004** | Patient Advance Refunds & Reconciliation | `patient_advance_refunds`, `reconciliation_approvals` | Refund payment-method subledger & audited reconciliation N/A approvals |

### 3.2 Actual Migration Files (`src/lib/migrations/`)

| File | Purpose |
|---|---|
| `001_inpatient_hospital_operations.sql` | Applies Migration 001 (IPD & OT tables) |
| `001_inpatient_hospital_operations_rollback.sql` | Rollback script for Migration 001 |
| `002_inpatient_invoice_type.sql` | Applies Migration 002 (IPD invoice types) |
| `003_enterprise_financial_architecture.sql` | Applies Migration 003 (Enterprise accounting) |
| `003_enterprise_financial_architecture_rollback.sql` | Rollback script for Migration 003 |
| `004_patient_advance_refunds_and_reconciliation.sql` | Applies Migration 004 (Advance refunds & reconciliation approvals) |
| `004_patient_advance_refunds_and_reconciliation_rollback.sql` | Rollback script for Migration 004 |

> **Important:** Migrations must be applied in sequential order (`001` -> `002` -> `003` -> `004`). Never run historical migrations against a freshly initialized 75-table RC12 database.

### 3.3 Applying Migrations to an Existing Installation (After Verified Encrypted Backup)

```bash
mysql -u root -p dms_production < src/lib/migrations/001_inpatient_hospital_operations.sql
mysql -u root -p dms_production < src/lib/migrations/002_inpatient_invoice_type.sql
mysql -u root -p dms_production < src/lib/migrations/003_enterprise_financial_architecture.sql
mysql -u root -p dms_production < src/lib/migrations/004_patient_advance_refunds_and_reconciliation.sql
```

### 3.4 Rollback Policy

> **Warning:** Never execute destructive rollback scripts against genuine posted financial or clinical data. Always restore from an encrypted pre-migration backup into an isolated database if recovery is required.

---

## 4. Installation Paths

The correct installation path depends on the state of the target database. Five paths are defined:

### Path 1 — Fresh Installation (RC12) ✅ Recommended for New Clients

**Condition:** No existing database; clean server.

**Procedure:**
1. Create the target database: `CREATE DATABASE dms_production CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. Verify the SHA-256 checksum of the initialization artifact (Section 2.4).
3. Restore the initialization artifact: `mysql -u root -p dms_production < backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql`
4. Configure environment variables (`.env.production`).
5. Start the application and complete first-time setup via `/api/setup`.

**Result:** RC12 — 75 tables, fully configured, zero operational records.

---

### Path 2 — Upgrade from Legacy 53-Table Schema

**Condition:** Existing installation with the base schema only (~53 tables). No IPD or Finance modules.

**Procedure:**
1. Take a full encrypted backup of the existing database.
2. Apply all 4 migrations sequentially:
   ```bash
   mysql -u root -p dms_production < src/lib/migrations/migration_001_up.sql
   mysql -u root -p dms_production < src/lib/migrations/migration_002_up.sql
   mysql -u root -p dms_production < src/lib/migrations/migration_003_up.sql
   mysql -u root -p dms_production < src/lib/migrations/migration_004_up.sql
   ```
3. Seed any new required configuration data as documented per migration.
4. Verify table count: `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'dms_production';` — expected result: **75**.

**Result:** RC12 — 75 tables. Existing operational data preserved.

---

### Path 3 — Upgrade from RC8/RC9 (59-Table Schema)

**Condition:** Existing installation at RC8 or RC9 — includes IPD tables (migration 001) and IPD billing (migration 002) but lacks the Finance module.

**Procedure:**
1. Take a full encrypted backup of the existing database.
2. Apply migrations 001 and 002 if not already applied (verify by checking for `hospital_rooms` and updated `invoices` table).
3. Apply migrations 003 and 004:
   ```bash
   mysql -u root -p dms_production < src/lib/migrations/migration_003_up.sql
   mysql -u root -p dms_production < src/lib/migrations/migration_004_up.sql
   ```
4. Verify table count: expected **75**.

**Result:** RC12 — 75 tables. Existing operational data preserved.

---

### Path 4 — Upgrade from RC10/RC11 (73-Table Schema)

**Condition:** Existing installation at RC10 or RC11 — includes all modules up to migration 003 but lacks `patient_advance_refunds` (migration 004).

**Procedure:**
1. Take a full encrypted backup of the existing database.
2. Apply migration 004 only:
   ```bash
   mysql -u root -p dms_production < src/lib/migrations/migration_004_up.sql
   ```
3. Verify table count: expected **75**.

**Result:** RC12 — 75 tables. Existing operational data preserved.

---

### Path 5 — Existing RC12 Installation (75-Table Schema)

**Condition:** Database is already at RC12 (75 tables, all 4 migrations applied).

**Procedure:**
1. No schema migration required.
2. Verify table count: `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'dms_production';` — expected **75**.
3. Verify foreign key count: expected **83**.
4. Deploy updated application code and restart via PM2: `pm2 restart dms`.

**Result:** RC12 application code running against existing RC12 schema.

---

## 5. Historical Database Preservation

The following databases exist on the development environment and are preserved for historical and audit purposes. Their status and intended use are documented below.

| Database Name | Description | Status | Client Installation |
|---|---|---|---|
| `dispensary_erp` | Primary development and operational database used throughout the DMS development lifecycle | **Preserved** — Active development reference | ❌ Not for client |
| `dispensary_erp_clean_client` | RC9 evaluation database created for early client demonstrations | **Preserved as historical evidence** ⚠️ **CONTAINS PREVIOUSLY IDENTIFIED SYNTHETIC RECORDS** | ❌ NOT for client installation |
| `dispensary_erp_rc10_clean_client` | RC10 clean baseline — 73-table schema, zero operational records | **Preserved as historical evidence** | ❌ Historical reference only |
| `dispensary_erp_rc12_clean_client` | **RC12 authoritative clean baseline — 75 tables, zero operational records** | **Authoritative** — Reference for client installation | ✅ **This is the reference database** |

> **Critical Warning:** The `dispensary_erp_clean_client` (RC9) database **contains previously identified synthetic records** that were introduced during early evaluation testing. This database must never be used as a client installation baseline. It is preserved solely as historical evidence of the evaluation phase.

> The only database authorized for client installation is **`dispensary_erp_rc12_clean_client`**, exported as the SQL artifact documented in Section 2.

---

## 6. Backup Strategy

### 6.1 Encrypted Backup System

The DMS includes a production-grade backup utility at `scripts/backup_encrypted.js`. Backups are encrypted using **AES-256-GCM** via the Node.js `crypto` module.

### 6.2 Encryption Details

| Parameter | Value |
|---|---|
| **Algorithm** | AES-256-GCM |
| **Key** | 256-bit key stored in `DMS_BACKUP_KEY` environment variable |
| **IV** | Randomly generated per backup (128-bit) |
| **Authentication Tag** | 128-bit GCM authentication tag (tamper detection) |
| **Key Source** | `openssl rand -hex 32` — stored separately from backup files |

### 6.3 Backup Procedure

```bash
# Set environment
export DMS_BACKUP_KEY="<your-256-bit-hex-key>"

# Run backup script
node scripts/backup_encrypted.js

# Output: backups/dms_backup_<timestamp>.sql.enc
```

### 6.4 Backup Schedule (Recommended)

| Frequency | Type | Retention |
|---|---|---|
| Daily | Full encrypted backup | 30 days |
| Weekly | Full encrypted backup | 12 weeks |
| Monthly | Full encrypted backup | 12 months |
| Pre-migration | Full encrypted backup | Indefinite |

### 6.5 Off-Site Storage

Encrypted backup files should be transferred to an off-site location (e.g., a separate cloud storage bucket or remote server) separate from the production server. The encryption key (`DMS_BACKUP_KEY`) must be stored in a separate, secure location (e.g., a password manager or secrets vault) — **never stored alongside the backup files**.

---

## 7. Recovery Procedures

### 7.1 Recovery Principles

- **Never restore directly to the production database without first verifying the backup in an isolated test environment.**
- Always verify backup integrity before beginning any recovery operation.
- Document every recovery action with timestamps and outcomes.

### 7.2 Step-by-Step Recovery from Encrypted Backup

#### Step 1: Obtain the Backup File and Encryption Key

```bash
# Confirm backup file exists and note its path
ls -lh backups/dms_backup_<timestamp>.sql.enc

# Retrieve DMS_BACKUP_KEY from secure vault
export DMS_BACKUP_KEY="<retrieved-key>"
```

#### Step 2: Decrypt the Backup to a Staging Location

```bash
node scripts/backup_encrypted.js --decrypt \
  --input backups/dms_backup_<timestamp>.sql.enc \
  --output /tmp/dms_recovery_<timestamp>.sql
```

#### Step 3: Create an Isolated Test Database

```bash
mysql -u root -p -e "CREATE DATABASE dms_recovery_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

#### Step 4: Restore to Test Database

```bash
mysql -u root -p dms_recovery_test < /tmp/dms_recovery_<timestamp>.sql
```

#### Step 5: Verify the Restoration

```bash
# Check table count
mysql -u root -p dms_recovery_test -e \
  "SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema = 'dms_recovery_test';"
# Expected: 75

# Check row counts for key tables
mysql -u root -p dms_recovery_test -e \
  "SELECT 'patients' AS tbl, COUNT(*) AS rows FROM patients
   UNION ALL
   SELECT 'invoices', COUNT(*) FROM invoices
   UNION ALL
   SELECT 'journal_entries', COUNT(*) FROM journal_entries;"
```

Verify that the counts match the expected state at the time of the backup.

#### Step 6: Application-Level Verification (Optional but Recommended)

Deploy a copy of the DMS application pointed at `dms_recovery_test` and log in to verify:
- Dashboard loads correctly with expected KPI data.
- Key operational records (recent patients, invoices) are present.
- No application errors in PM2 logs.

#### Step 7: Promote to Production (Only After Successful Verification)

> **Warning:** This step is irreversible. The existing production database will be replaced.

```bash
# Stop the application
pm2 stop dms

# Rename existing production database (preserve, do not drop)
mysql -u root -p -e "RENAME TABLE dms_production.users TO dms_production_old.users;"
# (Alternative: use mysqldump to export production first, then drop and recreate)

# Create fresh production database
mysql -u root -p -e "CREATE DATABASE dms_production CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# Restore from verified recovery SQL
mysql -u root -p dms_production < /tmp/dms_recovery_<timestamp>.sql

# Restart the application
pm2 start dms

# Verify application health
pm2 logs dms --lines 50
```

#### Step 8: Post-Recovery Cleanup

```bash
# Remove decrypted SQL file from temporary location
rm -f /tmp/dms_recovery_<timestamp>.sql

# Drop test database
mysql -u root -p -e "DROP DATABASE dms_recovery_test;"
```

#### Step 9: Document the Recovery

Record in the incident log:
- Date and time of recovery
- Backup file used (filename and timestamp)
- Data loss window (time between backup and incident)
- Verification results
- Sign-off by responsible party

---

## Document Control

| Field | Value |
|---|---|
| **Document ID** | DMS-DB-ARCH-2026-012-RC12 |
| **Issuing Organization** | Blank Slate Technology Pvt. Ltd. |
| **Status** | Released — RC12 |
| **Next Review** | Upon schema migration or RC12 → v1.0.0 Final promotion |

---

*This document is confidential and proprietary to Blank Slate Technology Pvt. Ltd. and the client organization. Unauthorized distribution is prohibited.*

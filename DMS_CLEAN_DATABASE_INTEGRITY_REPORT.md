# DMS — Clean Database Integrity Report

**Document ID:** DMS-DB-INT-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727` (Post-tag docs: `6b9f627`)
**Revision Date:** November 29, 2026

---

## 1. Authoritative RC12 Clean Initialization Artifact

| Property | Verified Value |
|:---------|:---------------|
| **Artifact Path** | `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` |
| **File Size** | `134,882` bytes |
| **SHA-256** | `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1` |
| **Database Engine** | MySQL 8.x (InnoDB, `utf8mb4`) |
| **Tables** | `75` |
| **Foreign Keys** | `83` |
| **Chart of Accounts** | `31` (all at `Rs. 0.00`, including `3020 Retained Earnings`) |
| **Canonical Roles** | `15` |
| **Permission Records** | `400` |
| **System Settings** | `11` neutral settings |
| **Structural Branch** | `1` required structural branch |
| **Essential Configuration Rows** | `458` |
| **Empty Operational Tables** | `70` |
| **Users / Sessions / Reset Tokens** | `0` / `0` / `0` |
| **Patients / Appointments / Prescriptions** | `0` / `0` / `0` |
| **Clinical / Financial / Inventory Records** | `0` / `0` / `0` |
| **Active Tax Codes / Seeded Balances** | `0` / `0` |

---

## 2. Live Clean Database Verification (`dispensary_erp_rc12_clean_client`)

Direct inspection of `dispensary_erp_rc12_clean_client` and automated verification (`scripts/test_rc12_final_guards.js` G2 & G11 — `11/11 PASS`) confirm:
- Exactly **75 tables** and **83 foreign keys**.
- **0** users, **0** patients, **0** journals, **0** active tax codes, **31** COA rows all at `0.00`.
- Protected against all test writes via `PROTECTED_DBS` denylist in `scripts/isolated_test_env.js`.

---

## 3. Historical Database Preservation & Contamination Distinction

| Database | Tables | FKs | Users | Patients | Status & Contamination Classification |
|:---------|:------:|:---:|:-----:|:--------:|:--------------------------------------|
| `dispensary_erp` | 53 | 54 | 1 | 3 | Legacy development database — **PRESERVED**, excluded from client handover |
| `dispensary_erp_clean_client` | 59 | 66 | 0 | 4 | Historical RC9 evaluation DB — **CONTAINS PREVIOUSLY IDENTIFIED SYNTHETIC RECORDS** (4 patients). Intentionally preserved as historical evidence; **excluded from client handover** |
| `dispensary_erp_rc10_clean_client` | 73 | 79 | 0 | 0 | Historical RC10 clean baseline — **PRESERVED**, 0 operational records |
| `dispensary_erp_rc12_clean_client` | 75 | 83 | 0 | 0 | **AUTHORITATIVE RC12 CLEAN CLIENT BASELINE** — **ZERO** synthetic or operational records |

> [!IMPORTANT]
> **Documentation Correction:** Only `dispensary_erp_rc12_clean_client` (and historical `dispensary_erp_rc10_clean_client`) contain zero operational/synthetic records. The historical `dispensary_erp_clean_client` database contains previously identified synthetic records and is intentionally preserved untouched as historical evidence; it is NOT for client installation. All four protected databases recorded **0 new test contamination** (`PROTECTED_DB_DIFFS: { dev:0, clean9:0, clean10:0, clean12:0 }`).

---

## 4. Test Isolation Enforcement
All synthetic and regression tests execute exclusively against disposable `dms_iso_*` databases with restricted test credentials. `assertIsolatedDbName()` throws immediately if any protected database name is targeted.

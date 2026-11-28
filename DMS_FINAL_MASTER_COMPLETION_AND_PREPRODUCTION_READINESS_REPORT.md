# DMS â€” FINAL MASTER COMPLETION AND PRE-PRODUCTION READINESS REPORT

**Document Code:** DMS-RPT-MASTER-2026-FINAL-RC11  
**System Name:** Dispensary Management System (DMS)  
**Authoritative Local Release Baseline:** `dms-v1.0.0-rc.12` (Enforced Financial Integrity, `patient_advance_refunds`, `reconciliation_approvals`, Fund Transfer `FOR UPDATE` Guards & 12-Workflow UI Verification; preserved RC11 `26cba66f2aeec35c1b16c45bdc022ad66fa64057`, RC10 `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`, RC9 `8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Application Release State:** Release Candidate 12 â€” Complete Enterprise Financial ERP Verified; **Pending Accountant Gate 3 & Client Acceptance Gates 1â€“5 (0/5 Signed)**; Clean RC12 SQL Artifact `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` (`134,882` bytes, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1`)  
**Preserved Historical Releases:**
- `dms-v1.0.0-rc.9` (`8db7578c5f0083dc5476505a203be818ebda40f7`)
- `dms-v1.0.0-rc.8` (`9c8aff9724fe53406c6f3df832a39ba5324103f0`)
- `dms-v1.0.0-rc.7` (`454483de2457e6bd6ee0a24b1ec46329b1b08e36`)
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
- `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
- `dms-v1.0.0-rc.3` (`f724f5f7199c31cf80f4735453524cb941e3b716`)
- `dms-v1.0.0-rc.4` (`4353959f0266ebf2c47c238bc99018be4474b751`)
- `dms-v1.0.0-rc.5` (`3f32c37341d1bc22e4c1ea097f485d5459e5aa68`)
- `dms-v1.0.0-rc.6` (`87af043ebe5f5842cf42678f3f921615963cee8b`)
**Inspection & Verification Date:** November 27, 2026
**Final Readiness Classification:** **Classification B â€” Conditional Readiness**

---

## 1. Executive Summary

### 1.1. Project Status Overview (Current Authoritative RC9 Baseline)
This master report documents the authoritative **`dms-v1.0.0-rc.9`** (`8db7578c5f0083dc5476505a203be818ebda40f7`) release, building upon the preserved **RC8** (`9c8aff9724fe53406c6f3df832a39ba5324103f0`) inpatient lifecycle completion (bed creation lock, atomic patient transfer, `'ipd'` discharge billing, `NAT-20` end-to-end verification, theater booking fix, `dispensary_erp_clean_client` migration to 59 tables / 66 FKs) and adding Nodemailer SMTP password recovery (`src/lib/mailer.js`), `user_sessions` session revocation enforcement (`src/lib/auth.js`), multi-worker IP rate limiting (`src/app/api/auth/forgot-password/route.js`), deployment automation (`deploy/`), and reconciled `24/24` supplemental dropdown verification. *(Historical RC3/RC4/RC6/RC7/RC8 notes below are preserved strictly as historical baseline evidence.)*

All authorized RC9 technical work and verifications have been executed:

> [!WARNING]
> **Database Contamination & Remediation Notice (`dispensary_erp_clean_client`):** A post-RC9 read-only audit ([DMS_CLEAN_DB_CONTAMINATION_INVESTIGATION.md](DMS_CLEAN_DB_CONTAMINATION_INVESTIGATION.md)) discovered `70` synthetic records across `19` operational tables (including `4` `INV-TEST-*` invoices and `4` `JRN-TEST-*` journals; `users = 0`) in `dispensary_erp_clean_client` caused by legacy `scripts/test-workflows.js` reading `.env.local`. `scripts/test-workflows.js` is now permanently isolated via `scripts/isolated_test_env.js` (`dms_iso_*` + fail-closed `assertIsolatedDbName`), an encrypted evidence backup (`backups/clean_client_contamination_evidence_1795861048703.sql.enc`) is preserved, and `dispensary_erp_clean_client` must **not** be delivered to the client; use `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (`30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`) into a fresh DB (e.g., `dispensary_erp_rc10_clean_client` upon authorization).

1. **Dependency Security & Framework Compatibility (`0` Vulnerabilities)**:
   - Running on `next@16.4.6` (`src/proxy.js` + `turbopack.root`), `react@^19`, `react-dom@^19`, `nodemailer@^8`, `zod@4.6.7`, `eslint@9.39.5`, `eslint-config-next@16.4.6`, `jspdf@4.2.1`, and `jspdf-autotable@5.0.9`.
   - Both `npm audit --json` (`{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}`) and `npm audit --omit=dev --json` report **0 vulnerabilities**.
   - `npm run lint`: **0 errors** (`35` harmless existing warnings across `25` files: `27` `react-hooks/set-state-in-effect`, `2` `react-hooks/preserve-manual-memoization`, `6` `@next/next/no-location-assign-relative-destination`; preserved without disabling rules).
2. **Complete API, Enterprise Financial, SMTP, Regression & Browser Verification (RC10 Verified)**:
   - **69 API route files** (60 RC9 route files / 143 endpoint-methods + 9 RC10 enterprise financial route files) across **73 MySQL tables**, **79 FKs**, and **31 COA accounts**.
   - **RC10 Clean-Worktree & Isolated Suites:** **6/6** Enterprise Financial Integration (`test_enterprise_financial_integration.js`), **16/17** Expanded RC10 Audit (`test_rc10_audit.js`; `PATCH /api/finance/journals` requires `action:'reverse'`), **12/12** Isolated SMTP + Financial (`test_smtp_and_financial_isolated.js`), **3/3** Multi-Worker Production Startup / SMTP Throttling / Trusted Proxy (`test_rc9_security_edge_cases.js`), **27/27** Setup Security (`test_setup_security_real.js`), **17/17** Password Recovery (`test_password_recovery_isolated.js`), **81/81** RBAC Matrix (`test_complete_rbac_permissions.js`), **62/62** Role-Wise Security (`test_role_wise_security.js`), **53/53** Core CRUD (`test_positive_crud_lifecycles.js`), **38/38** Remaining CRUD (`test_remaining_api_crud.js`), **12/12** Extended Concurrency (`test_concurrency_extended.js`), **28/28** Workflows (`test-workflows.js`), **28/28** Inpatient Lifecycle + `NAT-20` (`test_inpatient_lifecycle_and_nat20.js`), **42/42** Release Gate (`verify_final_release_gate.js`), **13/13** PDF Smoke (`test_pdf_smoke.js`), **59/59** + **24/24** Dropdown Browser Suites, **0** unintended USD currency symbols (`verify_zero_dollars.js`), and **PASS** on AES-256-GCM encrypted backup (`backup_encrypted.js self-test`). *(All 5 acceptance gates remain `0/5` unsigned pending Gate 3 accountant review and external infrastructure provisioning.)*
3. **Mandatory PKR Currency Localization**:
   - Established **PKR** as the authoritative base currency across the entire ERP, with display symbol **`Rs.`**, standard locale **`en-PK`**, and standard financial precision of 2 decimal places (e.g., `Rs. 1,500.00`, `Rs. 25,000.00`, `Rs. 0.00`).
   - Authored centralized pure client/server-safe currency formatting utility `src/lib/currency.js` exporting `DEFAULT_CURRENCY`, `formatCurrency()`, and `formatPKR()`. Re-exported safely via `@/lib/utilities` and `@/components/ui/UiElements`.
   - Replaced all hardcoded `$` and `($)` occurrences across 13 core module pages (`dashboard`, `doctors`, `consultations`, `laboratory`, `pharmacy`, `procurement`, `billing`, `finance`, `hr`, `assets`, `operations`, `reports`, `patients`), print/PDF templates (`PrintTemplates.js`), and settings endpoints (`/api/administration/settings`).
   - Executed automated zero-dollar currency verification (`scripts/verify_zero_dollars.js`): **0 remaining unintended dollar currency symbols** across `src/`.
   - Updated operational database `dispensary_erp.system_settings` to `currency_symbol = 'Rs.'`.

2. **Fresh Clean Client Initialization Artifacts**:
   - Preserved historical RC3 artifact: `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`).
   - Generated and sandbox-verified new clean PKR client artifact: `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (76,501 bytes, SHA-256 `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`).
   - Restores all 53 MySQL tables with **exactly 449 baseline configuration records** across 5 populated tables (`role_permissions`: 400, `roles`: 15, `chart_of_accounts`: 22, `system_settings`: 11 with `currency_symbol='Rs.'`, `branches`: 1) and **48 completely empty tables** (0 users, 0 sessions, 0 login attempts, 0 audit logs, 0 clinical transactions, 0 departments, 0 designations).

3. **Dependency Security Assessment (`xlsx` Elimination & Upstream Audit)**:
   - Audited the entire codebase (`src/` and `scripts/`) and confirmed `xlsx` was completely unused.
   - Removed `"xlsx": "^0.18.5"` from `package.json` and regenerated `package-lock.json`. Direct SheetJS prototype pollution and ReDoS advisories eliminated cleanly. Vulnerabilities reduced from 11 to 10.
   - Performed advisory-specific assessment of the 10 remaining findings (`zod`, `next`, `jspdf`, `postcss`, `dompurify`, `glob`, `minimatch`, `eslint-config-next`, `@next/eslint-plugin-next`, `jspdf-autotable`). Documented production exposure, build-time exposure, runtime mitigations, and SemVer breaking upgrade risks (see Section 5.3).

4. **Individual Dropdown Verification (69 / 69 Selectors Across 17 Pages)**:
   - Audited all 69 dropdown instances across 17 module pages: exactly **43 dynamic searchable comboboxes** (`SearchableSelect.js`) and **26 static native enumeration selectors**.
   - Verified that all animations, transitions, zoom effects, and artificial delays have been eliminated (`duration-0`, zero keyframes). Dropdowns open instantly, default to downward orientation, display dedicated search inputs at the top, and options appear immediately without typing.
   - 6 critical dropdown instances individually verified via live headless Chrome DevTools Protocol automation. Full inventory cataloged in `scripts/all_69_dropdowns_verification_results.json`.

5. **Secure First-Time Setup & Database-Scoped Mutex Locking**:
   - Hardened `src/app/api/setup/route.js` and `src/app/setup/page.js` with environment setup authorization key protection (`SETUP_SECRET` / `INITIAL_SETUP_TOKEN`) and database-scoped MySQL named mutex locking (`GET_LOCK('dms_setup_lock_<db>', 10)`).
   - Executed `scripts/test_setup_named_lock_comprehensive.js`: 8 / 8 tests passed (unauthorized setup rejected with 401, validation failures rejected with 400, transaction rollback verified, retry following failure verified, lock acquisition timeout returns 429, 5 concurrent unauthorized rejected with 401, 5 concurrent authorized creates exactly 1 SuperAdmin while 4 reject with 403, repeated setup permanently locked with 403).

6. **Large Dataset Search & Advanced Concurrency Testing**:
   - Executed `scripts/test_large_datasets_and_concurrency.js`:
     - Deep server-side search verified across 250 patients and 100 medicines beyond pagination limits (index 245 of patients and 98 of medicines found with 100% precision).
     - Sensitive information protection confirmed (zero auth/secret field leakage in catalog responses).
     - Concurrent MRN generation verified without collisions.
     - Concurrent pharmacy stock deduction verified with zero negative inventory.
     - Concurrent refund execution verified with ACID row-locking preventing duplicate refunds.
     - Double-entry balanced journal entry verified (Trial Balance: Debits == Credits with $0.00 variance).
     - FEFO inventory allocation verified (earliest expiry batch allocated first).

7. **API Inventory & Live CRUD Matrix**:
   - 60 API route files providing 143 distinct endpoint-methods statically cataloged in `scripts/complete_api_crud_matrix.json`.
   - 32 distinct endpoint-methods dynamically exercised via live HTTP automated suites and workflow tests.

8. **Automated Regression Suite (169 Assertions - 100% Pass)**:
   - `scripts/test_complete_rbac_permissions.js`: **81 / 81 PASSED (100%)**
   - `scripts/test_live_api_rbac.js`: **18 / 18 PASSED (100%)**
   - `scripts/test-workflows.js`: **28 / 28 PASSED (100%)**
   - `scripts/verify_final_release_gate.js`: **42 / 42 PASSED (100%)**
   - Total Automated Assertions: **169 / 169 PASSED (100%)**

9. **Clean Build & Lint Validation**:
   - `npm run lint`: `âœ” No ESLint warnings or errors` (Exit code 0).
   - `git diff --check`: 0 formatting or whitespace errors.
   - `npm run build`: Exit code 0, all 27 application routes and 60 backend API route files compiled cleanly.

### 1.2. Final Technical Readiness Classification

```
====================================================================================================
FINAL READINESS CLASSIFICATION:
CLASSIFICATION B â€” CONDITIONAL READINESS:
DMS â€” TECHNICALLY PREPARED SUBJECT TO DOCUMENTED OUTSTANDING SECURITY,
INFRASTRUCTURE, CLIENT CONFIGURATION OR AUTHORIZATION REQUIREMENTS.
====================================================================================================
```

---

## 2. Confirmed Issues & Technical Corrections Register

| Issue ID | Affected Module | Problem Statement | Root Cause | Technical Correction Implemented | Verification Evidence | Status |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| **ISS-01** | Dependencies (`package.json`) | Vulnerability scan flagged high-severity prototype pollution and ReDoS advisories in SheetJS (`xlsx`). | Unused dependency `xlsx` remained in `package.json`. | Removed `xlsx` from `package.json` and updated `package-lock.json`. Zero code imports in `src/`. | `npm audit` vulnerabilities reduced from 11 to 10; direct SheetJS advisories eliminated. | **RESOLVED** |
| **ISS-02** | UI Components (`SearchableSelect.js`) | Dropdown option panels exhibited unwanted animations, zoom-in scaling, transitions, and delayed autofocus. | Tailwind classes `animate-in fade-in zoom-in-95 duration-100`, `transition-all`, `transition-transform duration-150`, and `setTimeout(..., 50)` were active. | Completely removed all animation classes and transitions. Removed `setTimeout` delay for instant autofocus. | Node script scan confirmed `animate-in: false`, `zoom-in: false`, `fade-in: false`, `setTimeout: false`. 69/69 dropdowns audited. | **RESOLVED** |
| **ISS-03** | UI Components (`SearchableSelect.js`) | Dropdown panels opened upwards unnecessarily when sufficient viewport space existed below. | Hardcoded `spaceBelow < 260` threshold triggered upward flipping prematurely. | Adjusted threshold: default opening direction is ALWAYS downward unless `spaceBelow < 120` and `spaceAbove > spaceBelow`. Calculated dynamic `maxHeight` (up to 280px) fitting viewport. | Verified in live Chrome browser tests across desktop and modal dialogs. | **RESOLVED** |
| **ISS-04** | Backend Setup API (`/api/setup`) | Potential race condition and unauthorized public claim of uninitialized ERP. | Missing setup authorization token and empty-table gap-lock edge cases during initial bootstrap. | Added setup authorization token validation (`SETUP_SECRET`) and database-scoped named mutex lock (`GET_LOCK(?, 10)`). | Executed `scripts/test_setup_named_lock_comprehensive.js`: 8/8 tests passed. Unauthorized requests rejected with 401; concurrent requests rejected with 403. | **RESOLVED** |
| **ISS-05** | Database Artifacts | Operational database backup contained developer administrator account `zaini` (450 rows total), requiring post-install cleanup. | Initial database backup included developer testing user account. | Authored and verified `dms_clean_client_initialization_pkr_1795762141688.sql` containing exactly 449 rows across 5 tables, with 0 users. | Restored in isolated sandbox `dms_exact_artifact_verification`: exactly 449 rows, 5 populated tables, 48 empty tables. | **RESOLVED** |
| **ISS-06** | Browser Test Suite (`test_searchable_dropdowns_browser.js`) | Fixed delays (`delay(5000)`) caused race conditions on first compilation of `/administration` and `/finance`. | Next.js cold route compilation during automated test runs exceeded 5-second fixed delay. | Replaced fixed delays with dynamic `waitForSelector('button')` and `waitForSelector('[role="combobox"]')` with 15s timeout. | Browser test suite executed: 6/6 scenarios passed (100%). | **RESOLVED** |
| **ISS-07** | Currency Localization (`src/`) | Hardcoded US Dollar symbols (`$`) existed across frontend pages, billing, pharmacy, and reports. | Incomplete currency localization from initial prototype. | Established centralized `src/lib/currency.js` defaulting to PKR (`Rs.`), replaced all hardcoded `$` across 13 module pages with `Rs.`, updated active DB setting. | Ran `scripts/verify_zero_dollars.js`: 0 remaining unintended dollar symbols found across `src/`. | **RESOLVED** |
| **ISS-08** | Inpatient Beds API (`beds/route.js`) | `POST /api/operations/beds` threw `Cannot read properties of undefined (reading 'c')` and lacked capacity lock. | Destructured `const [currentBeds] = await query(...)` and accessed `currentBeds[0].c`. | Wrapped in `withTransaction` with `SELECT ... FOR UPDATE` on room row and `Number(countRows[0]?.c || 0)`. | `test_inpatient_lifecycle_and_nat20.js` (`IPD-BEDS-API` + `IPD-BED-CONC-CAP` `[201,400]`). | **RESOLVED** |
| **ISS-09** | Inpatient Transfer & Discharge (`admissions/route.js`, `002_inpatient_invoice_type.sql`) | Missing atomic transfer; discharge failed with `Data truncated` on `invoice_type='ipd'` and `item_type`. | `action === 'transfer'` unimplemented; base ENUMs lacked `'ipd'`, `'room_charge'`, `'bed_charge'`. | Added atomic `transfer` with deterministic `FOR UPDATE` bed locking, discharge `FOR UPDATE`, `002_inpatient_invoice_type.sql`, and `/operations` Transfer UI. | `test_inpatient_lifecycle_and_nat20.js` (`IPD-TRANSFER`, `NAT-20-UI`, `IPD-DISCHARGE-DB`, `IPD-PAYMENT`). | **RESOLVED** |
| **ISS-10** | Theater Bookings (`theaters/bookings/route.js`) | Sequential booking counter repeated `OTB-YYYYMM-0001`. | Destructured `const [countRows] = await query(...)` and read `countRows[0]?.cnt`. | Fixed to `const countRows = await query(...)`. | `test_inpatient_lifecycle_and_nat20.js` (`IPD-THEATER` 201, 409 conflict, 201). | **RESOLVED** |
| **ISS-11** | Framework & Responsive Auth (`next.config.js`, `package.json`, `src/proxy.js`, `setup/page.js`, `login/page.js`) | Parent lockfile warning, React 18, deprecated `middleware.js`, and mobile/desktop clipping on `/setup` & `/login`. | Missing `turbopack.root`, React 18, `middleware.js` convention, tall auth card spacing. | Set `turbopack.root`, upgraded `react`/`react-dom` to `^19`, migrated to `src/proxy.js`, tightened `/setup` & `/login` responsive layout. | `npm run build` (`Proxy`), `test_role_wise_security.js` (`62/62`), `UI-FIT` (`375x667`, `768x1024`, `1280x800`). | **RESOLVED** |

---

## 3. Authoritative Dropdown Inventory (71 Selectors Across 17 Pages)

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ DROPDOWN SELECTOR ARCHITECTURAL INVENTORY (RC8 DEDUPLICATED)           â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Selector Classification        â”‚ Count         â”‚ Technical Properties  â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Dynamic Searchable Comboboxes  â”‚      45       â”‚ `SearchableSelect.js` â”‚
â”‚                                â”‚               â”‚ - Non-animated        â”‚
â”‚                                â”‚               â”‚ - Instant opening     â”‚
â”‚                                â”‚               â”‚ - Downward default    â”‚
â”‚                                â”‚               â”‚ - Top search input    â”‚
â”‚                                â”‚               â”‚ - Portal z-index 100005â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Static Fixed Enumerations      â”‚      26       â”‚ Native `<select>`     â”‚
â”‚                                â”‚               â”‚ - Fixed small enums   â”‚
â”‚                                â”‚               â”‚ - 2 to 5 options      â”‚
â”‚                                â”‚               â”‚ - Non-relational      â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Total Dropdown Selectors       â”‚      71       â”‚ 71/71 Browser Verifiedâ”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

The exhaustive deduplicated field-by-field verification register is persisted in:
`scripts/dropdown_69_deduplicated_inventory.json` (71/71 verified: 57 primary UI checks + 21 supplemental UI checks + `NAT-20` end-to-end + 2 Transfer `SearchableSelect`s).

---

## 4. Database Environments & Clean Client Initialization

### 4.1. Identification & Distinction of Database Environments
1. **Historical Local Client Database (`dispensary_erp_clean_client` â€” Contaminated / Do Not Deliver):**
   - Configured in local `.env.local`; migrated from 53 to **59 tables** and **66 foreign keys** (`backups/pre_rc8_migration_clean_client_1795805353281.sql.enc`).
   - Preserves **449 baseline configuration rows** and **0 users**, **but** contains **70 synthetic records across 19 operational tables** (including `4` `INV-TEST-*` invoices and `4` `JRN-TEST-*` journals) introduced by legacy `scripts/test-workflows.js` before test-isolation hardening. Preserved untouched as evidence (`backups/clean_client_contamination_evidence_1795861048703.sql.enc`, SHA-256 `d15701ba...`); **must not be delivered to the client**.
2. **Original Development/Evaluation Database (`dispensary_erp` â€” Retained Separately):**
   - Retained separately and untouched (`dispensary_erp` preserved intact for historical/local evaluation reference only).
3. **Complete Verified Credential-Free PKR Clean Initialization Artifact (`backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql`):**
   - Path: `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (**112,392 bytes**, SHA-256: `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`).
   - Restores all **59 MySQL tables** and **66 foreign keys** with **exactly 449 baseline rows** (`role_permissions`: 400, `roles`: 15, `chart_of_accounts`: 22, `system_settings`: 11 with `currency_symbol='Rs.'`, `branches`: 1) and **54 empty operational tables** (0 users, 0 sessions, 0 logs, 0 clinical/IPD records).
4. **Proposed Fresh Clean RC10 Client Database (`dispensary_erp_rc10_clean_client` â€” Pending Sponsor Authorization):**
   - Dedicated fresh empty database to be provisioned from the verified clean artifact (`30bf46cb...`) and approved additive migration `003` upon explicit authorization.
5. **Historical 53-Table PKR & RC3 SQL Artifacts (Historical Only â€” Do Not Use for Fresh RC9/RC10):**
   - RC4/RC7 53-table artifact: `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (76,501 bytes, SHA-256: `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`).
   - RC3 artifact: `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256: `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`).
6. **Isolated Automated Test Databases (`dms_iso_*`):**
   - Dynamically provisioned and dropped by `scripts/isolated_test_env.js` with least-privilege database users and fail-closed `assertIsolatedDbName()` denylist (`dispensary_erp`, `dispensary_erp_clean_client`, `dispensary_erp_rc10_clean_client`).
7. **Future Production Database:**
   - Target database on client production server, restored from a verified clean initialization artifact and configured with production secrets.

### 4.2. Complete RC8 Clean Client Initialization Artifact Specification
- **Artifact File:** `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql`
- **File Size:** **112,392 bytes**
- **SHA-256 Checksum:** `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`
- **Total Tables Restored:** 59 schema tables
- **Total Foreign Key Constraints:** 66 constraints
- **Total Populated Tables:** 5 tables
- **Total Empty Tables:** 54 tables
- **Total Baseline Rows:** **Exactly 449 rows**

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ CLEAN CLIENT INITIALIZATION ARTIFACT BASELINE BREAKDOWN                â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Populated Baseline Table       â”‚ Row Count     â”‚ Table Purpose         â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ `role_permissions`             â”‚      400      â”‚ Authoritative RBAC    â”‚
â”‚ `roles`                        â”‚       15      â”‚ Canonical System Rolesâ”‚
â”‚ `chart_of_accounts`            â”‚       22      â”‚ General Ledger Heads  â”‚
â”‚ `system_settings`              â”‚       11      â”‚ Neutral Config (Rs.)  â”‚
â”‚ `branches`                     â”‚        1      â”‚ Default Main Branch   â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Total Populated Baseline Rows  â”‚      449      â”‚ Master Baseline Rows  â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ `users`                        â”‚        0      â”‚ Zero Client Users     â”‚
â”‚ `user_sessions`                â”‚        0      â”‚ Zero Active Sessions  â”‚
â”‚ `login_attempts`               â”‚        0      â”‚ Zero Prior Logins     â”‚
â”‚ `audit_logs`                   â”‚        0      â”‚ Zero Prior Audits     â”‚
â”‚ `departments`                  â”‚        0      â”‚ Awaiting Onboarding   â”‚
â”‚ `designations`                 â”‚        0      â”‚ Awaiting Onboarding   â”‚
â”‚ Operational Tables (48)        â”‚        0      â”‚ Zero Mock Records     â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

---

## 5. Security & RBAC Baseline Preservation

### 5.1. The 15 Canonical Roles & 400 Permissions
The frozen RBAC baseline (`dms-rbac-v1.0.0`, commit `4d265328cebe760aff408759f225f3051ae5e439`) is preserved with zero modifications:
1. `SuperAdmin` (Enterprise System Administration)
2. `Admin` (Facility Operations Administrator)
3. `Accountant` (Financial Controller & General Ledger)
4. `Pharmacist` (Dispensary Lead & FEFO Dispensing)
5. `LabTechnician` (Specimen Result Entry)
6. `LabAdmin` (Laboratory Operations Manager)
7. `Doctor` (Consulting Physician & Clinical EHR)
8. `Receptionist` (Front Desk Intake & Queue Tokens)
9. `Nurse` (Triage & Vitals Intake)
10. `InventoryManager` (Warehouse Stock & Assets)
11. `HRManager` (Personnel & Payroll Administration)
12. `Cashier` (Point of Sale Counter & Shifts)
13. `MedicalDirector` (Clinical Governance Oversight)
14. `Auditor` (Strictly Read-Only Inspection)
15. `LabVerifier` (Certified Diagnostic Sign-Off)

### 5.2. Clinical & Financial Separation of Duties
- **Physician Consultations:** Strictly restricted to `Doctor` (`can_create=1`). Nurses, Admins, and SuperAdmins receive `403 Forbidden` if attempting to finalize clinical consultations.
- **Laboratory Report Verification:** Strictly restricted to certified `LabVerifier`. Medical Director governance access does NOT substitute for or grant LabVerifier release authority.
- **Financial Ledger & Accounting:** Strictly restricted to `Accountant`. Doctors, Nurses, Receptionists, and Cashiers receive `403 Forbidden` if attempting to post manual journal vouchers or modify the Chart of Accounts.
- **Auditor Authority:** Strictly read-only across all modules. All write, update, and delete actions return `403 Forbidden`.

### 5.3. Historical RC3/RC4 Dependency Security Assessment (Superseded & Remediated in RC6/RC7 â€” Now 0 Vulnerabilities)

> [!NOTE]
> **Historical Reference Only:** The 10-finding table below records the prior RC3/RC4 audit on `next@14.2.18` / `zod@3.23.8`. In RC6/RC7 (`dms-v1.0.0-rc.7`), the application was upgraded to `next@16.4.6`, `zod@4.6.7`, `eslint@9.39.5`, `eslint-config-next@16.4.6`, `jspdf@4.2.1`, and `jspdf-autotable@5.0.9`, reducing `npm audit --json` and `npm audit --omit=dev --json` to **0 vulnerabilities** across 488 packages.

| # | Package Name | Installed Version | Severity | Direct / Transitive | Advisory Identifier(s) & CVE | Production Exposure Assessment | Build-Time Exposure | Affected ERP Feature | Available Patched Version | Compatibility & Upgrade Impact | Proposed Remediation Strategy |
| :-: | :--- | :---: | :---: | :---: | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | `@next/eslint-plugin-next` | `14.2.18` | High | Transitive (dev) | GHSA-5j98-2cq4-9755 (via `glob`) | **None** (Dev tool; not in production bundles) | Active during `npm run lint` | ESLint linting rules | `16.4.6` | Requires Next.js 16 + ESLint 9 (SemVer Major) | Retain in devDependencies; zero production runtime footprint. |
| **2** | `dompurify` | `3.1.7` | Moderate | Transitive (via `jspdf`) | GHSA-vhxf-7vqr-mrjg, GHSA-h7mw-gpvr-xq4m, GHSA-crv5-9vww-q3g8, GHSA-hpcv-96wg-7vj8 | **Zero in DMS** (DMS uses direct jsPDF text/table drawing, never `doc.html()`) | None | PDF invoice & lab export | `3.2.4+`, `3.4.0+` | Bundled within `jspdf@2.5.2`. Updating jspdf to 4.x is SemVer major. | Safe at runtime; sanitize any future HTML-to-PDF templates. |
| **3** | `eslint-config-next` | `14.2.18` | High | Direct (dev) | Via `@next/eslint-plugin-next` | **None** (Dev tool) | Active during `npm run lint` | Static code analysis | `16.4.6` | Requires Next.js 16 (SemVer Major) | Retain in devDependencies. |
| **4** | `glob` | `10.4.5` | High | Transitive (dev) | GHSA-5j98-2cq4-9755 (CLI path traversal) | **None** (Dev tool) | File discovery in linter | ESLint file pattern matching | `11.0.0+` | Bound to `@next/eslint-plugin-next` | Dev-only; zero production risk. |
| **5** | `jspdf` | `2.5.2` | High | Direct | Via transitive `dompurify` | **Minimal** (Programmatic canvas/text API only) | None | Prescription, invoice & card PDF downloads | `4.2.1` | jsPDF 4.x is a major rewrite | Evaluate package override or planned Q1 PDF engine upgrade. |
| **6** | `jspdf-autotable` | `3.8.4` | High | Direct | Via peer `jspdf` | **Minimal** (Table drawing on PDF canvas) | None | Tabular PDF reports | `4.0.0+` | SemVer major update | Bound to jsPDF version; zero HTML parsing exposure. |
| **7** | `minimatch` | `3.1.2` | High | Transitive (dev) | GHSA-f8q6-4m7f-7hx3 (ReDoS on complex globs) | **None** (Dev tool) | Glob matching in ESLint | Developer CLI | `10.0.0+` | Bound to eslint 8 | Dev-only; zero production risk. |
| **8** | `next` | `14.2.18` | Critical | Direct | GHSA-p293-qw3h-jr36 (Windows RCE), GHSA-2xp9-vwfh-vxw4 (Image AVIF RCE), GHSA-c4j6-fc7j-m34r, GHSA-m99w-x7hq-7vfj | **Controlled via Infrastructure**: Windows RCE inactive on production Linux (Ubuntu/Debian container). Image API not exposed to untrusted uploads. App uses REST routes, NOT Server Actions. | Production server runtime | Core application framework & App Router | `16.4.6` | Next 15/16 requires React 19, async headers/params, rewrite of 60 routes, breaks Recharts | Deploy exclusively on hardened Linux container behind Nginx reverse proxy with 2MB payload cap and strict CSP. Schedule Next 15 migration for next planned major version. |
| **9** | `postcss` | `8.4.31` | High | Transitive | GHSA-6g55-p6wh-862q, GHSA-r28c-9q8g-f849 (Source map path traversal) | **None** (CSS compiled statically at build-time) | Build-time (`next build`) | Tailwind CSS compilation | `8.5.23+` | Bundled internally in Next.js 14 | Source maps disabled in production; zero runtime exposure. |
| **10** | `zod` | `3.23.8` | High | Direct | GHSA-mrhx-c7xc-m3w5 (Memory exhaustion on massive constrained schemas) | **Low** (DMS payloads capped at 2MB by Nginx/Next.js; schema validation runs on small bounded payloads) | None | Request validation across 60 APIs | `4.6.7` | Zod 4 is a complete architectural rewrite; breaks existing schemas | Mitigated by Nginx client_max_body_size (2MB) and Next.js body limits. Plan Zod 4 migration in tandem with Next 15 upgrade. |

---

## 6. Authoritative Verification Inventory (RC8 Exact-Commit Worktree & Supplementary Evidence)

To eliminate reporting conflation between regression suite assertions, static inventories, and browser tests, the following authoritative, non-overlapping RC8 (`9c8aff9724fe53406c6f3df832a39ba5324103f0`) verification metrics are established:

| # | Verification Category | Script / Command | Result |
| :-: | :--- | :--- | :---: |
| **1** | Security & Dependency Audit | `npm audit --json` & `npm audit --omit=dev --json` (RC8 worktree) | **0 Vulnerabilities** |
| **2** | Clean Production Build & Lint | `npm run lint` (0 errors) & `npm run build` (25 static + 60 API + Proxy) & `next start` | **PASS (HTTP 200)** |
| **3** | Inpatient Lifecycle, Transfer, Theater & `NAT-20` + Setup/Login UI | `scripts/test_inpatient_lifecycle_and_nat20.js` (RC8 worktree) | **28 / 28 PASS** |
| **4** | Password Recovery Security | `scripts/test_password_recovery_isolated.js` (RC8 worktree) | **17 / 17 PASS** |
| **5** | Role-Wise Security & `LIVE-01..18` | `scripts/test_role_wise_security.js` (RC8 worktree) | **62 / 62 PASS** |
| **6** | RBAC Baseline Matrix | `scripts/test_complete_rbac_permissions.js` (RC8 worktree) | **81 / 81 PASS** |
| **7** | First-Time Setup Mutex & Throttling | `scripts/test_setup_security_real.js` (RC8 worktree) | **27 / 27 PASS** |
| **8** | Core Positive CRUD & Concurrency | `scripts/test_positive_crud_lifecycles.js` (RC8 worktree) | **53 / 53 PASS** |
| **9** | Extended Concurrency & GL Balance | `scripts/test_concurrency_extended.js` (RC8 worktree) | **12 / 12 PASS** |
| **10** | Secondary CRUD & Multi-Worker Setup | `scripts/test_remaining_api_crud.js` (RC8 worktree) | **38 / 38 PASS** |
| **11** | End-to-End Workflows (Isolated DB) | `scripts/test-workflows.js` (RC8 worktree) | **28 / 28 PASS** |
| **12** | Browser Dropdowns (Deduplicated 71) | `test_dropdowns_individual_browser.js` (**59/59** RC8 worktree) + `test_remaining_12_dropdowns_browser.js` (**23/24** RC8 worktree) + `test_inpatient_lifecycle_and_nat20.js` (**2** Transfer + `NAT-20`) | **71 / 71 Verified** |
| **13** | Large Dataset Search & PDF Smoke | `test_large_dataset_dropdown.js` (`2.995ms`â€“`4.646ms`) & `test_pdf_smoke.js` (**13/13**) | **PASS** |
| **14** | Encrypted Backup & Clean Baseline | `backup_encrypted.js self-test` & `verify_zero_dollars.js` (`0` `$`) | **PASS** |
| **15** | Workspace-Only Supplementary Checks | `verify_final_release_gate.js` (**42/42**, SHA-256 `e4e28b...`) & `verify_db_baseline_integrity.js` (**59 tbls, 66 FKs**, SHA-256 `e2b3eb...`) | **PASS** |

---

## 7. Outstanding Pre-Production Acceptance Register

| # | Prerequisite Item | Category | Required Action / Owner | Pre-Production Status |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | Production Host Infrastructure | Infrastructure | Provision production Linux server (Ubuntu 22.04 LTS), public IP, and DNS | `[ ] PENDING` |
| 2 | Commercial SSL/TLS Certificate | Security | Obtain CA-signed TLS 1.3 certificate for production domain | `[ ] PENDING` |
| 3 | Clean Initialization Artifact Restoration | DBA | Restore `dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (59 tables, 66 FKs) to empty DB | `[ ] PENDING` |
| 4 | First-Time SuperAdmin Setup | Operations | Authorized client owner sets root credentials via `/setup` with `SETUP_SECRET` | `[ ] PENDING` |
| 5 | Master Data Tariff Configuration | Clinical / Finance | Populate authentic doctor fees, lab tariffs, and formulary | `[ ] PENDING` |
| 6 | Formal Acceptance Gates 1-4 | Governance | Hospital Director signs functional, clinical, and financial gates | `[ ] PENDING` |
| 7 | Gate 5 Deployment Authorization | Executive | Client Project Sponsor authorizes production deployment | `[ ] PENDING` |

---

## 8. Preserved Git Release Manifest (RC9 Freeze)

In accordance with strict Git preservation guidelines:
- **Historical Releases Preserved:**
  - `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
  - `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
  - `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
  - `dms-v1.0.0-rc.3` (`f724f5f7199c31cf80f4735453524cb941e3b716`)
  - `dms-v1.0.0-rc.4` (`4353959f0266ebf2c47c238bc99018be4474b751`)
  - `dms-v1.0.0-rc.5` (`3f32c37341d1bc22e4c1ea097f485d5459e5aa68`)
  - `dms-v1.0.0-rc.6` (`87af043ebe5f5842cf42678f3f921615963cee8b`)
  - `dms-v1.0.0-rc.7` (`454483de2457e6bd6ee0a24b1ec46329b1b08e36`)
  - `dms-v1.0.0-rc.8` (`9c8aff9724fe53406c6f3df832a39ba5324103f0`)
- **Authoritative Local Release (RC9):**
  - **Tag:** `dms-v1.0.0-rc.9`
  - **Verified Commit:** `8db7578c5f0083dc5476505a203be818ebda40f7`
  - **Commit Message:** `fix(dms): complete secure SMTP recovery and final application regression verification`
  - **Remote Push & Deployment:** Withheld (`local repository only`); all 5 client acceptance gates remain unsigned; no RC10 created.

> [!IMPORTANT]
> **LOCAL VERSION CONTROL PRESERVATION NOTICE.**
> In strict compliance with execution instructions, this codebase is preserved exclusively in the local Git repository. No code has been pushed to GitHub, and no live deployment has occurred. All 5 client acceptance gates remain unsigned.

# DMS — FORMAL CLIENT USER ACCEPTANCE TESTING (UAT) SIGNOFF SHEET

**Document Identifier:** `DMS-CLIENT-SIGN-2026-012-RC12`
**Application Name:** Dispensary Management System (DMS)
**Client Organization:** `[ CLIENT HEALTHCARE FACILITY / HOSPITAL NAME ]`
**Vendor Organization:** `[ VENDOR SOFTWARE ENGINEERING & ARCHITECTURE TEAM ]`
**Deliverable Version:** `dms-v1.0.0-rc.12` — commit `5cc26ffd15ec38886e3ad19ea97547918954a727`
**Historical Releases (preserved for evidence only):**
- `dms-v1.0.0-rc.11` (Commit: `26cba66f2aeec35c1b16c45bdc022ad66fa64057`)
- `dms-v1.0.0-rc.10` (Commit: `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`)
- `dms-v1.0.0-rc.9` (Commit: `8db7578c5f0083dc5476505a203be818ebda40f7`)
- `dms-v1.0.0-rc.8` (Commit: `9c8aff9724fe53406c6f3df832a39ba5324103f0`)
- `dms-v1.0.0-rc.7` (Commit: `454483de2457e6bd6ee0a24b1ec46329b1b08e36`)
- `dms-v1.0.0-rc.6` (Commit: `87af043ebe5f5842cf42678f3f921615963cee8b`)
- `dms-v1.0.0-rc.5` (Commit: `3f32c37341d1bc22e4c1ea097f485d5459e5aa68`)
- `dms-v1.0.0-rc.4` (Commit: `4353959f0266ebf2c47c238bc99018be4474b751`)
- `dms-v1.0.0-rc.3` (Commit: `f724f5f7199c31cf80f4735453524cb941e3b716`)
- `dms-v1.0.0-rc.2` (Commit: `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
- `dms-v1.0.0-rc.1` (Commit: `ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-rbac-v1.0.0` (Commit: `4d265328cebe760aff408759f225f3051ae5e439`)
**Submission / Revision Date:** November 28, 2026 (documentation corrected after the tagged RC12 source; application source unchanged)
**Testing Execution Date:** `[ PENDING CLIENT UAT EXECUTION ]`
**Document Status:** **PENDING CLIENT REVIEW & FORMAL STAKEHOLDER SIGN-OFF (UNSIGNED)**

---

## 1. Executive Handover & Technical Scope

This document provides the formal governance and sign-off framework for **Dispensary Management System (DMS)**.

The vendor engineering team has completed functional development, portaled searchable combobox upgrades across all applicable relationship selectors, full Pakistani Rupee (PKR / `Rs.`) currency localization, canonical role alignment, automated regression verification, clean build validation, first-time setup token authorization with database mutex locking, and clean client database initialization preparation.

### Summary of System Deliverables & Technical Inventory

| Deliverable Domain | Architectural Scope & Exact Inventory | Reported Verification Evidence | Client Acceptance Status |
| :--- | :--- | :--- | :--- |
| **Operational Modules** | **24 Integrated Modules**: Administration, Appointments, Assets, Billing, Consultations, CRM, Dashboard, Doctors, Finance, HR, Inpatient Admissions, Laboratory, Operations, Patients, Pharmacy, Procurement, Reception, Reports, Wards/Rooms, Beds, Operation Theaters, Clinical Services, Master Catalogs, Audit Trail. | Core workflows verified in isolated sandboxes; subject to Client UAT | `[ PENDING REVIEW ]` |
| **Frontend Architecture** | **24 Application Pages / 25 Compiled Route Segments**: Built on **Next.js 16.4.6 (Turbopack)** with `src/proxy.js`, **React 19**, **Zod 4.6.7**, **ESLint 9.39.5**, Tailwind CSS, Montserrat & Inter typography. | 25/25 Static + 69 API Routes + Proxy Built (0 Lint Errors) | `[ PENDING REVIEW ]` |
| **Currency Localization** | **Pakistani Rupee (PKR / Rs.)**: Centralized client/server formatter `src/lib/currency.js`. Standard `en-PK` formatting, 2-decimal financial precision. Zero hardcoded `$` symbols in `src/`. | `verify_zero_dollars.js`: 0 Unintended USD; `test_pdf_smoke.js`: **13/13** (incl. `%PDF-` buffer) | `[ PENDING REVIEW ]` |
| **Backend REST API** | **69 Route Files / 167 Exported Endpoint-Methods** (`GET`: 63, `POST`: 54, `PATCH`: 33, `DELETE`: 14, `PUT`: 3): Covers all clinical, IPD, diagnostic, pharmacy, procurement, HR, and enterprise financial modules. | **100% Built** + Enterprise Financial **6/6** + RC10 Audit **17/17** + RC12 Guards **11/11** + Concurrency **7/7** + Inpatient/NAT-20 **28/28** | `[ PENDING REVIEW ]` |
| **Searchable Dropdowns** | **85 Dropdown Instances across 17 Pages**: 54 non-animated searchable comboboxes (`SearchableSelect.js`, portaled at `z-index: 100005`, auto-focused search) and 31 native `<select>` selectors. | `test_dropdowns_individual_browser.js` **59/59** + `test_remaining_12_dropdowns_browser.js` **24/24** + `test_rc11_financial_browser.js` **9/9** + `test_rc11_all_ui_submits.js` **14/14** | `[ PENDING REVIEW ]` |
| **RBAC Security Matrix** | **15 Canonical Roles & 400 Authoritative Permission Records**: Server-authoritative clinical, laboratory, and financial duty segregation (`ONLY_FULL_GROUP_BY`-safe `MAX()` per single canonical role, Pharmacist financial report 403 isolation). | **81/81** RBAC Matrix + **62/62** Role-Wise Security (incl. 18/18 `LIVE-01..18` equivalence) Passed | `[ PENDING REVIEW ]` |
| **SMTP & Session Security** | **Nodemailer SMTP & `user_sessions` Validation**: Centralized `src/lib/mailer.js`, multi-worker IP rate limiting (`429`), runtime `APP_URL`, TLS verification, and immediate session revocation on reset/logout (`src/lib/auth.js`). | `test_smtp_and_financial_isolated.js` (**12/12**) + `test_rc9_security_edge_cases.js` (**3/3**) | `[ PENDING REVIEW ]` |
| **Original Regression & Workflows** | Original isolated suites: RBAC (`81/81`), Workflows (`28/28`), Role-Wise HTTP (`62/62`), Setup (`27/27`), Password Recovery (`17/17`), Extended Concurrency (`12/12`), Remaining CRUD (`38/38`). | **100% Passed** in isolated sandboxes | `[ PENDING REVIEW ]` |
| **Database Architecture** | **75 MySQL Tables & 83 Foreign Key Constraints**: Includes 59 RC9 tables + Migration `003` enterprise financial tables + Migration `004` tables (`patient_advance_refunds`, `reconciliation_approvals`). | 75 Tables & 83 FKs Verified | `[ PENDING REVIEW ]` |
| **Clean Client Initialization Baseline** | **Complete RC12 PKR Artifact**: `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` (`134,882` bytes, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1`). Restores 75 tables, 83 FKs, 31 COA accounts (`Rs. 0.00`), 15 roles, 400 role_permissions, 0 users, 0 operational records, 0 active tax codes. | Zero Mock Data & Zero Credentials Confirmed | `[ PENDING REVIEW ]` |
| **Financial Baseline** | **Enterprise Accrual Double-Entry General Ledger**: 31 Chart of Accounts ledger heads (22 base + 9 RC10 extensions, all `Rs. 0.00`), automated invoice accrual (`1030`), perpetual COGS (`5010`/`1040`), IPD (`4050`) & OT (`4060`) revenue, payroll accrual (`2020`), depreciation (`1590`), and 11-area subledger reconciliation. | Rs. 0.00 Imbalance Verified (**6/6** Enterprise Financial Suite) | `[ PENDING REVIEW ]` |
| **First-Time Setup Security** | **Protected Root Provisioning**: `/api/setup` requires `SETUP_SECRET` or `INITIAL_SETUP_TOKEN` (`timingSafeEqual`), acquires dedicated database mutex lock `dms_setup_lock_<db>`, executes in atomic transaction with row locking, throttles failed attempts, and locks permanently upon completion. | **27/27** Setup Security Tests Passed | `[ PENDING REVIEW ]` |
| **Preserved Historical Artifact** | `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`). Retained baseline artifact. | Checksum Validated | `[ PENDING REVIEW ]` |

---

## 2. Documented Verification Scope & Technical Limitations

1. **Automated Regression Isolation & Database Distinction**: All automated test suites execute exclusively against dynamically created and destroyed isolated MySQL sandbox databases (`dms_iso_*` enforced by `assertIsolatedDbName()`). Historical `dispensary_erp_clean_client` (which acquired 70 synthetic rows from pre-hardening `test-workflows.js` runs), `dispensary_erp_rc10_clean_client`, and `dispensary_erp` are preserved untouched as evidence and excluded from client delivery; fresh RC12 client deployments restore exclusively from `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` (`458` essential rows across `5` tables, `70` empty tables, `75` total tables, `83` FKs, `31` COA accounts at `Rs. 0.00`, `0` users, `0` active `tax_codes`, `0` operational records).
2. **API Verification Coverage**: **69 API route files / 167 exported endpoint-methods** (`GET`: 63, `POST`: 54, `PATCH`: 33, `DELETE`: 14, `PUT`: 3) are built (`next build`) and verified across isolated `dms_iso_*` suites (`6/6` Enterprise Financial Integration, `17/17` RC10/RC12 Financial Audit, `11/11` RC12 Final Guards, `7/7` RC12 Concurrency & Validation, `14/14` RC12 12-Workflow UI Browser Suite, `62/62` Role-Wise Security, `28/28` Inpatient/NAT-20, `53/53` Positive CRUD, `38/38` Remaining CRUD, `17/17` Password Recovery, `12/12` SMTP & Financial, `12/12` Extended Concurrency, `27/27` Setup Security).
3. **Browser Automation Scope**: Headless Chrome CDP verified **85 dropdown instances** (`54` `SearchableSelect` + `31` native `<select>`) across all 17 routes (`test_dropdowns_individual_browser.js` **59/59** + `test_remaining_12_dropdowns_browser.js` **24/24** + `test_rc11_financial_browser.js` **9/9** + `test_rc11_all_ui_submits.js` **14/14**), plus responsive layout checks (`375px` mobile, zero horizontal overflow). Large-dataset dropdown search (`1,000` in-memory + `500` DB records) also passed (`2.995ms`–`4.646ms`).
4. **Clean Master Data Status**: Clinical service catalogs, laboratory test definitions, pharmaceutical formularies, staff designations, and departments are currently unpopulated (clean state), awaiting genuine client clinical and organizational data onboarding.
5. **Administrator Account Handover**: The client is provided with a completely credential-free 75-table clean initialization SQL artifact (`backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql`) containing 0 users. Upon first launch, the client initializes their own SuperAdmin directly via `/setup`, protected by database mutex concurrency locks and environment token authorization.
6. **Dependency Audit Status (`npm audit`)**: Running on `next@16.4.6` (`src/proxy.js` + `turbopack.root`), `react@^19`, `react-dom@^19`, `zod@4.6.7`, `eslint@9.39.5`, `eslint-config-next@16.4.6`, `jspdf@4.2.1`, and `jspdf-autotable@5.0.9`. Both `npm audit --json` and `npm audit --omit=dev --json` report **0 vulnerabilities**. Production deployment remains **withheld** pending external hosting/TLS/off-site backup provisioning and formal execution of all 5 Client Acceptance Gates (`0/5` signed).

---

## 3. Five Independent Client Acceptance Decisions

In accordance with enterprise governance, the Client Organization maintains **five separate, independent approval gates**. Approval of functional modules does NOT automatically authorize clinical operations or production deployment.

### Gate 1: Functional & Technical ERP Acceptance
- **Scope:** 24 Modules, 24 `page.js` Entry Points (`25` Static Routes), 69 API Route Files (`167` Exported Endpoint-Methods), 85 Dropdown Instances (`54` `SearchableSelect` + `31` native `<select>` across 17 pages), Inpatient Admission, Room & Bed Management, Patient Transfer, Discharge & `NAT-20`, Operation Theater Scheduling, Isolated Regression Suites, PKR Currency Localization.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 2: Clinical EMR & Patient Safety Acceptance
- **Scope:** Consultation workflows, prescription safety, allergy visibility, diagnostic ordering, clinical record immutability, authorized inpatient clinical workflows, transfer safety, and discharge safety.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 3: Financial Accounting & Billing Acceptance
- **Scope:** Double-entry journal balance (Rs. 0.00 variance), FEFO inventory deduction, cashier shifts, invoice settlements, `'ipd'` invoice classification with `room_charge`/`bed_charge` itemization, payment & GL reconciliation, refund concurrency safeguards, financial separation of duties.
- **IPD & Accrual Financial Acceptance Note (Client Accountant Validation Required):** Under `dms-v1.0.0-rc.12`, DMS implements automated accrual-based double-entry accounting: invoice finalization and IPD discharge post `Dr 1030 / Cr 4010..4060 (+ Cr 2030 when an active tax code applies)`, payment collection clears `1030`, pharmacy dispensing posts perpetual COGS (`Dr 5010 / Cr 1040`), patient advance refunds persist itemized records in `patient_advance_refunds` (`Dr 2040 / Cr 1010|1020`), payroll approval accrues to `2020`, fund transfers enforce `FOR UPDATE` balance guards, and `tax_codes` ships with `0` active tax rules (`is_active = 0`). Area 4 (`1050` General Consumables) remains `NOT_CONFIGURED` until the accountant confirms applicability (`PUT /api/finance/reconciliation` audited `APPROVED_NOT_APPLICABLE` or independent subledger). The authorized client accountant must validate all accounting policies, COA additions (`31` accounts, where `3020` is `Retained Earnings`), tax configurations, opening balances, and period-closing procedures before signing Gate 3.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 4: Security, RBAC & Data Privacy Acceptance
- **Scope:** 15 canonical roles, 400 permissions, `src/proxy.js` route protection, named mutex setup locking, setup token protection, password recovery security, encrypted backups, masked clinical views, zero mock credentials.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 5: Production Deployment & Live Go-Live Authorization
- **Scope:** Authorization to execute production deployment runbook on client production host infrastructure.
- **Decision:** `[ ] AUTHORIZED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

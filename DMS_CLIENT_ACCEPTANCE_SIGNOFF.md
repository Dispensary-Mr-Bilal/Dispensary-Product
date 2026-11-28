# DMS — FORMAL CLIENT USER ACCEPTANCE TESTING (UAT) SIGNOFF SHEET

**Document Identifier:** `DMS-CLIENT-SIGN-2026-011-RC11`
**Application Name:** Dispensary Management System (DMS)
**Client Organization:** `[ CLIENT HEALTHCARE FACILITY / HOSPITAL NAME ]`
**Vendor Organization:** `[ VENDOR SOFTWARE ENGINEERING & ARCHITECTURE TEAM ]`
**Deliverable Version:** `dms-v1.0.0-rc.11` (Preserved RC10: `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`, RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)
**Preserved Prior Releases:**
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
**Submission Date:** November 27, 2026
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
| **Frontend Architecture** | **25 Application Pages / 27 Compiled Route Segments**: Built on **Next.js 16.4.6 (Turbopack)** with `src/proxy.js`, **React 19**, **Zod 4.6.7**, **ESLint 9.39.5**, Tailwind CSS, Montserrat & Inter typography. | 25/25 Static + 60 API Routes + Proxy Built (0 Lint Errors) | `[ PENDING REVIEW ]` |
| **Currency Localization** | **Pakistani Rupee (PKR / Rs.)**: Centralized client/server formatter `src/lib/currency.js`. Standard `en-PK` formatting, 2-decimal financial precision. Zero hardcoded `$` symbols in `src/`. | `verify_zero_dollars.js`: 0 Unintended USD; `test_pdf_smoke.js`: **13/13** (incl. `%PDF-` buffer) | `[ PENDING REVIEW ]` |
| **Backend REST API** | **69 Route Files / 160+ Endpoint-Methods**: Includes all 60 RC9 routes plus 9 RC10 financial routes (`suppliers/payments`, `billing/advances`, `billing/credit-notes`, `pharmacy/adjustments`, `finance/periods`, `finance/transfers`, `finance/taxes`, `finance/statements`, `finance/reconciliation`). | **100% Built** + Enterprise Financial **6/6** + Inpatient/NAT-20 **28/28** | `[ PENDING REVIEW ]` |
| **Searchable Dropdowns** | **81 Dropdown Instances across 17 Pages**: 52 non-animated searchable comboboxes (`SearchableSelect.js`, portaled at `z-index: 100005`, auto-focused search) and 29 native `<select>` selectors (71 baseline + 10 RC11 financial UI controls). | `test_dropdowns_individual_browser.js` + `test_remaining_12_dropdowns_browser.js` + `test_inpatient_lifecycle_and_nat20.js` + `test_rc11_financial_browser.js` | `[ PENDING REVIEW ]` |
| **RBAC Security Matrix** | **15 Canonical Roles & 400 Authoritative Permission Records**: Server-authoritative clinical, laboratory, and financial duty segregation (`ONLY_FULL_GROUP_BY`-safe `MAX()` per single canonical role, Pharmacist financial report 403 isolation). | **81/81** RBAC Matrix + **62/62** Role-Wise Security (incl. 18/18 `LIVE-01..18` equivalence) Passed | `[ PENDING REVIEW ]` |
| **SMTP & Session Security** | **Nodemailer SMTP & `user_sessions` Validation**: Centralized `src/lib/mailer.js`, multi-worker IP rate limiting (`429`), runtime `APP_URL`, TLS verification, and immediate session revocation on reset/logout (`src/lib/auth.js`). | `test_smtp_and_financial_isolated.js` (**12/12**) + `test_rc9_security_edge_cases.js` (**3/3**) | `[ PENDING REVIEW ]` |
| **Original Regression & Workflows** | Original isolated suites: RBAC (`81/81`), Workflows (`28/28`), Role-Wise HTTP (`62/62`), Setup (`27/27`), Password Recovery (`17/17`), Extended Concurrency (`12/12`), Remaining CRUD (`38/38`). | **100% Passed** in isolated sandboxes | `[ PENDING REVIEW ]` |
| **Database Architecture** | **73 MySQL Tables & 79 Foreign Key Constraints**: Includes 59 RC9 tables + Migration `003` enterprise financial tables (`financial_periods`, `tax_codes`, `supplier_payments`, `patient_advances`, `inventory_adjustments`, `credit_notes`, `asset_depreciation_runs`, `fund_transfers`, `bank_reconciliations`, `opening_balances`, etc.). | 73 Tables & 79 FKs Verified | `[ PENDING REVIEW ]` |
| **Clean Client Initialization Baseline** | **Complete RC10 PKR Artifact**: `backups/dms_clean_client_initialization_pkr_rc10_1795864692757.sql` (`130,498` bytes, SHA-256 `d6869cf2d0fd8b1c0d038933ed571761cc59540a55ba61b2aec45bf87fa1e3eb`). Restores 73 tables, 79 FKs, 31 COA accounts (`Rs. 0.00`), 15 roles, 400 role_permissions, 0 users, 0 operational records, 0 active tax codes. | Zero Mock Data & Zero Credentials Confirmed | `[ PENDING REVIEW ]` |
| **Financial Baseline** | **Enterprise Accrual Double-Entry General Ledger**: 31 Chart of Accounts ledger heads (22 base + 9 RC10 extensions, all `Rs. 0.00`), automated invoice accrual (`1030`), perpetual COGS (`5010`/`1040`), IPD (`4050`) & OT (`4060`) revenue, payroll accrual (`2020`), depreciation (`1590`), and 11-area subledger reconciliation. | Rs. 0.00 Imbalance Verified (**6/6** Enterprise Financial Suite) | `[ PENDING REVIEW ]` |
| **First-Time Setup Security** | **Protected Root Provisioning**: `/api/setup` requires `SETUP_SECRET` or `INITIAL_SETUP_TOKEN` (`timingSafeEqual`), acquires dedicated database mutex lock `dms_setup_lock_<db>`, executes in atomic transaction with row locking, throttles failed attempts, and locks permanently upon completion. | **27/27** Setup Security Tests Passed | `[ PENDING REVIEW ]` |
| **Preserved Historical Artifact** | `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`). Retained baseline artifact. | Checksum Validated | `[ PENDING REVIEW ]` |

---

## 2. Documented Verification Scope & Technical Limitations

1. **Automated Regression Isolation & Database Distinction**: All automated test suites execute exclusively against dynamically created and destroyed isolated MySQL sandbox databases (`dms_iso_*` enforced by `assertIsolatedDbName()`). Historical `dispensary_erp_clean_client` (which acquired 70 synthetic rows from pre-hardening `test-workflows.js` runs) and `dispensary_erp` are preserved untouched as evidence and excluded from client delivery; fresh RC10 client deployments restore exclusively from `backups/dms_clean_client_initialization_pkr_rc10_1795864692757.sql` (`458` essential rows across `5` tables, `68` empty tables, `73` total tables, `79` FKs, `31` COA accounts at `Rs. 0.00`, `0` users, `0` active `tax_codes`, `0` operational records).
2. **API Verification Coverage**: **69 API route files** (60 RC9 routes / 143 endpoint-methods + 9 RC10 enterprise financial route files) are built and verified across isolated suites (`6/6` Enterprise Financial Integration, `17` expanded RC10 audit checks, `53/53` core CRUD, `38/38` remaining CRUD, `17/17` password recovery, `12/12` extended concurrency).
3. **Browser Automation Scope**: Headless Chrome CDP verified **71/71** deduplicated dropdown controls across all 17 routes (`test_dropdowns_individual_browser.js` **59/59** + `test_remaining_12_dropdowns_browser.js` **24/24** incl. `NAT-20` + `test_inpatient_lifecycle_and_nat20.js` **28/28**), plus zero-scrollbar responsive layout of `/login` and `/setup` across mobile, tablet, and desktop. Large-dataset dropdown search (`1,000` in-memory + `500` DB records) also passed (`4.646ms`).
4. **Clean Master Data Status**: Clinical service catalogs, laboratory test definitions, pharmaceutical formularies, staff designations, and departments are currently unpopulated (clean state), awaiting genuine client clinical and organizational data onboarding.
5. **Administrator Account Handover**: The client is provided with a completely credential-free 73-table clean initialization SQL artifact (`backups/dms_clean_client_initialization_pkr_rc10_1795864692757.sql`) containing 0 users. Upon first launch, the client initializes their own SuperAdmin directly via `/setup`, protected by database mutex concurrency locks and environment token authorization.
6. **Dependency Audit Status (`npm audit`)**: Running on `next@16.4.6` (`src/proxy.js` + `turbopack.root`), `react@^19`, `react-dom@^19`, `zod@4.6.7`, `eslint@9.39.5`, `eslint-config-next@16.4.6`, `jspdf@4.2.1`, and `jspdf-autotable@5.0.9`. Both `npm audit --json` and `npm audit --omit=dev --json` report **0 vulnerabilities**. Production deployment remains **withheld** pending external hosting/TLS/off-site backup provisioning and formal execution of all 5 Client Acceptance Gates (`0/5` signed).

---

## 3. Five Independent Client Acceptance Decisions

In accordance with enterprise governance, the Client Organization maintains **five separate, independent approval gates**. Approval of functional modules does NOT automatically authorize clinical operations or production deployment.

### Gate 1: Functional & Technical ERP Acceptance
- **Scope:** 24 Modules, 27 Routes, 143 Unique Endpoint-Methods (60 Route Files), 71 Deduplicated Dropdowns (45 `SearchableSelect` + 26 native `<select>`), Inpatient Admission, Room & Bed Management, Patient Transfer, Discharge & `NAT-20`, Operation Theater Scheduling, Isolated Regression Suites, PKR Currency Localization.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 2: Clinical EMR & Patient Safety Acceptance
- **Scope:** Consultation workflows, prescription safety, allergy visibility, diagnostic ordering, clinical record immutability, authorized inpatient clinical workflows, transfer safety, and discharge safety.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 3: Financial Accounting & Billing Acceptance
- **Scope:** Double-entry journal balance (Rs. 0.00 variance), FEFO inventory deduction, cashier shifts, invoice settlements, `'ipd'` invoice classification with `room_charge`/`bed_charge` itemization, payment & GL reconciliation, refund concurrency safeguards, financial separation of duties.
- **IPD & Accrual Financial Acceptance Note (Client Accountant Validation Required):** Under `dms-v1.0.0-rc.10`, DMS implements automated accrual-based double-entry accounting: invoice finalization and IPD discharge post `Dr 1030 / Cr 4010..4060 (+ Cr 2030)`, payment collection clears `1030`, pharmacy dispensing posts perpetual COGS (`Dr 5010 / Cr 1040`), payroll approval accrues to `2020`, and `tax_codes` ships with `0` active tax rules (`is_active = 0`). The authorized client accountant must validate all 12 accounting policies, COA additions (31 accounts), and tax configurations before signing Gate 3.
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

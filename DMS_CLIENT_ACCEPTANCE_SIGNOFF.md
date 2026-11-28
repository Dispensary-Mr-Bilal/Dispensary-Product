# DMS — FORMAL CLIENT USER ACCEPTANCE TESTING (UAT) SIGNOFF SHEET

**Document Identifier:** `DMS-CLIENT-SIGN-2026-008-RC8`
**Application Name:** Dispensary Management System (DMS)
**Client Organization:** `[ CLIENT HEALTHCARE FACILITY / HOSPITAL NAME ]`
**Vendor Organization:** `[ VENDOR SOFTWARE ENGINEERING & ARCHITECTURE TEAM ]`
**Deliverable Version:** `dms-v1.0.0-rc.8` (`9c8aff9724fe53406c6f3df832a39ba5324103f0`) + Authorized SMTP Password Recovery Patch (`src/lib/mailer.js`, `src/app/api/auth/forgot-password/route.js`, `src/lib/auth.js`, `package.json`/`package-lock.json` adding `nodemailer`)
**Preserved Prior Releases:**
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
| **Backend REST API** | **60 Route Files / 143 Unique Endpoint-Methods**: `54` GET, `46` POST, `28` PATCH, `13` DELETE, `2` PUT (including inpatient `transfer` & `discharge` actions within `PATCH /api/operations/admissions`). | **143/143** covered + **28/28** inpatient/transfer/theater/NAT-20 suite | `[ PENDING REVIEW ]` |
| **Searchable Dropdowns** | **71 Dropdown Instances across 17 Pages**: 45 non-animated searchable comboboxes (`SearchableSelect.js`, portaled at `z-index: 100005`, auto-focused search) and 26 native `<select>` selectors (incl. 2 new Transfer selectors). | **71/71** deduplicated controls verified end-to-end in headless Chrome (`NAT-20` UI→DB passed) | `[ PENDING REVIEW ]` |
| **RBAC Security Matrix** | **15 Canonical Roles & 400 Authoritative Permission Records**: Server-authoritative clinical, laboratory, and financial duty segregation (`ONLY_FULL_GROUP_BY`-safe `MAX()` per single canonical role, Pharmacist financial report 403 isolation). | **81/81** RBAC Matrix + **62/62** Role-Wise Security (incl. 18/18 `LIVE-01..18` equivalence) Passed | `[ PENDING REVIEW ]` |
| **Original Regression & Workflows** | Original isolated suites: RBAC (`81/81`), Workflows (`28/28`), Role-Wise HTTP (`62/62`), Setup (`27/27`), Password Recovery (`17/17`), Extended Concurrency (`12/12`), Remaining CRUD (`38/38`). | **100% Passed** in isolated sandboxes | `[ PENDING REVIEW ]` |
| **Database Architecture** | **59 MySQL Tables & 66 Foreign Key Constraints**: Includes 53 base tables + 6 inpatient tables (`rooms`, `beds`, `patient_admissions`, `bed_assignments`, `operation_theaters`, `theater_bookings`) + `'ipd'`/`'room_charge'`/`'bed_charge'` billing enums. | 59 Tables & 66 FKs Verified | `[ PENDING REVIEW ]` |
| **Clean Client Initialization Baseline** | **Complete RC8 PKR Artifact (449 Records)**: `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (`112,392` bytes, SHA-256 `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`). Restores 59 tables, 66 FKs, 449 config rows, 0 users, 0 operational records. | Zero Mock Data & Zero Credentials Confirmed | `[ PENDING REVIEW ]` |
| **Financial Baseline** | **Double-Entry General Ledger**: 22 standard Chart of Accounts ledger heads (balances Rs. 0.00). Strict debit=credit validation on manual journal postings. | Rs. 0.00 Imbalance Verified | `[ PENDING REVIEW ]` |
| **First-Time Setup Security** | **Protected Root Provisioning**: `/api/setup` requires `SETUP_SECRET` or `INITIAL_SETUP_TOKEN` (`timingSafeEqual`), acquires dedicated database mutex lock `dms_setup_lock_<db>`, executes in atomic transaction with row locking, throttles failed attempts, and locks permanently upon completion. | **27/27** Setup Security Tests Passed | `[ PENDING REVIEW ]` |
| **Preserved Historical Artifact** | `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`). Retained baseline artifact. | Checksum Validated | `[ PENDING REVIEW ]` |

---

## 2. Documented Verification Scope & Technical Limitations

1. **Automated Regression Isolation & Intentional DB Migration**: All automated test suites executed exclusively against dynamically created and destroyed isolated MySQL sandbox databases (`dms_iso_*`). Separately, the active clean client database `dispensary_erp_clean_client` was intentionally migrated from 53 to 59 tables (66 FKs) via `001_inpatient_hospital_operations.sql` and `002_inpatient_invoice_type.sql` after an encrypted pre-migration backup (`449` baseline rows, `0` users, `0` fake operational records preserved); `dispensary_erp` remained untouched.
2. **API Verification Coverage**: **143/143** inventoried endpoint-methods are covered across isolated verification suites (`53/53` core CRUD + `38/38` remaining CRUD/multi-worker + `17/17` password recovery + `12/12` extended concurrency).
3. **Browser Automation Scope**: Headless Chrome CDP verified **71/71** deduplicated dropdown controls across all 17 routes (`test_dropdowns_individual_browser.js` **57** UI checks + `test_remaining_12_dropdowns_browser.js` **21** UI checks + `test_inpatient_lifecycle_and_nat20.js` **2** Transfer `SearchableSelect`s + `NAT-20` end-to-end discharge, deduplicated in `scripts/dropdown_69_deduplicated_inventory.json`), plus zero-scrollbar responsive layout of `/login` and `/setup` across mobile, tablet, and desktop. Large-dataset dropdown search (`1,000` in-memory + `500` DB records) also passed (`4.646ms`).
4. **Clean Master Data Status**: Clinical service catalogs, laboratory test definitions, pharmaceutical formularies, staff designations, and departments are currently unpopulated (clean state), awaiting genuine client clinical and organizational data onboarding.
5. **Administrator Account Handover**: The client is provided with a completely credential-free 59-table clean initialization SQL artifact (`backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql`) containing 0 users. Upon first launch, the client initializes their own SuperAdmin directly via `/setup`, protected by database mutex concurrency locks and environment token authorization.
6. **Dependency Audit Status (`npm audit`)**: Running on `next@16.4.6` (`src/proxy.js` + `turbopack.root`), `react@^19`, `react-dom@^19`, `zod@4.6.7`, `eslint@9.39.5`, `eslint-config-next@16.4.6`, `jspdf@4.2.1`, and `jspdf-autotable@5.0.9`. Both `npm audit --json` and `npm audit --omit=dev --json` report **0 vulnerabilities**. Production deployment remains **withheld** pending external hosting/TLS/off-site backup provisioning and formal execution of all 5 Client Acceptance Gates. See [DMS_RC8_FINAL_INPATIENT_AND_TECHNICAL_COMPLETION_REPORT.md](DMS_RC8_FINAL_INPATIENT_AND_TECHNICAL_COMPLETION_REPORT.md) (and historical RC7/RC6 reports).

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
- **IPD Financial Acceptance Note (Client Accountant Validation Required):** At inpatient discharge (`PATCH /api/operations/admissions`), DMS creates an unpaid `'ipd'` receivable invoice (`room_charge` + `bed_charge`) without posting a journal entry (account `4010` is **not** credited at invoice creation). At payment collection (`POST /api/billing/payments`), DMS inserts the `payments` record, updates `paid_amount`/`balance_amount`, and posts one balanced journal entry (Debit `1010` Cash or `1020` Bank; Credit `4010` default revenue account for `'ipd'`). The authorized client accountant must validate revenue recognition timing, receivable settlement, room/bed revenue classification, payment journal account selection, duplicate revenue prevention, and GL reconciliation before signing Gate 3.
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

# DMS — FORMAL CLIENT USER ACCEPTANCE TESTING (UAT) SIGNOFF SHEET

**Document Identifier:** `DMS-CLIENT-SIGN-2026-005-RC5`
**Application Name:** Dispensary Management System (DMS)
**Client Organization:** `[ CLIENT HEALTHCARE FACILITY / HOSPITAL NAME ]`
**Vendor Organization:** `[ VENDOR SOFTWARE ENGINEERING & ARCHITECTURE TEAM ]`
**Deliverable Version:** `dms-v1.0.0-rc.5` (Annotated Tag Commit `3f32c37341d1bc22e4c1ea097f485d5459e5aa68`; Verified `HEAD` `f29838469abaa5d759255a599ca9bb6557b4a403`)
**Preserved Prior Releases:**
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
| **Operational Modules** | **24 Integrated Modules**: Administration, Appointments, Assets, Billing, Consultations, CRM, Dashboard, Doctors, Finance, HR, Inpatient Admissions, Laboratory, Operations, Patients, Pharmacy, Procurement, Reception, Reports, Wards/Rooms, Beds, Operation Theaters, Clinical Services, Master Catalogs, Audit Trail. | 100% Operational | `[ PENDING REVIEW ]` |
| **Frontend Architecture** | **25 Application Pages / 27 Compiled Route Segments** (25 functional routes + Next.js system routes `/` and `/_not-found`). Built on Next.js 14, Tailwind CSS, Montserrat & Inter typography. | 27/27 Routes Compiled (0 Lint Errors) | `[ PENDING REVIEW ]` |
| **Currency Localization** | **Pakistani Rupee (PKR / Rs.)**: Centralized client/server formatter `src/lib/currency.js`. Standard `en-PK` formatting, 2-decimal financial precision. Zero hardcoded `$` symbols in `src/`. | `verify_zero_dollars.js`: 0 USD Occurrences | `[ PENDING REVIEW ]` |
| **Backend REST API** | **60 Route Files / 143 Inventoried Endpoint-Methods**: 60 GET, 41 POST, 22 PATCH, 13 PUT, 7 DELETE. | **53/53** Positive CRUD/Concurrency Assertions Passed (`test_positive_crud_lifecycles.js`); remaining secondary endpoints in UAT scope | `[ PENDING REVIEW ]` |
| **Searchable Dropdowns** | **69 Dropdown Instances across 17 Pages**: 43 genuine non-animated searchable comboboxes (`SearchableSelect.js`, portaled to body at `z-index: 100005`, auto-focused dedicated search input, instant zero-latency opening, default downward orientation, keyboard navigation) and 26 native `<select>` selectors. | **31/31** Browser Suite Passed (**29/69** individually exercised: 21 SearchableSelect + 8 native; **40** remaining in UAT scope) | `[ PENDING REVIEW ]` |
| **RBAC Security Matrix** | **15 Canonical Roles & 400 Authoritative Permission Records**: Server-authoritative clinical, laboratory, and financial duty segregation (`ONLY_FULL_GROUP_BY`-safe `MAX()` per single canonical role, Pharmacist financial report 403 isolation). | **56/56** Role-Wise Security Tests Passed | `[ PENDING REVIEW ]` |
| **Extended Concurrency & Print/PDF** | Concurrent appointment slot check, 5-way concurrent invoice sequence (`INV-YYYYMM-XXXX`), payment overpayment guard, refund separation of duties, double-entry journal concurrency; `jspdf@4.2.1` + `window.print()` smoke verification. | **12/12** Extended Concurrency + **12/12** PDF/Print Smoke Passed | `[ PENDING REVIEW ]` |
| **Database Architecture** | **53 MySQL Tables & 54 Foreign Key Constraints**: Zero orphaned records, zero cascade leaks, foreign keys enforced. | 53 Tables Verified | `[ PENDING REVIEW ]` |
| **Clean Client Initialization Baseline** | **Clean Slate PKR Artifact (449 Records)**: `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (SHA-256 `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`). Populates exactly 5 baseline tables (400 permissions, 15 roles, 22 Chart of Accounts, 11 system settings with `Rs.`, 1 branch) and 48 completely empty operational tables (0 users, 0 sessions, 0 logs, 0 clinical transactions). | Zero Mock Data & Zero Credentials Confirmed | `[ PENDING REVIEW ]` |
| **Financial Baseline** | **Double-Entry General Ledger**: 22 standard Chart of Accounts ledger heads (balances Rs. 0.00). Strict debit=credit validation on manual journal postings. | Rs. 0.00 Imbalance Verified | `[ PENDING REVIEW ]` |
| **First-Time Setup Security** | **Protected Root Provisioning**: `/api/setup` requires `SETUP_SECRET` or `INITIAL_SETUP_TOKEN` (`timingSafeEqual`), acquires dedicated database mutex lock `dms_setup_lock_<db>`, executes in atomic transaction with row locking, throttles failed attempts, and locks permanently upon completion. | **27/27** Setup Security Tests Passed | `[ PENDING REVIEW ]` |
| **Preserved Historical Artifact** | `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`). Retained baseline artifact. | Checksum Validated | `[ PENDING REVIEW ]` |

---

## 2. Documented Verification Scope & Technical Limitations

1. **Automated Regression Isolation**: All automated test suites executed exclusively against dynamically created and destroyed isolated MySQL sandbox databases (`dms_iso_*`) restored from the verified PKR artifact. Both `dispensary_erp_clean_client` (449 rows, 0 users) and `dispensary_erp` remained untouched.
2. **API Verification Coverage**: 60 route files / 143 endpoint-methods are inventoried; **53/53** positive CRUD/concurrency assertions passed in `test_positive_crud_lifecycles.js`. Remaining secondary edit/delete endpoints remain within controlled UAT scope.
3. **Browser Automation Scope**: Headless Chrome CDP (`test_dropdowns_individual_browser.js`) passed **31/31** checks (**29** individually exercised UI selectors out of **69** total: 21 `SearchableSelect` + 8 native `<select>`, plus 2 DB checks). The remaining **40** individual dropdowns (edit modals, secondary tabs, and remaining native selects) remain within controlled UAT scope.
4. **Clean Master Data Status**: Clinical service catalogs, laboratory test definitions, pharmaceutical formularies, staff designations, and departments are currently unpopulated (clean state), awaiting genuine client clinical and organizational data onboarding.
5. **Administrator Account Handover**: The client is provided with a completely credential-free clean initialization SQL artifact (`backups/dms_clean_client_initialization_pkr_1795762141688.sql`) containing 0 users. Upon first launch, the client initializes their own SuperAdmin directly via `/setup`, protected by database mutex concurrency locks and environment token authorization.
6. **Remaining Dependency Findings (Production Hold)**: Exactly 6 framework/tooling advisories remain in `npm audit --json` on `next@14.2.35`, `zod@3.25.76`, `eslint-config-next`, `@next/eslint-plugin-next`, `glob`, and `minimatch` (1 moderate, 4 high, 1 critical). Upgrading requires breaking SemVer major updates (`next@16.4.6`, `zod@4.6.7`). Production deployment remains **on hold** pending Next.js 16 / Zod 4 remediation or formal Infrastructure & Security Gate risk disposition. See [DMS_RC5_FINAL_RELEASE_REPORT.md](DMS_RC5_FINAL_RELEASE_REPORT.md).

---

## 3. Five Independent Client Acceptance Decisions

In accordance with enterprise governance, the Client Organization maintains **five separate, independent approval gates**. Approval of functional modules does NOT automatically authorize clinical operations or production deployment.

### Gate 1: Functional & Technical ERP Acceptance
- **Scope:** 24 Modules, 27 Routes, 143 API Endpoints, 69 Dropdowns, 169 Automated Assertions, PKR Currency Localization.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 2: Clinical EMR & Patient Safety Acceptance
- **Scope:** Consultation workflows, prescription safety, allergy visibility, diagnostic ordering, clinical record immutability.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 3: Financial Accounting & Billing Acceptance
- **Scope:** Double-entry journal balance (Rs. 0.00 variance), FEFO inventory deduction, cashier shifts, invoice settlements, refund concurrency safeguards.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 4: Security, RBAC & Data Privacy Acceptance
- **Scope:** 15 canonical roles, 400 permissions, named mutex setup locking, token protection, masked clinical views, zero mock credentials.
- **Decision:** `[ ] ACCEPTED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

### Gate 5: Production Deployment & Live Go-Live Authorization
- **Scope:** Authorization to execute production deployment runbook on client production host infrastructure.
- **Decision:** `[ ] AUTHORIZED` | `[ ] REJECTED` | `[X] PENDING REVIEW`
- **Authorized Signatory:** _______________________ Date: ______________

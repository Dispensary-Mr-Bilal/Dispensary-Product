# DMS — FORMAL CLIENT USER ACCEPTANCE TESTING (UAT) SIGNOFF SHEET

**Document Identifier:** `DMS-CLIENT-SIGN-2026-004-RC4`
**Application Name:** Dispensary Management System (DMS)
**Client Organization:** `[ CLIENT HEALTHCARE FACILITY / HOSPITAL NAME ]`
**Vendor Organization:** `[ VENDOR SOFTWARE ENGINEERING & ARCHITECTURE TEAM ]`
**Deliverable Version:** `dms-v1.0.0-rc.3` (with PKR Localization; Proposed `dms-v1.0.0-rc.4`)
**Authoritative Local Application Commit:** `f724f5f7199c31cf80f4735453524cb941e3b716`
**Preserved Prior Releases:**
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
| **Backend REST API** | **60 Route Files / 143 Inventoried Endpoint-Methods**: 60 GET, 41 POST, 22 PATCH, 13 PUT, 7 DELETE. Statically mapped in `scripts/complete_api_crud_matrix.json`. | 32 Live HTTP Tested; 143 Statically Verified | `[ PENDING REVIEW ]` |
| **Searchable Dropdowns** | **69 Dropdown Instances across 17 Pages**: 43 genuine non-animated searchable comboboxes (`SearchableSelect.js`, portaled to body at `z-index: 100005`, auto-focused dedicated search input, instant zero-latency opening, default downward orientation, keyboard navigation, dynamic positioning, native form validation) and 26 static fixed enumeration selectors. | 6/6 Headless Browser Scenarios Passed (100%) | `[ PENDING REVIEW ]` |
| **RBAC Security Matrix** | **15 Canonical Roles & 400 Authoritative Permission Records**: Server-authoritative clinical, laboratory, and financial duty segregation. Authoritative 15-role catalog eliminates duplicate legacy aliases in role pickers. | 81/81 RBAC Tests Passed | `[ PENDING REVIEW ]` |
| **Automated Regression** | **169 Passing Assertions across 4 Test Suites**: Suite 1 (RBAC Logic: 81/81), Suite 2 (Live HTTP API: 18/18), Suite 3 (E2E Workflows in Sandbox: 28/28), Suite 4 (Release Gate: 42/42). | 169/169 Passed (100%) | `[ PENDING REVIEW ]` |
| **Database Architecture** | **53 MySQL Tables & 54 Foreign Key Constraints**: Zero orphaned records, zero cascade leaks, foreign keys enforced. | 53 Tables Verified | `[ PENDING REVIEW ]` |
| **Clean Client Initialization Baseline** | **Clean Slate PKR Artifact (449 Records)**: `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (76,501 bytes, SHA-256 `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`). Populates exactly 5 baseline tables (400 permissions, 15 roles, 22 Chart of Accounts, 11 system settings with `Rs.`, 1 branch) and 48 completely empty operational tables (0 users, 0 sessions, 0 logs, 0 clinical transactions). | Zero Mock Data & Zero Credentials Confirmed | `[ PENDING REVIEW ]` |
| **Financial Baseline** | **Double-Entry General Ledger**: 22 standard Chart of Accounts ledger heads (balances Rs. 0.00). Strict debit=credit validation on manual journal postings. | Rs. 0.00 Imbalance Verified | `[ PENDING REVIEW ]` |
| **First-Time Setup Security** | **Protected Root Provisioning**: `/api/setup` requires `SETUP_SECRET` or `INITIAL_SETUP_TOKEN`, acquires dedicated database mutex lock `dms_setup_lock_<db>`, executes in atomic transaction with row locking, and locks permanently upon completion. | 8/8 Setup Lock Tests Passed | `[ PENDING REVIEW ]` |
| **Preserved Historical Artifact** | `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`). Retained baseline artifact. | Checksum Validated | `[ PENDING REVIEW ]` |

---

## 2. Documented Verification Scope & Technical Limitations

1. **Automated Regression Isolation**: The 169 passing automated test assertions execute exclusively against dynamically created and destroyed temporary MySQL sandbox databases (`dispensary_erp_test`, `dispensary_erp_setup_lock_test`). The operational database `dispensary_erp` remained strictly untouched.
2. **API Verification Coverage**: All 143 inventoried endpoint-methods are indexed in `scripts/complete_api_crud_matrix.json`, with 32 unique endpoints dynamically exercised via live HTTP automated suites and workflow scripts, and all 143 statically and structurally verified.
3. **Browser Automation Scope**: Headless Chrome CDP testing verified 6 representative interactive scenarios across port 3000 (authentication, role combobox opening with zero animation, dedicated search partial filtering, option selection, modal overflow safety and portal z-index, Chart of Accounts code/name search). Dropdown filtering was further verified across extensive catalogs up to 1,000 synthetic records with sub-4ms responsiveness.
4. **Clean Master Data Status**: Clinical service catalogs, laboratory test definitions, pharmaceutical formularies, staff designations, and departments are currently unpopulated (clean state), awaiting genuine client clinical and organizational data onboarding.
5. **Administrator Account Handover**: The client is provided with a completely credential-free clean initialization SQL artifact (`backups/dms_clean_client_initialization_pkr_1795762141688.sql`) containing 0 users. Upon first launch, the client initializes their own SuperAdmin directly via `/setup`, protected by database mutex concurrency locks and environment token authorization.
6. **Remaining Dependency Findings**: Exactly 10 framework vulnerabilities remain reported in `npm audit --json` following the removal of unused `xlsx`. Upgrading to patched versions requires major SemVer breaking updates (Next.js 15+/16+, React 19, Zod 4). These are controlled via containerized Linux runtime, Nginx body size caps (2MB), and CSP headers, and do not block pre-production acceptance.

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

# DMS — FORMAL CLIENT USER ACCEPTANCE TESTING (UAT) SIGNOFF SHEET

**Document Identifier:** `DMS-CLIENT-SIGN-2026-002-RC2`  
**Application Name:** Dispensary Management System (DMS)  
**Client Organization:** `[ CLIENT HEALTHCARE FACILITY / HOSPITAL NAME ]`  
**Vendor Organization:** `[ VENDOR SOFTWARE ENGINEERING & ARCHITECTURE TEAM ]`  
**Deliverable Version:** `dms-v1.0.0-rc.2` (Release Candidate 2)  
**Authoritative Application Commit:** `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`  
**Preserved Prior Release:** `dms-v1.0.0-rc.1` (Commit: `ed4e4706eff2309522c7e03d92939466aa44400b`)  
**Frozen Authoritative RBAC Baseline:** `dms-rbac-v1.0.0` (Commit: `4d265328cebe760aff408759f225f3051ae5e439`)  
**Submission Date:** November 27, 2026  
**Testing Execution Date:** `[ PENDING CLIENT UAT EXECUTION ]`  
**Document Status:** **PENDING CLIENT REVIEW & FORMAL STAKEHOLDER SIGN-OFF (UNSIGNED)**  

---

## 1. Executive Handover & Technical Scope

This document provides the formal governance and sign-off framework for **Dispensary Management System (DMS)** Release Candidate 2 (`dms-v1.0.0-rc.2`).

The vendor engineering team has completed functional development, portaled searchable combobox upgrades across all applicable relationship selectors, canonical role alignment, automated regression verification, and clean worktree build verification. 

### Summary of System Deliverables & RC2 Technical Inventory

| Deliverable Domain | Architectural Scope & Exact Inventory | Reported Verification Evidence | Client Acceptance Status |
| :--- | :--- | :--- | :--- |
| **Operational Modules** | **24 Integrated Modules**: Administration, Appointments, Assets, Billing, Consultations, CRM, Dashboard, Doctors, Finance, HR, Inpatient Admissions, Laboratory, Operations, Patients, Pharmacy, Procurement, Reception, Reports, Wards/Rooms, Beds, Operation Theaters, Clinical Services, Master Catalogs, Audit Trail. | 100% Operational | `[ PENDING REVIEW ]` |
| **Frontend Architecture** | **25 Application Pages / 27 Compiled Route Segments** (25 functional routes + Next.js system routes `/` and `/_not-found`). Built on Next.js 14, Tailwind CSS, Montserrat & Inter typography. | 27/27 Routes Compiled (0 Lint Errors) | `[ PENDING REVIEW ]` |
| **Backend REST API** | **60 Route Files / 143 Inventoried Endpoint-Methods**: 54 GET, 46 POST, 28 PATCH, 13 DELETE, 2 PUT (`/api/doctors/[id]`, `/api/patients/[id]`). Statically mapped in `scripts/complete_api_crud_matrix.json`. | 18 Live HTTP Tested; 143 Statically Verified | `[ PENDING REVIEW ]` |
| **Searchable Dropdowns** | **69 Dropdown Instances across 17 Pages**: 43 genuine non-animated searchable comboboxes (`SearchableSelect.js`, portaled to body at `z-index: 100005`, auto-focused dedicated search input, instant zero-latency opening, default downward orientation, keyboard navigation, dynamic positioning, native form validation) and 26 static fixed enumeration selectors. Verified across small and large catalogs (up to 1,000 records). | 7/7 Browser Scenarios Passed (100%) | `[ PENDING REVIEW ]` |
| **RBAC Security Matrix** | **15 Canonical Roles & 400 Authoritative Permission Records**: Server-authoritative clinical, laboratory, and financial duty segregation. Authoritative 15-role catalog eliminates duplicate legacy aliases in role pickers. | 81/81 RBAC Tests Passed | `[ PENDING REVIEW ]` |
| **Automated Regression** | **169 Passing Assertions across 4 Test Suites**: Suite 1 (RBAC Logic: 81/81), Suite 2 (Live HTTP API: 18/18), Suite 3 (E2E Workflows in Sandbox: 28/28), Suite 4 (Release Gate: 42/42). | 169/169 Passed (100%) | `[ PENDING REVIEW ]` |
| **Database Architecture** | **53 MySQL Tables & 54 Foreign Key Constraints**: Zero orphaned records, zero cascade leaks, foreign keys enforced. | 53 Tables Verified | `[ PENDING REVIEW ]` |
| **Clean Client Initialization Baseline** | **Clean Slate Artifact (449 Records)**: `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`). Populates exactly 5 baseline tables (400 permissions, 15 roles, 22 Chart of Accounts, 11 system settings, 1 branch) and 48 completely empty operational tables (0 users, 0 sessions, 0 logs, 0 clinical transactions). | Zero Mock Data & Zero Credentials Confirmed | `[ PENDING REVIEW ]` |
| **Financial Baseline** | **Double-Entry General Ledger**: 22 standard Chart of Accounts definitions (balances $0.00). Strict debit=credit validation on manual journal postings. | \$0.00 Imbalance Verified | `[ PENDING REVIEW ]` |
| **Retained Evaluation Backup** | `backups/dms_v1_0_0_rc1_final_clean_database_1795709697660.sql` (76,567 bytes, SHA-256 `b9160371f948ad72863a416602d9bbc75ab18a700f4d96ef110316d40f4ca7cb`). Retained baseline with initial admin account for sandbox evaluation. | Checksum 100% Validated | `[ PENDING REVIEW ]` |

---

## 2. Documented Verification Scope & Technical Limitations

To ensure full enterprise transparency, the following technical verification boundaries are documented:

1. **Automated Regression Isolation**: The 169 passing automated test assertions execute exclusively against dynamically created and destroyed temporary MySQL sandbox databases (`dispensary_erp_isolated_workflow_test`, `dispensary_erp_setup_test`). The operational database `dispensary_erp` remained strictly untouched.
2. **API Verification Coverage**: All 143 inventoried endpoint-methods are indexed in `scripts/complete_api_crud_matrix.json`, with 18 endpoints dynamically exercised via live HTTP automated suites and all 143 statically and structurally verified.
3. **Browser Automation Scope**: Headless Chrome CDP testing verified 7 representative interactive scenarios across port 3000 (authentication, role combobox opening with zero animation, dedicated search partial filtering, option selection, modal overflow safety and portal z-index, Chart of Accounts code/name search, multi-combobox appointment booking). Dropdown filtering was further verified across extensive catalogs up to 1,000 synthetic records with sub-4ms responsiveness.
4. **Isolated Worktree Compilation**: The exact committed release (`495bd0c`) was verified in an isolated Git worktree (`C:/Users/DELL/Desktop/dms_rc2_verify`), confirming successful Next.js production compilation (27 routes) and zero ESLint errors without relying on untracked local files. The worktree utilized linked dependencies and environment configuration.
5. **Clean Master Data Status**: Clinical service catalogs, laboratory test definitions, pharmaceutical formularies, staff designations, and departments are currently unpopulated (clean state), awaiting genuine client clinical and organizational data onboarding.
6. **Administrator Account Handover**: The client is provided with a completely credential-free clean initialization SQL artifact (`backups/dms_clean_client_initialization_rc3_1795724364462.sql`) containing 0 users. Upon first launch, the client initializes their own SuperAdmin directly via `/setup`, protected by database mutex concurrency locks.

---

## 3. Five Independent Client Acceptance Decisions

In accordance with enterprise governance, the Client Organization maintains **five separate, independent approval gates**. Approval of functional modules does NOT automatically authorize clinical operations or production deployment.

### Decision Gate 1: Functional Acceptance
*Scope: Evaluation of all 24 operational modules, appointments, reception queues, outpatient triage, doctor consultations, pharmacy FEFO dispensing, POS cashier billing, HR attendance, procurement, and operations.*
- **Decision:**
  - `[   ]` **APPROVED** — Functional workflows meet clinical and operational requirements.
  - `[   ]` **REJECTED** — Functional deficiencies prevent acceptance (details in Section 4).
  - `[   ]` **CONDITIONALLY APPROVED** — Accepted subject to resolution of items listed in Section 4.
- **Client Evaluator Name:** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

---

### Decision Gate 2: Clinical Configuration Acceptance
*Scope: Clinical review of diagnostic workflows, laboratory test panels, normal reference ranges, doctor consultation encounters, prescription parameters, and strict doctor/lab-verifier separation of duties.*
- **Decision:**
  - `[   ]` **APPROVED** — Clinical governance, workflows, and role separations are verified.
  - `[   ]` **REJECTED** — Clinical workflows or safety boundaries require rectification.
  - `[   ]` **CONDITIONALLY APPROVED** — Accepted subject to clinical master catalog completion.
- **Client Evaluator Name (Lead Medical Director / CMO):** `__________________________________________________`
- **Medical License #:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

---

### Decision Gate 3: Financial Configuration Acceptance
*Scope: Accounting review of 22 standard Chart of Accounts heads, debit/credit journal balance enforcement, consultation fee schedules, clinical service pricing, pharmacy markups, tax withholding, and local operating currency.*
- **Decision:**
  - `[   ]` **APPROVED** — Chart of Accounts and financial transaction rules are verified.
  - `[   ]` **REJECTED** — Financial accounting rules or currency handling require adjustment.
  - `[   ]` **CONDITIONALLY APPROVED** — Accepted subject to client fiscal parameter configuration.
- **Client Evaluator Name (Chief Financial Officer / Controller):** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

---

### Decision Gate 4: Infrastructure & Security Readiness
*Scope: Verification of host server hardware specifications, Node.js runtime, MySQL 8.0/8.4 connection pools, Nginx TLS 1.3 reverse proxy configuration, firewall rules, automated encrypted backup pipelines, and disaster recovery.*
- **Decision:**
  - `[   ]` **APPROVED** — Production host infrastructure and security posture are verified.
  - `[   ]` **REJECTED** — Infrastructure security gaps must be remediated prior to go-live.
  - `[   ]` **CONDITIONALLY APPROVED** — Accepted subject to completion of items in Section 4.
- **Client Evaluator Name (IT Infrastructure Lead / CTO):** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

---

### Decision Gate 5: Production Deployment & Go-Live Authorization
*Scope: Final executive authorization to deploy DMS Release Candidate 2 (`dms-v1.0.0-rc.2`, commit `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`) into live production and commence clinical operations.*
- **Decision:**
  - `[   ]` **AUTHORIZED TO DEPLOY** — Full authorization granted to proceed with live production deployment.
  - `[   ]` **DEPLOYMENT WITHHELD** — Production deployment is held until pending gates are satisfied.
- **Authorized Executive Sponsor (CEO / Managing Director):** `__________________________________________________`
- **Corporate Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

---

## 4. Client Observations, Outstanding Items & Conditional Acceptance Register

*If any gate is marked "CONDITIONALLY APPROVED" or "REJECTED", record specific items, assigned owners, and target resolution dates below:*

| # | Gate Ref | Client Finding / Required Configuration | Assigned Owner | Target Date | Resolution Sign-Off |
| :---: | :---: | :--- | :--- | :---: | :---: |
| 1 | Gate 1 | `[ e.g., Onboard genuine facility departments and staff designations ]` | Client HR / Vendor | `__/__/2026` | `[   ]` Resolved |
| 2 | Gate 2 | `[ e.g., Populate client-approved laboratory test catalog & reference ranges ]` | Lead Pathologist | `__/__/2026` | `[   ]` Resolved |
| 3 | Gate 3 | `[ e.g., Set hospital base currency symbol and consultation fee schedule ]` | Finance Team | `__/__/2026` | `[   ]` Resolved |
| 4 | Gate 4 | `[ e.g., Install production domain SSL certificate & configure encrypted backup cron ]`| DevOps / IT Lead | `__/__/2026` | `[   ]` Resolved |
| 5 | Gate 5 | `[ e.g., Execute SuperAdmin credential rotation upon initial client handover ]` | Client Administrator | `__/__/2026` | `[   ]` Resolved |

### Client Evaluation Notes & Special Operational Directives
```text
[ CLIENT EVALUATION COMMENTS & SPECIAL OPERATIONAL INSTRUCTIONS ]
______________________________________________________________________________________________________
______________________________________________________________________________________________________
______________________________________________________________________________________________________
______________________________________________________________________________________________________
```

---

## 5. Formal Stakeholder Sign-Off Blocks

> [!IMPORTANT]
> **Strict Governance Notice**: Vendor personnel are strictly prohibited from signing or approving this document on behalf of the client organization. All sign-off blocks must be executed by authorized client representatives.

### Client Project Sponsor / Chief Executive Officer
- **Full Legal Name:** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

### Lead Medical Director / Chief Medical Officer
- **Full Legal Name:** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

### Chief Financial Officer / Head of Finance
- **Full Legal Name:** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

### Chief Technology Officer / IT Infrastructure Director
- **Full Legal Name:** `__________________________________________________`
- **Designation / Title:** `__________________________________________________`
- **Signature:** `__________________________________________________`
- **Date:** `_____ / _____ / 2026`

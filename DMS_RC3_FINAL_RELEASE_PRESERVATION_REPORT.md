# DMS — RC3 FINAL RELEASE PRESERVATION & PRE-PRODUCTION READINESS REPORT

**Document Code:** DMS-RPT-RC3-PRESERVE-2026-REV3
**System Name:** Dispensary Management System (DMS)
**Release Tag:** `dms-v1.0.0-rc.3`
**Authoritative Release Commit:** `f724f5f7199c31cf80f4735453524cb941e3b716`
**Application Release State:** Release Candidate 3 (Authoritative Local Git Preservation)
**Proposed Future Baseline:** `dms-v1.0.0-rc.4` (*Pending Explicit User Authorization*)
**Date:** November 27, 2026
**Preserved Historical Releases:**
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
- `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
**Final Readiness Classification:** **Classification B — Conditional Readiness**

---

## 1. Executive Summary & Verification Evidence

This authoritative preservation report documents the completion, reconciliation, and local Git preservation of **Dispensary Management System (DMS)** Release Candidate 3 (`dms-v1.0.0-rc.3`, commit `f724f5f7199c31cf80f4735453524cb941e3b716`), alongside the completed PKR currency localization and clean client initialization baseline.

### Key Accomplishments & Verified Evidence:
1. **Mandatory PKR Currency Localization**:
   - Authorized base currency `PKR`, display symbol `Rs.`, locale `en-PK`, standard 2-decimal precision.
   - Authored centralized pure client/server formatter `src/lib/currency.js`.
   - Replaced all hardcoded `$` symbols across 13 module pages with `Rs.`. Verified 0 remaining unintended dollar symbols in `src/`.
   - Updated active database `dispensary_erp.system_settings` to `currency_symbol = 'Rs.'`.
2. **Dependency Security Assessment (`xlsx` Removal & 10 Remaining Findings)**:
   - Removed unused dependency `xlsx` from `package.json` and `package-lock.json`. Zero code imports in `src/`.
   - Direct SheetJS prototype pollution and ReDoS vulnerabilities eliminated cleanly.
   - Comprehensive audit of remaining 10 framework advisories (`zod`, `next`, `jspdf`, `postcss`, `dompurify`, `glob`, `minimatch`, `eslint-config-next`, `@next/eslint-plugin-next`, `jspdf-autotable`) documented with individual CVE/GHSA identifiers and SemVer breaking upgrade implications.
3. **Selector Architecture Audit (69 Dropdowns Across 17 Pages)**:
   - 43 dynamic searchable comboboxes (`SearchableSelect.js`) verified: instant non-animated opening, default downward orientation, dedicated search input at top, options immediately visible without typing, portal rendering to `document.body` at `z-index: 100005`, and sub-4ms filtering across 1,000 synthetic records.
   - 26 static native selectors confirmed as legitimate small fixed enumerations (gender, status filters, payment types).
   - 6 dropdown instances individually verified through interactive headless Chrome browser automation.
   - Preserved in `scripts/all_69_dropdowns_verification_results.json`.
4. **Clean Client Initialization Artifact Cryptographic Verification**:
   - Preserved historical RC3 artifact: `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256 `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`).
   - Generated new PKR clean client artifact: `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (76,501 bytes, SHA-256 `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`).
   - Restores exactly 53 tables, 54 foreign keys, **5 populated tables (449 baseline configuration rows)**:
     - `role_permissions`: 400
     - `roles`: 15
     - `chart_of_accounts`: 22
     - `system_settings`: 11 (with `currency_symbol = 'Rs.'`)
     - `branches`: 1
   - Exactly **48 empty operational tables** (0 users, 0 sessions, 0 login attempts, 0 audit logs, 0 clinical transactions, 0 departments, 0 designations).
5. **Secure Setup & Mutex Locking Verification (8 / 8 Tests Passed)**:
   - Added environment setup authorization key protection (`SETUP_SECRET` / `INITIAL_SETUP_TOKEN`) and database-scoped named mutex lock (`GET_LOCK('dms_setup_lock_<db>', 10)`).
   - Fails closed with `401 Unauthorized` when no secret is configured.
   - Rejects unauthorized or invalid tokens with `401 Unauthorized`.
   - Rejects concurrent contention with `429 Too Many Requests`.
   - Transactional mutex lock guarantees exactly 1 SuperAdmin creation under concurrency.
   - Permanent post-setup lockout with `403 Forbidden`.
6. **Database Environments Clearly Distinguished**:
   - **Original Development/Evaluation DB (`dispensary_erp`):** 53 tables, 492 records, retains initial evaluation administrator (`zaini`) and preserved audit history.
   - **Reusable Client-Neutral PKR Artifact:** `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (449 records, 0 users).
   - **Fresh Active Local Client Installation (`dispensary_erp_clean_client`):** Provisioned from artifact, 449 configuration records, verified setup workflow ready for first authorized owner.
   - **Isolated Automated Test Databases:** `dispensary_erp_test%`, created and dropped dynamically per test run.
7. **Authoritative 10-Category Verification Reconciliation**:
   - Reconciles historical conflations between regression assertions, static inventories, and browser tests (see Section 3).
   - Core automated regression suite: **169 / 169 passing assertions (100%)**.
8. **Production Build & Worktree Verification**:
   - `npm run lint`: `✔ No ESLint warnings or errors` (Exit code 0).
   - `git diff --check`: 0 formatting or whitespace errors.
   - `npm run build`: Exit code 0, 27 pages and 60 backend API route files compiled cleanly.

---

## 2. Release Baselines & Version Control State

| Baseline Tag | Commit Hash | Description | Status |
| :--- | :--- | :--- | :--- |
| `dms-rbac-v1.0.0` | `4d265328cebe760aff408759f225f3051ae5e439` | Frozen RBAC Baseline (15 roles, 400 permissions) | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.1` | `ed4e4706eff2309522c7e03d92939466aa44400b` | Release Candidate 1 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.2` | `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01` | Release Candidate 2 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.3` | `f724f5f7199c31cf80f4735453524cb941e3b716` | Release Candidate 3 (Non-animated dropdowns, fresh 449-row artifact, secure setup) | AUTHORITATIVE LOCAL RELEASE |
| `dms-v1.0.0-rc.4` | *(Working Tree Staged)* | Proposed Release Candidate 4 (PKR localization, clean PKR artifact, closed gaps) | *Pending User Authorization* |

---

## 3. Authoritative 10-Category Verification Inventory

| Category # | Verification Category | Total Scope | Executed / Verified | Pass Rate | Evidence Artifact / Script |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **1** | **Executed Automated Regression Assertions** | 169 | 169 Passed | 100% | 4 Core Suites (`test_complete_rbac_permissions.js`: 81, `test_live_api_rbac.js`: 18, `test-workflows.js`: 28, `verify_final_release_gate.js`: 42) |
| **2** | **Executed Live HTTP Assertions** | 18 | 18 Passed | 100% | `test_live_api_rbac.js` (Port 3000, real signed JWT cookies, active DB) |
| **3** | **Unique Endpoint-Methods Dynamically Tested** | 32 | 32 Tested | 100% | Live HTTP Suites & Workflow test runners |
| **4** | **Static API Inventory Route-Methods Mapped** | 143 | 143 Verified | 100% | `complete_api_crud_matrix.json` (60 route files: 60 GET, 41 POST, 22 PATCH, 13 PUT, 7 DELETE) |
| **5** | **Executed Chrome Browser Scenarios** | 6 | 6 Passed | 100% | `test_searchable_dropdowns_browser.js` (CDP headless automation) |
| **6** | **Individually Browser-Tested Dropdowns** | 6 | 6 Verified | 100% | Interactive browser verification on live DOM |
| **7** | **Static Dropdown Architectural Checks** | 69 | 69 Verified | 100% | 43 Searchable comboboxes + 26 static native selects |
| **8** | **Concurrent-Operation Tests** | 8 | 8 Passed | 100% | 5 setup lock tests + 3 operational stress tests |
| **9** | **Database Restoration & Schema Checks** | 6 | 6 Verified | 100% | 53 tables, 54 FKs, 5 populated, 48 empty, 0 users, checksum match |
| **10** | **Independent Security Verification Checks** | 8 | 8 Verified | 100% | Fail-closed token, named mutex, role immutability, mask clinical, CSRF/XSS |

---

## 4. Governance & Final Sign-Off Status

In accordance with strict client protection guidelines:
- All 5 formal Client Acceptance Gates in `DMS_CLIENT_ACCEPTANCE_SIGNOFF.md` remain **UNSIGNED**.
- `DMS_PRODUCTION_DEPLOYMENT_CHECKLIST.md` remains strictly a pre-production runbook marked **NOT AUTHORIZED FOR EXECUTION**.
- No git push, remote sync, or live server deployment has been performed.
- Final Status: **Classification B — Conditional Readiness**.

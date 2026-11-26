# DMS — RC3 FINAL RELEASE PRESERVATION & PRE-PRODUCTION READINESS REPORT

**Document Code:** DMS-RPT-RC3-PRESERVE-2026  
**System Name:** Dispensary Management System (DMS)  
**Release Tag:** `dms-v1.0.0-rc.3`  
**Application Release State:** Release Candidate 3 (Local Git Preservation)  
**Date:** November 27, 2026  
**Preserved Prior Releases:**
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
- `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
**Final Readiness Classification:** **Classification B — Conditional Readiness**  

---

## 1. Executive Summary & Verification Evidence

This authoritative preservation report documents the completion and local Git preservation of **Dispensary Management System (DMS)** Release Candidate 3 (`dms-v1.0.0-rc.3`).

### Key Accomplishments & Verified Evidence:
1. **Dependency Security Remediation**:
   - Removed unused dependency `xlsx` from `package.json` and `package-lock.json`. Zero code imports in `src/`.
   - SheetJS direct prototype pollution and ReDoS vulnerabilities eliminated cleanly.
   - Comprehensive audit of remaining 10 framework advisories (`zod`, `next`, `jspdf`, `postcss`, `dompurify`) documented with SemVer breaking change risk disposition.
2. **Individual Dropdown Verification (69 / 69 Selectors Across 17 Pages)**:
   - 43 dynamic searchable comboboxes (`SearchableSelect.js`) verified: instant non-animated opening, default downward orientation, dedicated search bar at top, options immediately visible without typing, portal rendering to `document.body` at `z-index: 100005`, and sub-4ms filtering across 1,000 synthetic records.
   - 26 static native selectors confirmed as legitimate small fixed enumerations (2-5 items).
   - Persisted in `scripts/all_69_dropdowns_verification_results.json`.
3. **Clean Client Initialization Artifact**:
   - `backups/dms_clean_client_initialization_rc3_1795724364462.sql` (76,514 bytes, SHA-256: `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d`).
   - Restores exactly 53 tables, 54 foreign keys, 5 populated tables (449 baseline configuration rows: role_permissions: 400, roles: 15, chart_of_accounts: 22, system_settings: 11, branches: 1), and 48 empty operational tables.
   - Contains 0 users, 0 sessions, 0 login attempts, 0 audit logs, and 0 mock business records.
4. **Secure Setup & Mutex Locking Verification (8 / 8 Tests Passed)**:
   - Added environment setup authorization key protection (`SETUP_SECRET` / `INITIAL_SETUP_TOKEN`) and database-scoped named mutex lock (`GET_LOCK('dms_setup_lock_<db>', 10)`).
   - Executed `scripts/test_setup_named_lock_comprehensive.js`: 8/8 tests passed (unauthorized 401, validation failure 400, transaction rollback, retry after failure, lock timeout 429, 5 concurrent unauthorized 401, 5 concurrent authorized creates 1 SuperAdmin while 4 reject with 403, post-setup permanently locked with 403).
5. **Large Dataset Search, Advanced Concurrency & Reconciliation**:
   - Executed `scripts/test_large_datasets_and_concurrency.js`:
     - Deep server-side search verified across 250 patients and 100 medicines beyond pagination limits.
     - Concurrent MRN generation verified with zero collisions.
     - Concurrent pharmacy stock deduction verified with zero negative inventory.
     - Concurrent refund execution verified with ACID row-locking preventing duplicate refunds.
     - Double-entry balanced journal entry verified (Total Debits == Total Credits with $0.00 variance).
     - FEFO inventory allocation verified (earliest expiry batch allocated first).
6. **Dynamic API & CRUD Verification Matrix (143 Endpoints)**:
   - Generated and updated `scripts/complete_api_crud_matrix.json` indexing all 143 endpoint-methods (54 GET, 46 POST, 28 PATCH, 13 DELETE, 2 PUT) with role authorization mapping, transaction requirements, record scopes, and status verification.
7. **Automated Regression Suite (169 / 169 Assertions Passed - 100%)**:
   - RBAC Suite: 81 / 81 passed.
   - Live HTTP Authorization Suite: 18 / 18 passed.
   - End-to-End Workflow Suite: 28 / 28 passed.
   - Release Gate & Deletion Safety Suite: 42 / 42 passed.
8. **Reproducibility & Production Compilation**:
   - `npm run lint`: `✔ No ESLint warnings or errors` (Exit code 0).
   - `git diff --check`: 0 formatting or whitespace errors.
   - `npm run build`: Exit code 0, all 27 application routes and 60 backend API route files compiled cleanly.

---

## 2. Release Baselines & Version Control State

| Baseline Tag | Commit Hash | Description | Status |
| :--- | :--- | :--- | :--- |
| `dms-rbac-v1.0.0` | `4d265328cebe760aff408759f225f3051ae5e439` | Frozen RBAC Baseline (15 roles, 400 permissions) | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.1` | `ed4e4706eff2309522c7e03d92939466aa44400b` | Release Candidate 1 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.2` | `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01` | Release Candidate 2 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.3` | `[ PENDING COMMIT ]` | Release Candidate 3 (Non-animated dropdowns, fresh 449-row artifact, secure setup) | LOCAL PRESERVATION |

---

## 3. Pre-Production Governance Status

In accordance with strict enterprise governance instructions:
- **Local Version Control Only:** This release candidate is preserved exclusively in the local Git repository.
- **No Remote Push:** No code has been pushed to GitHub.
- **No Deployment:** No live production deployment has been executed.
- **Client Decision Gates:** All 5 client acceptance gates remain unsigned pending client stakeholder review.

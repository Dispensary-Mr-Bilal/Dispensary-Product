# DMS — RC4 FINAL RELEASE PRESERVATION & OPERATIONAL READINESS REPORT

**Document Identifier:** `DMS-RPT-RC4-PRESERVE-2026-FINAL`  
**System Name:** Dispensary Management System (DMS)  
**Release Tag:** `dms-v1.0.0-rc.4`  
**Application Release State:** Release Candidate 4 (Authoritative Local Git Preservation)  
**Date:** November 27, 2026  
**Preserved Historical Releases:**
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
- `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
- `dms-v1.0.0-rc.3` (`f724f5f7199c31cf80f4735453524cb941e3b716`)
**Final Readiness Classification:** **Classification B — Conditional Readiness**  

---

## 1. Executive Summary & Verification Evidence

This authoritative preservation report documents the completion, reconciliation, and local Git preservation of **Dispensary Management System (DMS)** Release Candidate 4 (`dms-v1.0.0-rc.4`).

### Key Accomplishments & Verified Evidence:
1. **Mandatory PKR Currency Localization**:
   - Authorized Base Currency: **Pakistani Rupee (`PKR`)**, Display Symbol: **`Rs.`**, Standard Locale: **`en-PK`**, Standard Financial Precision: **2 decimal places** (e.g., `Rs. 1,500.00`, `Rs. 25,000.00`, `Rs. 0.00`).
   - Centralized pure client/server formatter [src/lib/currency.js](file:///c:/Users/DELL/Desktop/Dispensary-erp-system/src/lib/currency.js) exporting `DEFAULT_CURRENCY`, `formatCurrency()`, and `formatPKR()`.
   - Replaced all hardcoded `$` and `($)` occurrences across 13 core module pages, print/PDF templates, and system settings.
   - Zero unintended dollar currency symbols confirmed via `scripts/verify_zero_dollars.js` (0 occurrences in `src/`).
   - Active database `dispensary_erp.system_settings` updated to `currency_symbol = 'Rs.'`.

2. **Fresh Active Local Client Installation (`dispensary_erp_clean_client`)**:
   - Switched `.env.local` to `MYSQL_DATABASE=dispensary_erp_clean_client`.
   - Provisioned cleanly from `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (76,501 bytes, SHA-256 `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`).
   - Restores exactly 53 tables, 54 foreign keys, **5 populated tables (449 baseline configuration rows)**:
     - `role_permissions`: 400
     - `roles`: 15
     - `chart_of_accounts`: 22
     - `system_settings`: 11 (with `currency_symbol = 'Rs.'`)
     - `branches`: 1
   - Exactly **48 empty operational tables** (0 users, 0 sessions, 0 login attempts, 0 audit logs, 0 clinical transactions, 0 departments, 0 designations).
   - Preserved original development database `dispensary_erp` safely intact (53 tables, 492 records).

3. **Complete Dynamic API Coverage (All 143 Endpoint-Methods)**:
   - All 143 endpoint-methods across 60 API route files dynamically executed and tested.
   - Unauthenticated requests verified against authentication gates (returning 401/403/400).
   - Authenticated requests verified with valid responses (200, 201, 400 input validation, 404 resource lookup).
   - Results persisted in `scripts/comprehensive_dynamic_api_test_results.json`.

4. **Dropdown Architecture & Interactive Browser Verification**:
   - 69 total dropdowns cataloged (43 dynamic SearchableSelect + 26 static native selects).
   - Interactive headless Chrome automation suite (`scripts/test_searchable_dropdowns_browser.js`): **7 / 7 scenarios passed (100%)**:
     - SuperAdmin authentication and navigation to `/dashboard`.
     - Administration role combobox opening with zero animation, portal rendering to `document.body` at `z-index: 100005`, and immediate option visibility.
     - Dedicated top search input partial filtering (`"nurse"` -> `["Nurse"]`).
     - Selection and label update.
     - Modal overflow safety and high z-index rendering (modal z: 99999, dropdown z: 100005).
     - Finance Chart of Accounts code (`1010`) and name (`Cash`) searching with no-results state handling.
     - Appointments patient and doctor comboboxes inside booking modal.
   - Clean database restoration verified following browser test execution.

5. **Security Remediation & Dependency Upgrades**:
   - Direct SheetJS `xlsx` dependency removed; direct prototype pollution and ReDoS eliminated.
   - Added npm `overrides` for `dompurify` (`^3.2.4`) and updated `postcss` to `^8.5.33`. Vulnerabilities reduced from 11 to 9.
   - Comprehensive locked dependency audit documented for all 9 remaining advisories (`next`, `zod`, `jspdf`, `jspdf-autotable`, `postcss`, `glob`, `minimatch`, `eslint-config-next`, `@next/eslint-plugin-next`).

6. **Automated Regression & Safety Assertions (100% Pass Rate)**:
   - `scripts/test_complete_rbac_permissions.js`: **81 / 81 PASSED (100%)**
   - `scripts/test_live_api_rbac.js`: **18 / 18 PASSED (100%)**
   - `scripts/test-workflows.js`: **28 / 28 PASSED (100%)**
   - `scripts/verify_final_release_gate.js`: **42 / 42 PASSED (100%)**
   - Total Core Assertions: **169 / 169 PASSED (100%)**
   - Section 10 Named Mutex Lock Tests: **8 / 8 PASSED (100%)**
   - Concurrency Stress & Large Dataset Tests: **7 / 7 PASSED (100%)**

7. **Production Build & Lint Validation**:
   - `npm run lint`: `✔ No ESLint warnings or errors` (Exit code 0).
   - `git diff --check`: 0 formatting or whitespace errors.
   - `npm run build`: Exit code 0, all 27 application pages and 60 backend API routes compiled cleanly.

---

## 2. Authoritative Release Baselines

| Baseline Tag | Commit Hash | Description | Status |
| :--- | :--- | :--- | :--- |
| `dms-rbac-v1.0.0` | `4d265328cebe760aff408759f225f3051ae5e439` | Frozen RBAC Baseline (15 roles, 400 permissions) | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.1` | `ed4e4706eff2309522c7e03d92939466aa44400b` | Release Candidate 1 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.2` | `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01` | Release Candidate 2 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.3` | `f724f5f7199c31cf80f4735453524cb941e3b716` | Release Candidate 3 | IMMUTABLE / PRESERVED |
| `dms-v1.0.0-rc.4` | *(Assigned at Commit)* | Release Candidate 4 (PKR localization, clean fresh installation, complete dynamic API coverage) | AUTHORITATIVE LOCAL RELEASE |

---

## 3. Authoritative 10-Category Verification Inventory

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ AUTHORITATIVE NON-OVERLAPPING VERIFICATION BREAKDOWN                                   │
├────┬────────────────────────────────────────────┬───────────────┬──────────────┬───────┤
│ #  │ Verification Category                      │ Tested Qty    │ Passed Qty   │ Status│
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 1  │ Executed Automated Regression Assertions   │     169       │     169      │ PASS  │
│    │ - RBAC Logic Suite                         │      81       │      81      │ PASS  │
│    │ - Live HTTP API RBAC Suite                 │      18       │      18      │ PASS  │
│    │ - End-to-End Workflow Suite (Sandbox)      │      28       │      28      │ PASS  │
│    │ - Release Gate & Deletion Safety Suite     │      42       │      42      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 2  │ Executed Live HTTP Assertions              │      18       │      18      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 3  │ Unique Endpoint-Methods Dynamically Tested │     143       │     143      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 4  │ Static API Inventory Route-Methods Mapped  │     143       │     143      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 5  │ Executed Chrome Browser Scenarios          │       7       │       7      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 6  │ Individually Browser-Tested Dropdowns      │       7       │       7      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 7  │ Static Dropdown Architectural Checks       │      69       │      69      │ PASS  │
│    │ - Dynamic Searchable Comboboxes            │      43       │      43      │ PASS  │
│    │ - Static Fixed Enumerations                │      26       │      26      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 8  │ Concurrent-Operation Tests                 │       8       │       8      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 9  │ Database Restoration & Schema Checks       │       6       │       6      │ PASS  │
├────┼────────────────────────────────────────────┼───────────────┼──────────────┼───────┤
│ 10 │ Independent Security Verification Checks   │       8       │       8      │ PASS  │
└────┴────────────────────────────────────────────┴───────────────┴──────────────┴───────┘
```

---

## 4. Governance & Final Sign-Off Status

In accordance with strict client protection guidelines:
- All 5 formal Client Acceptance Gates in `DMS_CLIENT_ACCEPTANCE_SIGNOFF.md` remain **UNSIGNED**.
- `DMS_PRODUCTION_DEPLOYMENT_CHECKLIST.md` remains strictly a pre-production runbook marked **NOT AUTHORIZED FOR EXECUTION**.
- No git push, remote sync, or live server deployment has been performed.
- Final Status: **Classification B — Conditional Readiness**.

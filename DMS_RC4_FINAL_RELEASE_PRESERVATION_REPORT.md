# DMS — RC4 Final Functional Closure, Security Remediation & Verification Report

**Release Baseline Preserved:** `dms-v1.0.0-rc.4` (`4353959f0266ebf2c47c238bc99018be4474b751`)  
**Historical Tags Preserved:** `dms-rbac-v1.0.0`, `dms-v1.0.0-rc.1`, `dms-v1.0.0-rc.2`, `dms-v1.0.0-rc.3`, `dms-v1.0.0-rc.4`  
**Active Clean Database:** `dispensary_erp_clean_client` (53 tables, 54 FKs, 449 rows, 0 users, `Rs.` / PKR currency — untouched)  
**Git Status:** Uncommitted working-tree changes preserved without creating any unauthorized commit or tag.

---

## 1. SuperAdmin Setup Page (`/setup`) UI Refinement

- **File Modified:** `src/app/setup/page.js` (scoped exclusively to `/setup`)
- **Applied Dimensions & Spacing:**
  - Desktop input height: `36px` (`h-[40px] md:h-[36px]`), Mobile input height: `40px`
  - Input & label font size: `14px` (`text-[14px]`), label medium weight (`font-medium`)
  - Label-to-input spacing: `6px` (`mb-[6px]`)
  - Row vertical spacing: `16px` (`space-y-[16px]`, `gap-[16px]`)
  - Input border radius: `8px` (`rounded-[8px]`)
  - Icons & password visibility toggles: `18px` (`w-[18px] h-[18px]`), vertically centered (`flex items-center justify-center p-1`)
  - Submit button height: `44px` (`h-[44px]`)
  - Token field always rendered (`status?.tokenRequired ?? true`) with `setupConfigured` indicator
- **Browser Verification:** 7/7 assertions passed across desktop, tablet, and mobile viewports (no horizontal overflow, `iconCenterDiff = 0`, `eyeCenterDiff = 0`).

---

## 2. Security Remediation & Runtime Defect Fixes

1. **Setup Endpoint Hardening (`src/app/api/setup/route.js`):**
   - Fail-closed authorization: `POST /api/setup` rejects with `401` when `SETUP_SECRET` / `INITIAL_SETUP_TOKEN` is unset.
   - Constant-time token comparison via `crypto.timingSafeEqual`.
   - In-memory IP failure throttling (10 failed attempts / 15 min -> `429`).
   - Database-scoped MySQL named mutex (`dms_setup_lock_<dbName>`) + `FOR UPDATE` transaction lock preventing concurrent SuperAdmin creation.
2. **RBAC `ONLY_FULL_GROUP_BY` Fix (`src/lib/authorization.js`):**
   - **Defect Found:** `getRolePermissions()` used `GROUP BY module` without aggregate functions on `can_view, can_create, can_edit, can_delete, can_approve`, causing `GET /api/auth/me` to return `500` on MySQL 8 for all 14 non-SuperAdmin canonical roles.
   - **Fix Applied:** Wrapped permission columns in `MAX(...)` (`MAX(can_view) as can_view`, etc.). Verified `200 OK` across all 15 canonical roles.
3. **Pharmacist Financial Ledger Isolation (`src/app/api/reports/route.js`):**
   - Added `Pharmacist` to the clinical/operational role restriction blocking access to `type=financial` general accounting ledger reports (`403 Forbidden`).

---

## 3. Isolated Test Harness & Verification Results

All state-changing tests ran via `scripts/isolated_test_env.js` against ephemeral `dms_iso_*` databases (restored from SHA-256-verified PKR artifact `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`), least-privilege MySQL users (`SELECT/INSERT/UPDATE/DELETE` on own DB only), and isolated Next.js instances (`.next-iso-*`). Both `dispensary_erp_clean_client` and `dispensary_erp` were fingerprinted before and after every suite and confirmed **0 changed tables**.

| Verification Suite | Script | Result | Notes |
|---|---|---|---|
| Setup Security (Real HTTP + Fault Injection) | `scripts/test_setup_security_real.js` | **27/27 passed** | Fail-closed unset secret, timing-safe token checks, lock timeout (`429`), real DB `BEFORE INSERT` trigger rollback (`500`, 0 users, lock released), 5-way concurrency (`1x 201, 4x 403`), `audit_logs` entry, `429` throttling |
| Positive CRUD & Concurrency Lifecycles | `scripts/test_positive_crud_lifecycles.js` | **53/53 POSITIVE_VERIFIED** | Departments, Doctors, Patients (POST/GET/PUT), Appointments (POST/GET/PATCH), Consultations (Doctor POST -> Rx & Invoice), Pharmacy (Medicine, Batch, Dispense + **2-way concurrent dispense with `FOR UPDATE` locking**), Lab (Catalog, Order, sample, results, LabVerifier verify), Billing (Invoice + Payment -> ledger), Finance, HR, Procurement, Operations, Reports, Dashboard |
| Role-Wise Security (15 Canonical Roles) | `scripts/test_role_wise_security.js` | **56/56 passed** | Real `/api/auth/login` + `/api/auth/me` (`200`) for all 15 roles, inactive user rejection (`403`), rogue role (`403`), unauthenticated (`401`), clinical allergy masking for non-clinical roles, consultation write lock, financial/lab report isolation, Admin RBAC lock, HRManager escalation guard |
| Individual Dropdown Browser Verification | `scripts/test_dropdowns_individual_browser.js` | **9/9 passed** (plus **7/7** RC4 modal/page scenarios) | Headless Chrome CDP verification on `/consultations`, `/patients`, `/pharmacy` confirming `z-index: 100005`, top search input, populated options, and click selection |

---

## 4. Dependency Security Audit

- **Baseline (`scripts/baseline_audit_rc4.json`):** 9 vulnerabilities (2 critical, 6 high, 1 moderate).
- **Safe Upgrades Applied (without `--force`):**
  - `next`: `14.2.18` -> `14.2.35` (latest 14.x patch)
  - `zod`: `^3.23.8` -> `^3.25.76` (latest 3.x)
  - `jspdf`: `^2.5.2` -> `^4.2.1` (resolves all jsPDF advisories; confirmed unused in `src/` via `scripts/find_jspdf_usage.js`)
  - `jspdf-autotable`: upgraded to `^5.0.9`
- **Post-Upgrade Audit:** **6 remaining vulnerabilities** (1 moderate, 4 high, 1 critical), all blocked by breaking major-version migrations:
  - `next <=16.3.0-preview.10` (critical/high — requires Next.js 16 major migration with async `cookies()`/`params` across all routes)
  - `zod <4.6.6` (high — requires Zod v4 major migration)
  - `glob` / `minimatch` via `eslint-config-next` (high/moderate — tied to Next 16 `eslint-config-next@16.4.6`)

---

## 5. Final Build, Lint & Diff Hygiene

- `npm run lint`: **Passed** (`✔ No ESLint warnings or errors`, exit 0)
- `npm run build`: **Passed** (`Next.js 14.2.35`, 27 pages + all API routes compiled, exit 0)
- `git diff --check`: **Passed** (exit 0)

---

## 6. Modified Tracked Files

- `next.config.js` (`DMS_DIST_DIR` override for isolated test builds)
- `package.json` & `package-lock.json` (safe dependency upgrades)
- `src/app/setup/page.js` (setup input field dimensions & spacing)
- `src/app/api/setup/route.js` (fail-closed token check, `timingSafeEqual`, rate limiting)
- `src/lib/authorization.js` (`MAX(...)` aggregates in `getRolePermissions` for MySQL 8 `ONLY_FULL_GROUP_BY`)
- `src/app/api/reports/route.js` (Pharmacist blocked from `type=financial` reports)

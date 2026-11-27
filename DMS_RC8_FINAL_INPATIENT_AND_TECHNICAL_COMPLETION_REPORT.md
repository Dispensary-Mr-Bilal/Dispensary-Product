# DMS — RC8 FINAL INPATIENT & TECHNICAL COMPLETION REPORT

**Product:** Dispensary Management System (DMS)  
**Release Tag:** `dms-v1.0.0-rc.8`  
**Previous Authoritative Baseline:** `dms-v1.0.0-rc.7` (`454483de2457e6bd6ee0a24b1ec46329b1b08e36`)  
**Date:** 2026-11-27  
**Active Clean Client Database:** `dispensary_erp_clean_client` (59 tables, 66 FKs, 449 essential configuration rows, 0 users, 0 fake operational records, `Rs.` / PKR)  
**Original Development Database:** `dispensary_erp` (preserved, untouched)  
**Remote Push Status:** Not pushed (`local repository only`)  
**Production Deployment Status:** **Withheld** pending 5 unsigned Client Acceptance Gates & external infrastructure provisioning  

---

## 1. Approved RC8 Modified & Added File Manifest

1. `src/app/api/operations/beds/route.js` — Fixed `currentBeds[0].c` destructuring defect and wrapped `POST /api/operations/beds` in `withTransaction` with `SELECT ... FOR UPDATE` room capacity locking.
2. `src/app/api/operations/admissions/route.js` — Added atomic `action === 'transfer'` (deterministic `FOR UPDATE` bed locking, `bed_assignments` closure & history insert, `PATIENT_TRANSFERRED` audit), added `FOR UPDATE` locking on admission & discharge, and attached `assignments` history in `GET`.
3. `src/app/api/operations/theaters/bookings/route.js` — Fixed `countRows[0]?.cnt` destructuring defect for sequential `OTB-YYYYMM-XXXX` booking numbers.
4. `src/lib/migrations/002_inpatient_invoice_type.sql` — Additive migration extending `invoices.invoice_type` ENUM with `'ipd'` and `invoice_items.item_type` ENUM with `'room_charge','bed_charge'`.
5. `src/app/operations/page.js` — Integrated Patient Transfer action button, Transfer modal (`SearchableSelect` for Destination Room & Destination Available Bed), transfer history display, and `Rs.` currency formatting.
6. `src/app/setup/page.js` & `src/app/login/page.js` — Adjusted responsive layout, spacing, and field heights so forms fit without scrollbars on mobile (`375x667`), tablet (`768x1024`), and desktop (`1280x800`) while preserving exact DMS design, colors, and gradients.
7. `next.config.js` — Added `turbopack: { root: __dirname }` resolving the parent-directory `package-lock.json` warning without duplicate lockfiles.
8. `package.json` & `package-lock.json` — Safely upgraded `react` and `react-dom` to `^19` (`npm audit` = `0` vulnerabilities).
9. `src/proxy.js` (migrated from `src/middleware.js`) — Migrated deprecated `middleware` convention to `proxy(request)`, preserving `jose` JWT verification and `isRoleAuthorizedForRoute` RBAC.
10. Verification & Evidence Scripts: `scripts/test_remaining_12_dropdowns_browser.js`, `scripts/dropdown_remaining_12_results.json`, `scripts/test_inpatient_lifecycle_and_nat20.js`, `scripts/inpatient_lifecycle_nat20_results.json`, `scripts/dedup_dropdown_and_evidence_inventory.js`, `scripts/dropdown_69_deduplicated_inventory.json`.
11. Reconciled Handover Docs: `DMS_RC8_FINAL_INPATIENT_AND_TECHNICAL_COMPLETION_REPORT.md`, `DMS_FINAL_MASTER_COMPLETION_AND_PREPRODUCTION_READINESS_REPORT.md`, `DMS_CLIENT_ACCEPTANCE_SIGNOFF.md`, `DMS_CLIENT_USER_GUIDE.md`, `DMS_CLIENT_ONBOARDING_GUIDE.md`, `DMS_PRODUCTION_DEPLOYMENT_CHECKLIST.md`.

---

## 2. Database Migration, Encrypted Pre-Migration Backup & New RC8 Artifact

- **Encrypted Pre-Migration Backup (`dispensary_erp_clean_client`):** `backups/pre_rc8_migration_clean_client_1795805353281.sql.enc` (`13,842` encrypted bytes, `105,797` plaintext bytes; plaintext SHA-256 `41a8e703d325559878c266ad77b5354b838b1568a9a8e9b10c0d07907647b0ae`, encrypted SHA-256 `bfefe42979f57e27bcc1743b196d840995d86346888366e83276366bb9c54611`; AES-256-GCM decrypted & restored in isolated sandbox = `53` tables).
- **Applied Additive Migrations on `dispensary_erp_clean_client`:** `src/lib/migrations/001_inpatient_hospital_operations.sql` + `src/lib/migrations/002_inpatient_invoice_type.sql`.
  - **Resulting Schema:** **59 tables**, **66 foreign keys**, **449 essential baseline rows** (`role_permissions`: 400, `roles`: 15, `chart_of_accounts`: 22, `system_settings`: 11 with `Rs.`, `branches`: 1), **0 users**, **0 operational/inpatient records**.
- **Preserved Historical 53-Table PKR Artifact:** `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (SHA-256 `03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877`, unchanged).
- **New Complete 59-Table RC8 PKR Initialization Artifact:** `backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql` (`112,392` bytes, SHA-256 `30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb`, isolated restore verified = `59` tables, `66` foreign keys, `449` baseline rows, `0` users).

---

## 3. Complete Verification Evidence

| Suite / Check | Result | Exit Code |
|---|---|---:|
| `npm audit --json` & `npm audit --omit=dev --json` | **0 vulnerabilities** (`next@16.4.6`, `react@^19`, `react-dom@^19`, `zod@4.6.7`, `eslint@9.39.5`, `jspdf@4.2.1`) | `0` |
| `npm run lint` & `npm run build` | **0 lint errors**, **25/25 static + 60 API + Proxy (Middleware)** | `0` |
| Inpatient Lifecycle, Transfer, Theater & `NAT-20` + Setup/Login UI (`scripts/test_inpatient_lifecycle_and_nat20.js`) | **28/28 passed** (Migration 59 tbls, Bed API + concurrent cap, Admission + dup + concurrent bed, Transfer + same-bed + history, Theater booking + 409 conflict, `NAT-20` UI→DB `Recovered` + `'ipd'` invoice `Rs. 3,000.00` + payment, Setup/Login 0-scrollbar fit on mobile/tablet/desktop) | `0` |
| Deduplicated Dropdown Inventory (`scripts/dedup_dropdown_and_evidence_inventory.js`) | **71/71 unique controls verified** (`45` `SearchableSelect`, `26` native `<select>`) | `0` |
| Role-Wise Security (`scripts/test_role_wise_security.js`) | **62/62 passed** (with `src/proxy.js` & React 19) | `0` |
| RBAC Baseline Matrix (`scripts/test_complete_rbac_permissions.js`) | **81/81 passed** | `0` |
| Setup Security (`scripts/test_setup_security_real.js`) | **27/27 passed** | `0` |
| Password Recovery Isolated (`scripts/test_password_recovery_isolated.js`) | **17/17 passed** | `0` |
| Extended Concurrency (`scripts/test_concurrency_extended.js`) | **12/12 passed** | `0` |
| Remaining API CRUD & Multi-Worker Setup (`scripts/test_remaining_api_crud.js`) | **38/38 passed** | `0` |
| End-to-End Workflows (`scripts/test-workflows.js`) | **28/28 passed** | `0` |
| Large Dataset Search (`scripts/test_large_dataset_dropdown.js`) | **PASS** (`4.646ms` for 1,000 records + 500 DB) | `0` |
| PDF & Print Smoke (`scripts/test_pdf_smoke.js`) | **13/13 passed** (`%PDF-` 4,564-byte PKR buffer) | `0` |
| Zero Dollar Currency (`scripts/verify_zero_dollars.js`) | **0 unintended `$`** | `0` |
| Encrypted Backup Self-Test (`scripts/backup_encrypted.js`) | **PASS** (AES-256-GCM, SHA-256 match, isolated restore) | `0` |

**Locally Executable Technical Completion:** **11 / 11 = 100.0%** (`REQ-01`–`REQ-11`, including complete Inpatient/IPD admission, transfer, discharge, `'ipd'` billing, `NAT-20`, theater scheduling, React 19, `src/proxy.js`, Turbopack root, and responsive Setup/Login pages).  
**External Infrastructure & Client Acceptance:** **Pending** (`0/5` gates signed; external hosting, DNS, TLS, SMTP, off-site backup storage, and live monitoring remain external prerequisites).

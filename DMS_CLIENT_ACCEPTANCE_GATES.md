# DMS -- Five Formal Client Acceptance Gates

**Document ID:** DMS-ACCEPT-GATES-2026-012-RC12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Application:** Dispensary Management System (DMS) v1.0.0 Release Candidate 12
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727`
**Revision Date:** November 29, 2026
**Status:** ALL GATES PENDING FORMAL CLIENT ACCEPTANCE

> [!IMPORTANT]
> No acceptance gate has been signed. All gates remain PENDING.
> Production deployment is prohibited until Gate 5 is formally signed by the authorized client Project Sponsor.
> Do not fabricate, pre-fill, or assume any acceptance.

---

## Gate 1 -- Functional & Technical ERP Acceptance

**Gate ID:** GATE-1-FUNC-RC12
**Responsible Signatory:** Hospital Director / IT Lead

### Scope
Functional verification of all 24 approved operational modules, frontend workflows, backend API integration, database integrity, PDF report generation, and printing.

### Acceptance Criteria
| # | Criterion | Evidence Available | Status |
|:-:|:----------|:------------------:|:------:|
| 1 | All 69 API route files operational | test_role_wise_security.js (62/62 PASS) | PREPARED |
| 2 | All 85 dropdown controls functional | test_dropdowns_individual_browser.js (59/59 PASS) | PREPARED |
| 3 | Patient registration, search, MRN uniqueness | test_positive_crud_lifecycles.js (53/53 PASS) | PREPARED |
| 4 | Appointment scheduling and queue management | API CRUD suite PASS | PREPARED |
| 5 | Clinical consultations, prescriptions, lab orders | test_inpatient_lifecycle_and_nat20.js (28/28 PASS) | PREPARED |
| 6 | Laboratory: order, result entry, verification, PDF | test_pdf_smoke.js (13/13 PASS) | PREPARED |
| 7 | Pharmacy: dispensing, COGS, batch FEFO | CRUD lifecycle suite PASS | PREPARED |
| 8 | IPD: admission, transfer, discharge, theater | test_inpatient_lifecycle_and_nat20.js (28/28 PASS) | PREPARED |
| 9 | Procurement: PO, GRN, supplier payment | CRUD lifecycle suite PASS | PREPARED |
| 10 | Billing: invoice, payment, advance, refund | test_enterprise_financial_integration.js (6/6 PASS) | PREPARED |
| 11 | HR: employees, payroll, attendance | CRUD lifecycle suite PASS | PREPARED |
| 12 | Finance: journal, GL, statements, reconciliation | test_rc11_financial_browser.js (9/9 PASS) | PREPARED |
| 13 | Administration: users, roles, audit logs | test_rc12_final_guards.js (11/11 PASS) | PREPARED |
| 14 | Dashboard and reporting | Smoke test PASS | PREPARED |
| 15 | PDF generation: invoices, lab reports, prescriptions | test_pdf_smoke.js (13/13 PASS) | PREPARED |
| 16 | Currency display: PKR / Rs. throughout | Verified in source | PREPARED |
| 17 | Database integrity: 75 tables, 83 FKs, 458 config rows | test_rc12_final_guards.js G2 PASS | PREPARED |

### Outstanding Findings
None confirmed from automated testing. Browser UAT session required for visual and workflow verification.

### Decision
- [ ] ACCEPTED -- All criteria satisfied
- [ ] ACCEPTED WITH CONDITIONS -- Conditions: _______________________________________________
- [ ] REJECTED -- Findings: _______________________________________________

**Authorized Signatory:** _________________________________ **Title:** _______________________

**Signature:** _________________________________ **Date:** ______________

---

## Gate 2 -- Clinical EMR & Patient Safety Acceptance

**Gate ID:** GATE-2-CLINICAL-RC12
**Responsible Signatory:** Medical Director / Lead Clinician

### Scope
Clinical workflow verification including patient safety controls, prescription accuracy, allergy visibility, laboratory authorization, inpatient lifecycle, transfer safety, and discharge integrity.

### Acceptance Criteria
| # | Criterion | Evidence Available | Status |
|:-:|:----------|:------------------:|:------:|
| 1 | Allergy and chronic condition visibility in consultation | Source verified | PREPARED |
| 2 | Prescription generation with medicine selection | test_inpatient_lifecycle_and_nat20.js PASS | PREPARED |
| 3 | Laboratory order authorization (Doctor role required) | test_role_wise_security.js (62/62) | PREPARED |
| 4 | Lab result entry by LabTechnician only | RBAC suite PASS | PREPARED |
| 5 | Lab result verification by LabAdmin/LabVerifier only | RBAC suite PASS | PREPARED |
| 6 | Clinical record lock after verification | Source verified | PREPARED |
| 7 | Authorized clinical amendment with audit log | RBAC suite PASS | PREPARED |
| 8 | IPD admission with bed availability check | test_inpatient_lifecycle_and_nat20.js PASS | PREPARED |
| 9 | Patient transfer with bed release | test_inpatient_lifecycle_and_nat20.js PASS | PREPARED |
| 10 | IPD discharge with final billing | test_inpatient_lifecycle_and_nat20.js PASS | PREPARED |
| 11 | Operation theater booking conflict prevention | NAT-20 test PASS | PREPARED |
| 12 | Doctor cannot access billing/finance modules | test_role_wise_security.js PASS | PREPARED |
| 13 | Patient card and label printing | test_pdf_smoke.js PASS | PREPARED |

### Outstanding Findings
Requires medical director review in browser UAT session against actual clinical workflows.

### Decision
- [ ] ACCEPTED
- [ ] ACCEPTED WITH CONDITIONS -- Conditions: _______________________________________________
- [ ] REJECTED -- Findings: _______________________________________________

**Authorized Signatory:** _________________________________ **Title:** _______________________

**Signature:** _________________________________ **Date:** ______________

---

## Gate 3 -- Financial Accounting & Billing Acceptance

**Gate ID:** GATE-3-FINANCE-RC12
**Responsible Signatory:** Chartered Accountant (Client-appointed)

### Scope
Formal accountant review of all implemented accounting policies, Chart of Accounts, automated journal posting, reconciliation configuration, billing accuracy, tax framework, inventory valuation, and financial statements.

> [!IMPORTANT]
> Gate 3 cannot be signed until all 12 accountant decisions in `DMS_ACCOUNTANT_DECISION_REGISTER.md` are resolved and recorded.

### Acceptance Criteria
| # | Criterion | Current Status |
|:-:|:----------|:--------------:|
| 1 | Chart of Accounts (31 accounts) reviewed and approved | PENDING ACCOUNTANT DECISION 1 |
| 2 | Account 3020 confirmed as Retained Earnings (not Opening Balance Equity) | VERIFIED IN SOURCE -- Pending accountant sign-off |
| 3 | Account 1050 reconciliation treatment decided | PENDING ACCOUNTANT DECISION 2 |
| 4 | Tax code rates and exemptions configured | PENDING ACCOUNTANT DECISION 3 |
| 5 | Opening balances entered and verified | PENDING ACCOUNTANT DECISION 4 |
| 6 | Depreciation policy configured | PENDING ACCOUNTANT DECISION 5 |
| 7 | Bad debt provision policy configured | PENDING ACCOUNTANT DECISION 6 |
| 8 | Payroll accrual cadence established | PENDING ACCOUNTANT DECISION 7 |
| 9 | Financial period schedule established and first period opened | PENDING ACCOUNTANT DECISION 8 |
| 10 | Inventory valuation: FEFO perpetual COGS confirmed | PENDING ACCOUNTANT DECISION 9 |
| 11 | Retained Earnings opening balance posted | PENDING ACCOUNTANT DECISION 10 |
| 12 | Supplier credit terms policy established | PENDING ACCOUNTANT DECISION 11 |
| 13 | Advance refund method policy confirmed | PENDING ACCOUNTANT DECISION 12 |
| 14 | All 11 reconciliation areas reviewed | PENDING -- Fresh install shows NOT_RECONCILED (normal for zero-transaction DB) |
| 15 | Automated journal posting matrix reviewed (no duplicate manual posting) | PREPARED -- See DMS_FINANCIAL_ACCOUNTING_GUIDE.md |
| 16 | Journal immutability confirmed | VERIFIED -- DELETE returns 403 |
| 17 | Billing, invoice, payment, advance, refund workflows verified | test_enterprise_financial_integration.js (6/6 PASS) |
| 18 | Financial statements accessible | VERIFIED |
| 19 | Reconciliation APPROVED_NOT_APPLICABLE requires Accountant role | test_rc12_final_guards.js G7 PASS |

### Decision
- [ ] ACCEPTED -- All 12 decisions resolved, all criteria satisfied
- [ ] ACCEPTED WITH CONDITIONS -- Conditions: _______________________________________________
- [ ] REJECTED -- Findings: _______________________________________________

**Authorized Chartered Accountant:** _________________________________ **License No.:** _______

**Signature:** _________________________________ **Date:** ______________

---

## Gate 4 -- Security, Infrastructure & Data Privacy Acceptance

**Gate ID:** GATE-4-SECURITY-RC12
**Responsible Signatory:** Hospital Director / IT Security Lead

### Scope
Production security verification, authentication controls, RBAC enforcement, data privacy controls, backup restoration, monitoring configuration, and infrastructure readiness.

### Acceptance Criteria
| # | Criterion | Evidence Available | Status |
|:-:|:----------|:------------------:|:------:|
| 1 | JWT authentication with HTTP-only cookies | RBAC suite (62/62 PASS) | PREPARED |
| 2 | RBAC matrix: 15 roles, 400 permissions, 14 modules | test_rc12_final_guards.js PASS | PREPARED |
| 3 | Finance approve permission required for tax/reconciliation | test_rc12_final_guards.js G5-G9 PASS | PREPARED |
| 4 | SMTP mandatory TLS in production | test_rc9_security_edge_cases.js (3/3 PASS) | PREPARED |
| 5 | /setup endpoint locks after initialization | test_role_wise_security.js PASS | PREPARED |
| 6 | Setup rate limiting | Verified in source | PREPARED |
| 7 | Concurrent setup mutex (single SuperAdmin only) | test_role_wise_security.js PASS | PREPARED |
| 8 | ALLOW_DEV_RESET_TOKEN=false enforced in production | Source verified | PREPARED |
| 9 | Encrypted backup (AES-256-GCM) | backup_encrypted.js self-test PASS | PREPARED |
| 10 | Protected database denylist (no test writes to production DBs) | test_rc12_final_guards.js G11 PASS | PREPARED |
| 11 | Audit logging for sensitive operations | RBAC suite PASS | PREPARED |
| 12 | MySQL restricted to 127.0.0.1 | deploy/nginx-dms.conf, install script | PREPARED |
| 13 | Firewall configured (22, 80, 443 only) | deploy/install-ubuntu.sh | PREPARED |
| 14 | TLS 1.3 with security headers | deploy/nginx-dms.conf | PREPARED |
| 15 | Zero production vulnerabilities (npm audit --omit=dev) | npm audit PASS | PREPARED |
| 16 | SSH key-only authentication | deploy/install-ubuntu.sh | PREPARED |
| 17 | .env.production permissions: chmod 600 | deploy/install-ubuntu.sh | PREPARED |
| 18 | VPS provisioned and hardened | PENDING EXTERNAL RESOURCE |
| 19 | HTTPS certificate installed and verified | PENDING EXTERNAL RESOURCE |
| 20 | Off-site backup replication verified | PENDING EXTERNAL RESOURCE |
| 21 | Monitoring and alerting configured | PENDING EXTERNAL RESOURCE |
| 22 | Authorized penetration test completed | PENDING CLIENT AUTHORIZATION |

### Outstanding Findings
Items 18-22 require external infrastructure resources. Gate 4 cannot be signed until all items are VERIFIED.

### Decision
- [ ] ACCEPTED -- All criteria satisfied including infrastructure verification
- [ ] ACCEPTED WITH CONDITIONS -- Conditions: _______________________________________________
- [ ] REJECTED -- Findings: _______________________________________________

**Authorized Signatory:** _________________________________ **Title:** _______________________

**Signature:** _________________________________ **Date:** ______________

---

## Gate 5 -- Production Deployment Authorization

**Gate ID:** GATE-5-DEPLOY-RC12
**Responsible Signatory:** Client Project Sponsor (Executive Authority)

### Scope
Final executive authorization to deploy the Dispensary Management System to the authorized production environment and begin live clinical and financial operations.

> [!CAUTION]
> Gate 5 is an irreversible production authorization. The Project Sponsor must confirm that:
> - Gates 1 through 4 are all formally signed.
> - All 12 accountant decisions are resolved.
> - The production server is provisioned and hardened.
> - The clean RC12 database artifact has been verified on the production server.
> - All staff training has been completed.
> - The clinical team is prepared for go-live.
> - Data privacy requirements are met.

### Prerequisites (All Must Be ACCEPTED Before Signing Gate 5)
| Prerequisite | Status |
|:-------------|:------:|
| Gate 1: Functional & Technical ERP Acceptance | PENDING |
| Gate 2: Clinical EMR & Patient Safety Acceptance | PENDING |
| Gate 3: Financial Accounting & Billing Acceptance | PENDING |
| Gate 4: Security, Infrastructure & Data Privacy Acceptance | PENDING |
| All 12 Accountant Decisions Resolved | PENDING |
| Production VPS Provisioned | PENDING |
| HTTPS Certificate Active | PENDING |
| Staff Training Completed | PENDING |
| Client UAT Completed | PENDING |

### Decision
- [ ] AUTHORIZED -- All prerequisites satisfied. Authorized to deploy to production.
- [ ] DEFERRED -- Reason: _______________________________________________
- [ ] REJECTED -- Reason: _______________________________________________

**Authorized Project Sponsor:** _________________________________ **Title:** _______________________

**Organization:** _________________________________

**Signature:** _________________________________ **Date:** ______________

---

## Document Sign-Off

**Prepared By:** Blank Slate Technology Pvt. Ltd.
**Preparation Date:** November 29, 2026
**Document Status:** PRE-ACCEPTANCE -- All 5 Gates Pending

> This document does not constitute acceptance. All gates remain unsigned.
> Production deployment is not authorized until Gate 5 is formally executed.

# DMS — Final Functional ERP UAT Acceptance Matrix

**Document ID:** DMS-UAT-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727` (Post-tag docs: `6b9f627`)
**Revision Date:** November 29, 2026
**UAT Status:** `[X] PENDING SCHEDULING & CLIENT EXECUTION`

> [!IMPORTANT]
> Automated test results listed under *Test Evidence* reflect isolated `dms_iso_*` execution against RC12. They do NOT replace client User Acceptance Testing (UAT). All *Actual Result* and *Client Acceptance* fields remain pending genuine client testing.

---

## 1. Patient Management

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 1.1 | Patient registration | Receptionist, Admin, SuperAdmin | Patient created with unique MRN; audit logged | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` (53/53) | `[ ] PENDING` |
| 1.2 | Unique patient ID (MRN) | System / Receptionist | Sequential unique MRN assigned; duplicates blocked | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 1.3 | Duplicate patient detection | Receptionist, Admin | Matching phone/CNIC flagged; merge tool available | `[ ] To be verified during UAT session` | `patient_merges` API verified | `[ ] PENDING` |
| 1.4 | Patient search and filters | Receptionist, Doctor, Nurse, Cashier | Fast SearchableSelect & table filtering by MRN/name/phone | `[ ] To be verified during UAT session` | `test_dropdowns_individual_browser.js` (59/59) | `[ ] PENDING` |
| 1.5 | Medical history recording | Doctor, Nurse | History saved and visible in patient profile | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 1.6 | Allergies & chronic conditions | Doctor, Nurse | Allergies highlighted prominently during consultation | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 1.7 | Vitals entry | Nurse, Doctor | BP, pulse, temp, weight recorded with timestamp | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 1.8 | Visit history | Doctor, Nurse, Receptionist | Chronological OPD/IPD encounters displayed | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 1.9 | Emergency contacts | Receptionist, Admin | Emergency contact name/relation/phone persisted | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 1.10 | Patient card & label PDF | Receptionist, Admin | Printable PKR/DMS branded patient card generated | `[ ] To be verified during UAT session` | `test_pdf_smoke.js` (13/13) | `[ ] PENDING` |

---

## 2. Reception & Appointments

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 2.1 | Appointment scheduling | Receptionist, Admin | Appointment booked for doctor & date/slot | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 2.2 | Appointment status updates | Receptionist, Doctor, Nurse | Status transitions (Scheduled -> Checked-In -> Completed) | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 2.3 | Queue generation | Receptionist | Token/queue number issued in `queues` table | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` (38/38) | `[ ] PENDING` |
| 2.4 | Doctor assignment | Receptionist, Admin | Patient routed to selected doctor's roster | `[ ] To be verified during UAT session` | `test_dropdowns_individual_browser.js` | `[ ] PENDING` |
| 2.5 | Patient check-in | Receptionist | Arrival recorded and patient enters doctor queue | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |

---

## 3. Clinical Management

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 3.1 | Doctor consultation | Doctor | Consultation record created linked to patient & visit | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 3.2 | Clinical notes | Doctor, Nurse | Chief complaint, exam findings saved | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 3.3 | Diagnosis entry | Doctor | Diagnosis recorded on consultation | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 3.4 | Prescription generation | Doctor | Rx items created from medicine master; printable | `[ ] To be verified during UAT session` | `test_pdf_smoke.js` (13/13) | `[ ] PENDING` |
| 3.5 | Laboratory orders | Doctor | Lab order created for selected catalog tests | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 3.6 | Authorized clinical amendments | Doctor, MedicalDirector | Amendment logged in audit trail | `[ ] To be verified during UAT session` | `test_role_wise_security.js` (62/62) | `[ ] PENDING` |
| 3.7 | Clinical record protection | Non-clinical roles blocked | Cashier/Accountant/Receptionist denied clinical write (`403`) | `[ ] To be verified during UAT session` | `test_role_wise_security.js` (62/62) | `[ ] PENDING` |

---

## 4. Laboratory

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 4.1 | Test catalog management | LabAdmin, SuperAdmin | Tests, units, reference ranges, fees (PKR) maintained | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` (38/38) | `[ ] PENDING` |
| 4.2 | Test ordering | Doctor, LabAdmin | Order queued for lab processing | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 4.3 | Sample processing | LabTechnician, LabAdmin | Sample status updated to In-Progress / Collected | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 4.4 | Result entry | LabTechnician, LabAdmin | Numeric/text results saved with abnormal flags | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 4.5 | Authorized verification | LabVerifier, SuperAdmin (Pathologist) | LabTechnician & LabAdmin (`laboratory:VCE`) cannot verify (`403`); LabVerifier (`laboratory:VCEA`) approves | `[ ] To be verified during UAT session` | `test_role_wise_security.js` (62/62) | `[ ] PENDING` |
| 4.6 | Report release | LabVerifier, SuperAdmin | Verified report released for clinical & patient view | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 4.7 | Lab report PDF printing | LabAdmin, LabTechnician, Receptionist | Branded PDF report generated accurately | `[ ] To be verified during UAT session` | `test_pdf_smoke.js` (13/13) | `[ ] PENDING` |

---

## 5. Pharmacy

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 5.1 | Medicine master catalog | Pharmacist, InventoryManager | Medicines created/updated with unit & category | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 5.2 | Batch inventory tracking | Pharmacist, InventoryManager | Batches tracked with batch_no, expiry_date, cost, qty | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 5.3 | Expiry management | Pharmacist, InventoryManager | Expired batches blocked from dispensing; alerts visible | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 5.4 | FEFO dispensing | Pharmacist | Earliest-expiring valid batch deducted first | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` (6/6) | `[ ] PENDING` |
| 5.5 | Stock ledger | Pharmacist, InventoryManager, Auditor | Every in/out movement logged in `stock_ledger` | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 5.6 | Inventory adjustments | Pharmacist, InventoryManager | Damaged/expired stock adjusted with reason | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 5.7 | Returns & write-offs | Pharmacist, Accountant | Write-off posts `Dr 5080 / Cr 1040` automatically | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 5.8 | Perpetual COGS posting | System (automatic) | Dispensing posts `Dr 5010 / Cr 1040` accurately | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |

---

## 6. Hospital Operations (IPD & Theater)

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 6.1 | Room setup | Admin, SuperAdmin | Rooms configured by ward/type/rate (PKR) | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` (28/28) | `[ ] PENDING` |
| 6.2 | Bed setup & availability | Admin, Nurse | Beds linked to rooms with occupancy status | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` | `[ ] PENDING` |
| 6.3 | Patient admission | Doctor, Receptionist, Nurse | Admission created; bed marked Occupied | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` | `[ ] PENDING` |
| 6.4 | Patient bed/room transfer | Nurse, Doctor | Old bed released, new bed occupied atomically | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` | `[ ] PENDING` |
| 6.5 | Patient discharge | Doctor, Receptionist | Admission closed, bed freed, discharge summary ready | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` | `[ ] PENDING` |
| 6.6 | IPD consolidated billing | Cashier, Receptionist, Accountant | Room/OT/consumable/consult charges posted to `4050`/`4060` | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` | `[ ] PENDING` |
| 6.7 | Operation theater scheduling | Doctor, Nurse, Admin | OT booking created for room, surgeon, time window | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` | `[ ] PENDING` |
| 6.8 | Theater conflict prevention | System (NAT-20) | Overlapping OT booking rejected with conflict error | `[ ] To be verified during UAT session` | `test_inpatient_lifecycle_and_nat20.js` (NAT-20) | `[ ] PENDING` |

---

## 7. Procurement

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 7.1 | Supplier management | InventoryManager, Accountant | Suppliers created with contact & opening balance | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` (38/38) | `[ ] PENDING` |
| 7.2 | Purchase order creation | InventoryManager | PO created with line items & expected cost | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 7.3 | Goods Received Note (GRN) | InventoryManager, Pharmacist | Stock batches added; GL posts `Dr 1040 / Cr 2010` | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 7.4 | Supplier balances | InventoryManager, Accountant | Outstanding payable matches GRNs minus payments | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 7.5 | Supplier payment settlement | Accountant | Payment allocates to GRN/PO; posts `Dr 2010 / Cr 1010|1020` | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 7.6 | Payment vouchers | Accountant | Printable payment voucher generated | `[ ] To be verified during UAT session` | `test_pdf_smoke.js` | `[ ] PENDING` |

---

## 8. Billing

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 8.1 | Invoice generation | Cashier, Receptionist | Invoice created; GL posts `Dr 1030 / Cr 4010..4040` | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 8.2 | Consolidated billing | Cashier, Receptionist | Multi-service invoice allocates each line to right revenue | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 8.3 | Partial & full payments | Cashier, Accountant | Payment reduces AR (`Dr 1010|1020 / Cr 1030`) | `[ ] To be verified during UAT session` | `test_concurrency_extended.js` (12/12) | `[ ] PENDING` |
| 8.4 | Patient advances | Cashier, Receptionist | Advance collected (`Dr 1010|1020 / Cr 2040`) | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 8.5 | Advance applications | Cashier, Accountant | Advance applied to invoice (`Dr 2040 / Cr 1030`) | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 8.6 | Patient advance refunds | Accountant, Cashier | Refund row in `patient_advance_refunds` with actual method | `[ ] To be verified during UAT session` | `test_rc11_financial_browser.js` (9/9) | `[ ] PENDING` |
| 8.7 | Credit notes | Accountant | Credit note reverses revenue/AR accurately | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 8.8 | Receipt PDF printing | Cashier, Receptionist | Branded PKR receipt printed | `[ ] To be verified during UAT session` | `test_pdf_smoke.js` (13/13) | `[ ] PENDING` |

---

## 9. Finance

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 9.1 | Chart of Accounts | Accountant, Auditor (view) | 31 accounts displayed with PKR balances | `[ ] To be verified during UAT session` | `test_rc11_financial_browser.js` (9/9) | `[ ] PENDING` |
| 9.2 | General Ledger | Accountant, Auditor | Drill-down ledger by account & date range | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 9.3 | Manual journal entries | Accountant | Balanced `Dr = Cr` entry posted; immutable (`DELETE 403`) | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 9.4 | Journal reversals | Accountant | `PATCH /api/finance/journals` creates reversing entry | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 9.5 | Expenses | Accountant | Expense recorded (`Dr 5030..5070 / Cr 1010|1020`) | `[ ] To be verified during UAT session` | `test_rc11_financial_browser.js` | `[ ] PENDING` |
| 9.6 | Financial statements | Accountant, Auditor | Trial Balance, Income Statement, Balance Sheet balanced | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 9.7 | Opening balances | Accountant | Balanced opening balances posted to open period | `[ ] To be verified during UAT session` | `test_rc11_financial_browser.js` | `[ ] PENDING` |
| 9.8 | Financial periods | Accountant | Periods opened/closed; closed period blocks posting | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 9.9 | Tax configuration | Accountant (`finance:approve`) | Inactive by default; activation restricted & audited | `[ ] To be verified during UAT session` | `test_rc12_final_guards.js` (11/11) | `[ ] PENDING` |
| 9.10 | Cash & bank transfers | Accountant | Insufficient-funds check, row lock, idempotency enforced | `[ ] To be verified during UAT session` | `test_rc11_financial_browser.js` | `[ ] PENDING` |
| 9.11 | Bank reconciliation | Accountant | Statement vs. GL matching in `bank_reconciliations` | `[ ] To be verified during UAT session` | `test_rc11_financial_browser.js` | `[ ] PENDING` |
| 9.12 | 11-Area reconciliation | Accountant (`finance:approve`) | Separate counts; `1050` `NOT_CONFIGURED`; N/A audited | `[ ] To be verified during UAT session` | `test_rc12_final_guards.js` (11/11) | `[ ] PENDING` |

---

## 10. HR & Assets

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 10.1 | Employee records | HRManager, Admin | Employee created with dept, designation, salary | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` (38/38) | `[ ] PENDING` |
| 10.2 | Designations & departments | HRManager, Admin | Organizational hierarchy maintained | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` | `[ ] PENDING` |
| 10.3 | Attendance & leaves | HRManager, Admin | Daily attendance and leave requests tracked | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` | `[ ] PENDING` |
| 10.4 | Payroll accrual & settlement | HRManager, Accountant | Payroll posts `Dr 5020 / Cr 2020 & 2050` then settles | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 10.5 | Asset registration | Accountant, InventoryManager, Admin | Fixed asset capitalized (`1510`/`1520`) | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` | `[ ] PENDING` |
| 10.6 | Asset depreciation | Accountant | Depreciation run posts `Dr 5050 / Cr 1590` | `[ ] To be verified during UAT session` | `test_enterprise_financial_integration.js` | `[ ] PENDING` |
| 10.7 | Asset maintenance | InventoryManager, Admin | Maintenance log recorded in `asset_maintenances` | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` | `[ ] PENDING` |

---

## 11. Administration, Reporting & CRM (Implemented Scope)

| # | Business Workflow | Authorized Role(s) | Expected Result | Actual Result | Test Evidence | Client Acceptance |
|:-:|:------------------|:-------------------|:----------------|:--------------|:--------------|:-----------------:|
| 11.1 | Users & role assignment | SuperAdmin, Admin | Users created with canonical roles; no default admin | `[ ] To be verified during UAT session` | `test_role_wise_security.js` (62/62) | `[ ] PENDING` |
| 11.2 | Role permissions matrix | SuperAdmin | 15 roles x 400 permission records enforced | `[ ] To be verified during UAT session` | `test_role_wise_security.js` | `[ ] PENDING` |
| 11.3 | Branch & org settings | SuperAdmin, Admin | Facility name, branch details, logo configured | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` | `[ ] PENDING` |
| 11.4 | Audit logs | SuperAdmin, Auditor | Immutable audit trail of sensitive actions | `[ ] To be verified during UAT session` | `test_rc12_final_guards.js` | `[ ] PENDING` |
| 11.5 | Dashboard & reports | Authorized roles | Live operational KPIs & PKR summaries | `[ ] To be verified during UAT session` | `test_positive_crud_lifecycles.js` | `[ ] PENDING` |
| 11.6 | CRM & complaints (implemented scope) | Receptionist, Admin | Complaints/feedbacks/communications logged in `crm_*` | `[ ] To be verified during UAT session` | `test_remaining_api_crud.js` | `[ ] PENDING` |

---

## Overall UAT Acceptance Sign-Off

| Field | Value |
|:------|:------|
| **UAT Environment** | `[ ] Isolated Staging / UAT Database` |
| **Overall UAT Decision** | `[ ] ACCEPTED` \| `[ ] ACCEPTED WITH CONDITIONS` \| `[X] PENDING` |
| **Hospital Director (Name & Signature)** | ___________________________________ Date: ______________ |
| **Client IT Lead (Name & Signature)** | ___________________________________ Date: ______________ |

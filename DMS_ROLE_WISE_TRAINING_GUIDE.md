# DMS — Role-Wise Training Guide (15 Canonical Roles)

**Document ID:** DMS-TRN-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Revision Date:** November 29, 2026
**Training Delivery Status:** `[X] PENDING SCHEDULING & DELIVERY`

> [!IMPORTANT]
> **Training Environment Rule:** All staff training MUST be conducted on an isolated training database (`dms_iso_training_*`) — NEVER against the production database or the clean RC12 initialization database (`dispensary_erp_rc12_clean_client`). No training has been delivered yet; all delivery sign-offs at the end of this document remain PENDING.

---

## Standard Login & Security Baseline (All 15 Roles)

- **Login Instructions:** Open the approved DMS HTTPS URL, navigate to `/login`, enter your individual username/email and password, and click **Sign In**.
- **Security Responsibilities (All Roles):**
  - Never share your password or leave an unlocked terminal unattended.
  - Always click **Logout** at the end of your shift.
  - Use **Forgot Password** (`/forgot-password`) to reset forgotten credentials via your registered email.
  - Report any suspected unauthorized access immediately to the Administrator.

---

## 1. SuperAdmin
- **Accessible Modules:** All 24 modules, `/setup` (first-time only), Users, Roles & Permissions, Branches, Organization Settings, Audit Logs, Finance (including `finance:approve`).
- **Authorized Responsibilities:** Initial system bootstrap, creating Admin/staff accounts, maintaining role permissions, overseeing system governance.
- **Daily Workflows:** 1. Review audit logs for anomalies. 2. Provision/deactivate user accounts. 3. Approve structural branch or role permission changes.
- **Common Errors:** Attempting to delete a user who has historical transactions (use **Deactivate** instead).
- **Approval Requirements:** Executive authorization for role permission changes or financial policy overrides.
- **Prohibited Actions:** Sharing SuperAdmin credentials; creating shared/generic user accounts; bypassing audit controls.
- **Reporting Responsibilities:** System access and audit log reviews.

## 2. Admin
- **Accessible Modules:** Dashboard, Patients, Appointments, Settings (Users, Roles view, Branches, Organization), Reports, CRM.
- **Authorized Responsibilities:** Day-to-day user administration, branch configuration, master data oversight, operational reporting.
- **Daily Workflows:** 1. Onboard new staff users. 2. Verify branch & roster schedules. 3. Review daily operational dashboard and CRM complaints.
- **Common Errors:** Expecting `Admin` to approve tax codes or reconciliation exclusions (`finance:approve` is restricted to `Accountant` / `SuperAdmin`).
- **Approval Requirements:** Accountant sign-off for financial configuration; MedicalDirector for clinical policy changes.
- **Prohibited Actions:** Approving tax rates, posting/reversing accounting journals, altering verified clinical/lab results.
- **Reporting Responsibilities:** Daily operational summary, staff access reports.

## 3. Accountant
- **Accessible Modules:** Finance (COA, General Ledger, Journals, Reversals, Expenses, Financial Statements, Opening Balances, Financial Periods, Tax Configuration, Fund Transfers, Bank Reconciliation, 11-Area Reconciliation), Billing (view/refunds/credit notes), Procurement (supplier payments), Payroll settlement.
- **Authorized Responsibilities:** Period management, opening balances, tax activation, reconciliation verification, supplier/payroll settlements, financial statement review.
- **Daily Workflows:** 1. Verify active financial period. 2. Review automated journals from billing/pharmacy/procurement. 3. Record expenses, fund transfers, supplier payments, and advance refunds (selecting exact Cash/Bank method). 4. Reconcile cash shifts, bank statements, and 11 reconciliation areas.
- **Common Errors:** Posting manual journals for automated workflows (PROHIBITED — causes double counting); forgetting to open the financial period before month start.
- **Approval Requirements:** `finance:approve` permission required for tax activation and marking reconciliation areas `APPROVED_NOT_APPLICABLE`.
- **Prohibited Actions:** Deleting posted journals (blocked `403` — use reversal instead); creating/modifying clinical consultations or lab results.
- **Reporting Responsibilities:** Trial Balance, Income Statement, Balance Sheet, Reconciliation Report.

## 4. Pharmacist
- **Accessible Modules:** Pharmacy (Medicine Catalog, Batches, Dispensing, Stock Ledger, Adjustments, Returns/Write-offs), Prescriptions (view).
- **Authorized Responsibilities:** Safe FEFO medicine dispensing, batch & expiry tracking, stock adjustments.
- **Daily Workflows:** 1. Review incoming prescriptions. 2. Dispense using FEFO (earliest valid expiry batch). 3. Inspect near-expiry alerts. 4. Log damaged/expired write-offs with reason.
- **Common Errors:** Attempting to dispense expired batches or zero-stock batches (blocked by system).
- **Approval Requirements:** InventoryManager/Accountant review for large stock write-offs.
- **Prohibited Actions:** Altering doctor prescriptions; posting direct finance journals; deleting stock ledger history.
- **Reporting Responsibilities:** Daily dispensing log, expiry/low-stock report, stock ledger.

## 5. LabTechnician
- **Accessible Modules:** Laboratory (`laboratory:VCE` — Orders queue, Sample collection, Result entry), Doctors (`V`), Patients (`V`), Reports (`V`).
- **Authorized Responsibilities:** Receiving lab samples, entering test results accurately against reference ranges.
- **Daily Workflows:** 1. Check pending lab orders. 2. Mark sample collected/in-progress. 3. Enter measured values and submit for verification.
- **Common Errors:** Trying to verify/release own results (blocked `403` — `can_approve` is restricted to `LabVerifier`, `Pathologist`, and `SuperAdmin`).
- **Approval Requirements:** All entered results must be verified by `LabVerifier` (or `SuperAdmin` / `Pathologist`) before release.
- **Prohibited Actions:** Verifying/releasing lab reports; editing test catalog pricing; accessing finance/HR.
- **Reporting Responsibilities:** Daily sample processing and pending verification queue.

## 6. LabAdmin
- **Accessible Modules:** Laboratory (`laboratory:VCE` — Test Catalog, Orders, Sample Processing, Result Entry, PDF Printing), Assets (`VCE`), Procurement (`VCE`), Doctors (`V`), Patients (`V`), Reports (`V`).
- **Authorized Responsibilities:** Managing lab test catalog, reference ranges, lab workflow oversight, and coordinating sample processing.
- **Daily Workflows:** 1. Maintain test catalog & PKR tariffs. 2. Monitor turnaround times. 3. Oversee technician result entry prior to `LabVerifier` release.
- **Common Errors:** Expecting `LabAdmin` to approve/verify final lab reports (`LabAdmin` has `laboratory:VCE`, NOT `can_approve`; verification/release requires `LabVerifier`, `Pathologist`, or `SuperAdmin`).
- **Approval Requirements:** `LabVerifier` / `SuperAdmin` verification required for final report release; MedicalDirector approval for reference range policy.
- **Prohibited Actions:** Approving/verifying lab reports without `LabVerifier` authority; accessing financial journals or pharmacy dispensing.
- **Reporting Responsibilities:** Lab volume, turnaround time, and operational reports.

## 7. Doctor
- **Accessible Modules:** Clinical (Consultations, Notes, Diagnoses, Prescriptions, Lab Orders, Clinical Amendments), Patients (profile, allergies, vitals, history), IPD (Admissions, Transfers, Discharge, Theater Bookings), Appointments/Queue (own schedule).
- **Authorized Responsibilities:** Clinical examination, allergy review, diagnosis, prescribing, ordering lab tests, IPD clinical decisions.
- **Daily Workflows:** 1. Select checked-in patient from queue. 2. Review allergies, chronic conditions, and nurse vitals. 3. Record consultation notes & diagnosis. 4. Issue prescription & lab orders. 5. Admit/transfer/discharge IPD patients or book OT slots.
- **Common Errors:** Attempting to book an overlapping OT slot (blocked by `NAT-20` conflict check).
- **Approval Requirements:** Authorized clinical amendment workflow for post-lock updates.
- **Prohibited Actions:** Accessing Finance journals, Payroll, or editing Billing payments.
- **Reporting Responsibilities:** Consultation summaries, discharge summaries, clinical notes.

## 8. Receptionist
- **Accessible Modules:** Patients (Registration, Search, Emergency Contacts, Patient Cards), Appointments, Queues, Billing (OPD Invoice creation, Advance collection), CRM (Complaints/Feedbacks).
- **Authorized Responsibilities:** Patient registration, duplicate check, appointment scheduling, check-in queue management, front-desk billing & advance intake.
- **Daily Workflows:** 1. Search existing patient before registering to avoid duplicates. 2. Register new patients & print patient card. 3. Schedule/check-in appointments and assign doctor queue. 4. Generate consultation/service invoices or collect advances.
- **Common Errors:** Creating duplicate patient records without searching phone/CNIC first.
- **Approval Requirements:** Admin/MedicalDirector approval to merge duplicate patient records.
- **Prohibited Actions:** Writing clinical diagnoses/prescriptions, verifying lab results, posting finance journals.
- **Reporting Responsibilities:** Daily appointment & registration count, front-desk queue status.

## 9. Nurse
- **Accessible Modules:** Patients (Vitals, Allergies, Medical History), Clinical (Nursing support notes), IPD (Rooms/Beds, Admissions, Transfers, OT support).
- **Authorized Responsibilities:** Recording patient vitals, assisting doctors, managing IPD bed transfers and ward care.
- **Daily Workflows:** 1. Record triage vitals before doctor consultation. 2. Update allergy/chronic condition flags. 3. Execute authorized bed transfers (releasing previous bed).
- **Common Errors:** Transferring a patient to an already occupied bed (blocked).
- **Approval Requirements:** Doctor order required for IPD admission, transfer, and discharge.
- **Prohibited Actions:** Issuing prescriptions independently, verifying lab reports, accessing Finance/Payroll.
- **Reporting Responsibilities:** Ward bed occupancy and vitals logs.

## 10. InventoryManager
- **Accessible Modules:** Procurement (Suppliers, Purchase Orders, GRNs), Pharmacy Inventory (Catalog, Batches, Stock Ledger, Adjustments), Assets (Registration, Maintenance).
- **Authorized Responsibilities:** Vendor management, creating POs, receiving stock via GRNs (with accurate batch cost & expiry), asset maintenance tracking.
- **Daily Workflows:** 1. Create PO for low-stock items. 2. Receive delivery via GRN (automatically updates batches & `Dr 1040 / Cr 2010`). 3. Monitor stock ledger and asset maintenance schedules.
- **Common Errors:** Entering wrong batch unit cost on GRN (directly affects perpetual COGS).
- **Approval Requirements:** Accountant handles supplier payment settlements; Admin/Accountant review write-offs.
- **Prohibited Actions:** Settling supplier payments in Finance, activating tax codes, clinical actions.
- **Reporting Responsibilities:** Stock valuation, supplier GRN summary, low-stock & expiry reports.

## 11. HRManager
- **Accessible Modules:** HR (Employees, Departments, Designations, Attendance, Leaves, Payroll generation).
- **Authorized Responsibilities:** Maintaining staff records, tracking attendance/leaves, preparing monthly payroll runs.
- **Daily Workflows:** 1. Onboard/update employee profiles. 2. Record attendance and approve leaves. 3. Generate monthly payroll batch for Accountant settlement.
- **Common Errors:** Generating payroll before all attendance/leave entries for the period are finalized.
- **Approval Requirements:** Accountant/Admin sign-off on payroll settlement disbursement.
- **Prohibited Actions:** Accessing patient clinical records, pharmacy dispensing, or tax configuration.
- **Reporting Responsibilities:** Attendance summary, leave balances, payroll register.

## 12. Cashier
- **Accessible Modules:** Billing (Invoices, Partial/Full Payments, Advances, Advance Applications, Receipts, Cash Shifts), Patients (search).
- **Authorized Responsibilities:** Collecting patient payments, issuing receipts, managing cash shift open/close, collecting advances.
- **Daily Workflows:** 1. Open cash shift. 2. Process invoice payments (Cash/Bank) and print PKR receipts. 3. Collect patient advances or apply advances to invoices. 4. Close cash shift and hand over cash/reconciliation summary to Accountant.
- **Common Errors:** Recording a Bank transfer payment as Cash (causes Cash/Bank reconciliation variance).
- **Approval Requirements:** Accountant authorization for credit notes, tax activation, and bank/cash transfers.
- **Prohibited Actions:** Accessing Finance journals, modifying COA, approving reconciliation exceptions (`403`), clinical writes.
- **Reporting Responsibilities:** Daily shift collection report (Cash vs. Bank).

## 13. MedicalDirector
- **Accessible Modules:** View access across Clinical, Laboratory, Patients, IPD, Billing summaries, Reports, Dashboard.
- **Authorized Responsibilities:** Clinical governance, reviewing diagnostic/clinical quality, overseeing medical staff and patient safety.
- **Daily Workflows:** 1. Review clinical KPIs and IPD occupancy. 2. Review flagged clinical amendments or complaints. 3. Sign off on clinical protocols.
- **Common Errors:** Attempting direct financial edits (Finance requires Accountant).
- **Approval Requirements:** Formal Gate 2 Clinical Acceptance sign-off.
- **Prohibited Actions:** Posting accounting journals, altering audit logs.
- **Reporting Responsibilities:** Clinical quality, morbidity/IPD occupancy, lab turnaround reviews.

## 14. Auditor
- **Accessible Modules:** Read-only access to Audit Logs, Financial Statements, General Ledger, Reconciliation Reports, Operational Reports.
- **Authorized Responsibilities:** Independent compliance verification, reviewing audit trails, checking GL vs. subledger reconciliations.
- **Daily Workflows:** 1. Inspect `audit_logs` for sensitive events (setup, tax changes, reconciliation N/A approvals, reversals). 2. Verify Trial Balance and 11-area reconciliation status.
- **Common Errors:** Expecting write buttons — Auditor is strictly read-only (`403` on mutations).
- **Approval Requirements:** None (independent oversight role).
- **Prohibited Actions:** Creating, editing, deleting, or approving any clinical, billing, or financial record.
- **Reporting Responsibilities:** Internal/external audit findings report.

## 15. LabVerifier
- **Accessible Modules:** Laboratory (Pending verification queue, Result comparison, Report verification & release).
- **Authorized Responsibilities:** Independent verification and authorization of LabTechnician-entered test results prior to patient release.
- **Daily Workflows:** 1. Open pending verification queue. 2. Cross-check entered values against reference ranges and patient history. 3. Approve/verify to release PDF report, or return for re-test.
- **Common Errors:** Trying to enter raw results for tests not yet processed by LabTechnician.
- **Approval Requirements:** Verification itself is the final clinical lab release gate.
- **Prohibited Actions:** Modifying test catalog pricing, accessing Billing/Finance, or editing clinical prescriptions.
- **Reporting Responsibilities:** Verification turnaround and rejected/re-tested sample log.

---

## Practical 7-Day Training Session Plan

| Day | Target Roles | Duration | Environment | Key Exercises |
|:---:|:-------------|:--------:|:------------|:--------------|
| **Day 1** | SuperAdmin, Admin | 2 hrs each | `dms_iso_training_*` | `/setup` simulation, user creation, role matrix, branch/org settings, audit logs |
| **Day 2** | Receptionist, Cashier | 2 hrs each | `dms_iso_training_*` | Patient registration, duplicate check, queue, invoice, payment, advance, receipt PDF |
| **Day 3** | Doctor, Nurse | 2 hrs each | `dms_iso_training_*` | Vitals, allergy check, consultation, Rx, lab order, IPD admission/transfer/discharge, OT |
| **Day 4** | LabAdmin, LabTechnician, LabVerifier | 1.5 hrs each | `dms_iso_training_*` | Catalog, sample receipt, result entry, separation-of-duties verification, PDF release |
| **Day 5** | Pharmacist, InventoryManager | 2 hrs each | `dms_iso_training_*` | Supplier, PO, GRN, FEFO dispensing, expiry block, stock ledger, write-off |
| **Day 6** | Accountant, HRManager | 2 hrs each | `dms_iso_training_*` | Periods, opening balances, expenses, transfers, advance refunds, reconciliation, payroll |
| **Day 7** | MedicalDirector, Auditor + All Q&A | 1 hr each + 2 hr Q&A | `dms_iso_training_*` | Governance reviews, audit trail inspection, UAT dry run |

---

## Training Delivery Record (All Pending)

| # | Role | Trainer | Date | Attendees | Completion Status |
|:-:|:-----|:--------|:-----|:----------|:-----------------:|
| 1 | SuperAdmin | _______________ | __________ | __________ | `[ ] PENDING` |
| 2 | Admin | _______________ | __________ | __________ | `[ ] PENDING` |
| 3 | Accountant | _______________ | __________ | __________ | `[ ] PENDING` |
| 4 | Pharmacist | _______________ | __________ | __________ | `[ ] PENDING` |
| 5 | LabTechnician | _______________ | __________ | __________ | `[ ] PENDING` |
| 6 | LabAdmin | _______________ | __________ | __________ | `[ ] PENDING` |
| 7 | Doctor | _______________ | __________ | __________ | `[ ] PENDING` |
| 8 | Receptionist | _______________ | __________ | __________ | `[ ] PENDING` |
| 9 | Nurse | _______________ | __________ | __________ | `[ ] PENDING` |
| 10 | InventoryManager | _______________ | __________ | __________ | `[ ] PENDING` |
| 11 | HRManager | _______________ | __________ | __________ | `[ ] PENDING` |
| 12 | Cashier | _______________ | __________ | __________ | `[ ] PENDING` |
| 13 | MedicalDirector | _______________ | __________ | __________ | `[ ] PENDING` |
| 14 | Auditor | _______________ | __________ | __________ | `[ ] PENDING` |
| 15 | LabVerifier | _______________ | __________ | __________ | `[ ] PENDING` |

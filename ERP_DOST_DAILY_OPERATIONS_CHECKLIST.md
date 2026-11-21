# ERP DOST — DAILY, WEEKLY & MONTHLY OPERATIONS CHECKLIST

**Dispensary & Clinic Management Enterprise Resource Planning System**  
**Application URL:** `http://localhost:3000`

---

## 1. RECEPTION & FRONT-DESK STAFF CHECKLIST

### Daily Morning Opening Checklist (08:30 AM)
- [ ] **Workstation & Power Check:** Turn on reception workstation, verify network connection, and open `http://localhost:3000/login`.
- [ ] **Printer Readiness:** Ensure 80mm thermal receipt/token printer has paper rolls loaded and is connected.
- [ ] **Log In:** Log in using your assigned Front-Desk / Reception credentials.
- [ ] **Doctor Roster Verification:** Open `/appointments` and `/reception` to verify which consulting doctors are scheduled on duty today and their room numbers.
- [ ] **Review Pre-booked Appointments:** Filter `/appointments` by today's date. Review expected patient list and check for VIP or priority walk-ins.

### Hourly / Continuous Patient Flow Checklist
- [ ] **Patient Identification:** When patient arrives, ask for mobile phone number or National ID (CNIC) and search in `/patients`.
- [ ] **New Patient Registration:** If patient is new, click `+ Register Patient`, record demographics (First/Last Name, Gender, DOB, Phone, Address, Allergies), and issue new `MRN`.
- [ ] **Token Issuance:** Open `/reception`, click `+ Check In Patient`, select patient and consulting doctor, choose priority (`normal`, `urgent`, `emergency`), click `Issue Token`, and hand printed slip to patient.
- [ ] **Queue Monitoring:** Watch the `/reception` live queue display. Call patient tokens when the doctor's room status changes to `Ready`.
- [ ] **Rescheduling / Cancellations:** If a patient calls to reschedule, open `/appointments`, click `Edit`, update appointment slot, or select `cancelled` and enter mandatory cancellation reason.

### Daily Evening Closing Checklist (08:00 PM)
- [ ] **Queue Clearance:** Check `/reception` to confirm all patient tokens have been transitioned to `completed` or `cancelled`. No active tokens should remain in `waiting`.
- [ ] **Tomorrow's Schedule Review:** Filter `/appointments` for tomorrow's date to review doctor booking volumes.
- [ ] **Log Out:** Log out of the ERP session before leaving the desk.

---

## 2. CONSULTING DOCTORS CHECKLIST

### Daily Clinical Session Checklist
- [ ] **Log In:** Log in using your individual Doctor credentials.
- [ ] **OPD Queue Check:** Open `/reception` or `/consultations` to review your waiting patient queue.
- [ ] **Start Consultation:** Click `+ New Consultation`, select patient token, and review patient medical history and previous prescriptions.
- [ ] **Vital Signs Entry:** Record BP, Pulse, Temperature, SpO2, and Weight before examining patient.
- [ ] **Clinical Notes & Diagnosis:** Enter Chief Complaint, Examination Findings, and Primary Clinical Diagnosis.
- [ ] **Prescription Formulation:** Select prescribed medicines from the catalog dropdown, set exact dosage (e.g., `1 Tablet`), frequency (`TDS`), duration (`5 Days`), and intake instructions (`After meals`).
- [ ] **Laboratory Ordering:** If diagnostic tests are required (e.g., CBC, Lipid Profile), check the corresponding test boxes in the consultation encounter.
- [ ] **Finalize & Print:** Click **"Finalize & Save Consultation"**. Click **"Print Prescription"** to produce signed physical Rx sheet.
- [ ] **Review Released Lab Results:** Open `/laboratory` periodically to review released results for patients under your care.

### Weekly Clinical Review Checklist
- [ ] **Follow-up Census Review:** Review patient return visits and treatment outcomes in `/consultations`.
- [ ] **Roster & Leave Coordination:** If planning leave or roster adjustments, inform the Clinic Administrator 48 hours in advance to block appointment slots.

---

## 3. PHARMACY STAFF CHECKLIST

### Daily Morning Opening Checklist (08:30 AM)
- [ ] **Log In:** Log in using Pharmacist credentials.
- [ ] **Stock Alert Inspection:** Open `/pharmacy` $\rightarrow$ `Inventory` tab. Sort by available quantity to identify medicines below minimum reorder level.
- [ ] **Near-Expiry Batch Audit:** Review batches expiring within the next 30 to 90 days. Flag near-expiry medicines for prioritized dispensing or return to vendor.

### Continuous Dispensing Flow Checklist
- [ ] **Prescription Verification:** When patient arrives at pharmacy counter, verify patient MRN and doctor's prescribed items in `/pharmacy` $\rightarrow$ `Dispense`.
- [ ] **FEFO Batch Selection:** Ensure the system selects the earliest expiring batch (First-Expired-First-Out) with sufficient stock.
- [ ] **Confirm Dispense:** Hand medication to patient, provide verbal usage instructions (dosage, meal timing, potential side effects), and click `Confirm Dispense`.
- [ ] **Invoice Handover:** Advise patient to present generated pharmacy bill at the billing cashier desk.

### Receiving Inward Shipments (As Shipments Arrive)
- [ ] **Shipment Inspection:** Inspect physical delivery cartons from suppliers for seal integrity and temperature compliance.
- [ ] **GRN Inward Processing:** Open `/procurement` $\rightarrow$ `Goods Receipt Notes (GRN)`. Match received cartons against Purchase Order, record manufacturer batch numbers, expiry dates, and received pack quantities. Click `Save GRN`.

### Weekly & Monthly Pharmacy Inventory Checklist
- [ ] **Weekly Cycle Counts:** Perform physical spot counts on top 20 high-velocity medicines and match against `/pharmacy` database quantities.
- [ ] **Monthly Stock Reconciliation:** Run `/reports` $\rightarrow$ `Pharmacy Stock Movements` at month-end to reconcile opening balance + purchases - dispensed = ending physical inventory.

---

## 4. LABORATORY STAFF CHECKLIST

### Daily Morning Opening Checklist (08:30 AM)
- [ ] **Equipment Calibration Check:** Verify analyzer power, reagents, controls, and quality check runs.
- [ ] **Log In:** Log in using Laboratory credentials.
- [ ] **Review Pending Orders Queue:** Open `/laboratory` $\rightarrow$ `Orders Queue`. Review pending diagnostic orders generated by consulting doctors.

### Continuous Testing Workflow Checklist
- [ ] **Specimen Draw & Check-In:** When patient arrives for blood draw, locate patient order, click `Collect Sample`, confirm container type (e.g., EDTA, Serum Gel, Sterile Urine), and print barcode label.
- [ ] **Sample Labeling:** Affix printed barcode label (`SMP-XXXX`) immediately to the specimen tube in front of the patient.
- [ ] **Analyzer Result Entry:** Once test run finishes, locate order, click `Enter Results`, and record numerical measured values.
- [ ] **Abnormal Flags:** Verify that abnormal values outside reference ranges are flagged with warning badges.
- [ ] **Pathologist Verification:** Pathologist reviews results for biological plausibility, confirms patient history, and clicks `Verify & Release`.
- [ ] **Report Printing:** Print official diagnostic report with normal reference ranges, test units, and laboratory signature.

### Weekly & Monthly Quality Checklist
- [ ] **Weekly Quality Control (QC):** Log reagent batch lots and control standards.
- [ ] **Monthly Test Volume Report:** Review total diagnostic test volume in `/reports` by test category (`Hematology`, `Biochemistry`, `Microbiology`).

---

## 5. ACCOUNTANT & CASHIER CHECKLIST

### Daily Morning Shift Opening Checklist (08:30 AM)
- [ ] **Log In:** Log in using Accountant credentials.
- [ ] **Open Cash Register Shift:** Open `/billing`, click `Open Shift`, count starting physical float cash (e.g., `5000.00`), record in shift dialog, and click `Confirm Open Shift`.

### Continuous Billing & Collection Checklist
- [ ] **Invoice Payment Processing:** When patient presents consultation token or pharmacy slip, select invoice in `/billing`, click `Process Payment`.
- [ ] **Payment Method Verification:**
  - *Cash:* Count tendered cash, calculate change, and record as `cash`.
  - *POS Card / Online:* Swipe card or confirm bank notification, enter bank transaction reference, and record as `card` or `bank`.
- [ ] **Print Receipt:** Hand printed thermal receipt to patient.

### Daily Evening Shift Closing & Reconciliation Checklist (08:00 PM)
- [ ] **Physical Cash Count:** Count total cash notes and coins in the physical drawer.
- [ ] **Close Shift Dialog:** Click `Close Shift` in `/billing`. Enter counted cash total.
- [ ] **Discrepancy Review:** System compares counted cash against expected cash (Opening Float + Cash Receipts - Cash Refunds). If discrepancy exists, investigate missing receipts before finalizing.
- [ ] **Safe Deposit Handover:** Transfer reconciled cash collection to clinic safe or bank deposit bag.

### Weekly Accounting Checklist
- [ ] **Vendor Invoice Matching:** Match supplier GRN bills against POs in `/procurement` $\rightarrow$ `Suppliers` and verify Accounts Payable balance in `/finance` account `2010`.
- [ ] **Operational Expenses Review:** Verify all weekly utility and maintenance expense receipts are posted in `/finance` $\rightarrow$ `Expenses`.

### Monthly Financial Closing Checklist
- [ ] **Monthly Staff Payroll:** Open `/hr` $\rightarrow$ `Monthly Payroll`, verify working attendance days, generate monthly payroll drafts, obtain director approval, and disburse.
- [ ] **General Ledger Balancing:** Open `/finance` $\rightarrow$ `Chart of Accounts` and `Journal Entries`. Verify that all journal debits equal credits.
- [ ] **Financial P&L Summary:** Export `/reports` $\rightarrow$ `Financial Summary` for clinic owners (Total Revenue Billed, Collected, Outstanding Receivables, Total Expenses, and Net Surplus).

---

## 6. CLINIC ADMINISTRATOR CHECKLIST

### Daily Supervisory Checklist
- [ ] **System Dashboard Check:** Review `/dashboard` at 10:00 AM and 04:00 PM to ensure OPD queue, billing collections, and appointments are flowing smoothly.
- [ ] **Staff Attendance Supervision:** Review daily clock-in records in `/hr` $\rightarrow$ `Daily Attendance`. Address unexcused absences.
- [ ] **Patient Grievance Monitoring:** Check `/crm` $\rightarrow$ `Complaints & Tickets`. Ensure any filed complaint is assigned and investigated within 24 hours.

### Weekly Management Checklist
- [ ] **Doctor Roster Optimization:** Review doctor consultation volume in `/reports`. Adjust weekly room allocations in `/doctors` if certain specialties require more hours.
- [ ] **Facility Asset Maintenance:** Check `/assets` for biomedical equipment due for calibration or routine maintenance in the coming 7 days.

### Monthly Administrative Checklist
- [ ] **Staff Account Audit:** In `/administration` $\rightarrow$ `Users`, review all active accounts. Immediately deactivate accounts of resigned or terminated employees.
- [ ] **Monthly Operations Report:** Prepare monthly summary report for clinic board covering patient volume, doctor productivity, revenue, and customer satisfaction ratings.

---

## 7. ROOT SUPERADMIN / CLINIC OWNER CHECKLIST

### Weekly Security & Governance Checklist
- [ ] **Audit Trail Review:** Open `/administration` $\rightarrow$ `Audit Logs`. Filter for high-risk actions:
  - `INITIAL_SUPERADMIN_SETUP`
  - `USER_CREATE` and `USER_DEACTIVATED`
  - `ROLE_PERMISSION_UPDATED`
  - `PAYMENT_REFUNDED`
  - `EXPENSE_CREATE`
- [ ] **Database Backup Verification:** Ensure physical database dumps exist in `backups/` and are mirrored to an offline external drive or secure cloud storage.

### Monthly Executive Strategy Checklist
- [ ] **Comprehensive Financial Review:** Review General Ledger trial balance, profit margins, and departmental profitability.
- [ ] **Master Data Policy Updates:** Review and update clinic consultation fee schedules, diagnostic test prices, and staff compensation packages in `/administration` $\rightarrow$ `Settings`.

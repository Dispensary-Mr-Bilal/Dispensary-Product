# ERP DOST — ROLE-WISE USER TRAINING MANUAL

**Dispensary & Clinic Management Enterprise Resource Planning System**  
**Application URL:** `http://localhost:3000`  
**Security Standard:** Server-Authoritative RBAC (6 Core System Roles)

---

## 1. ROLE OVERVIEW & ACCESS MATRIX

The following table summarizes the verified permissions across all 6 system roles based on actual server-side enforcement:

| ERP Module | SuperAdmin | Admin | Doctor | Pharmacist | Laboratory | Accountant |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **01. Patients** | Full Access | Full Access | View, Create, Edit | View Only | View Only | View, Create, Edit |
| **02. Doctors** | Full Access | Full Access | View Only | View Only | View Only | View Only |
| **03. Appointments** | Full Access | Full Access | View, Create, Edit | View Only | View Only | View, Create, Edit |
| **04. Reception & Queue** | Full Access | Full Access | View, Create, Edit | View Only | View Only | View, Create, Edit |
| **05. Consultations / EMR** | Full Access | View Only | View, Create | **BLOCKED** | **BLOCKED** | **BLOCKED** |
| **06. Pharmacy & Inventory** | Full Access | View Only | **BLOCKED** | View, Create, Edit | **BLOCKED** | View Only |
| **07. Laboratory** | Full Access | View Only | View, Order | **BLOCKED** | Full Lab Access | View Only |
| **08. Billing & POS** | Full Access | Full Access | View Only | **BLOCKED** | **BLOCKED** | Full Access |
| **09. Finance & Accounts** | Full Access | View Only | **BLOCKED** | **BLOCKED** | **BLOCKED** | Full Access |
| **10. Procurement** | Full Access | Full Access | **BLOCKED** | View, Create (PO/GRN)| **BLOCKED** | View Only |
| **11. HR & Payroll** | Full Access | Full Access | **BLOCKED** | **BLOCKED** | **BLOCKED** | View Only |
| **12. Fixed Assets** | Full Access | Full Access | View Only | View Only | View Only | View Only |
| **13. Operations & Services**| Full Access | Full Access | View, Request | View Only | View Only | View Only |
| **14. CRM & Grievances** | Full Access | Full Access | View, Feedback | View Only | View Only | View Only |
| **15. Reports & Analytics** | Full Access | Full Access | View Only | View Only | View Only | Full Access |
| **16. Administration** | Full Access | Staff & Roles | **BLOCKED** | **BLOCKED** | **BLOCKED** | **BLOCKED** |

---

## 2. ROLE 1: SUPERADMIN

### 2.1 Role Summary
The SuperAdmin holds root administrative authority over the entire clinic ERP. This account is typically held by the clinic owner, medical director, or chief IT administrator.

### 2.2 Primary Responsibilities
- Initial clinic system initialization and root master setup.
- Configuring primary clinic details, branches, and departments.
- Managing role permissions and system-wide security settings.
- Creating and managing Admin accounts.
- Reviewing immutable system audit logs.
- Overseeing overall clinical, pharmacy, laboratory, and financial health.

### 2.3 Accessible Modules
- **Universal Wildcard Access:** All 16 modules (`Administration`, `Patients`, `Doctors`, `Appointments`, `Reception`, `Consultations`, `Pharmacy`, `Laboratory`, `Billing`, `Finance`, `Procurement`, `HR`, `Assets`, `Operations`, `CRM`, `Reports`).

### 2.4 Restricted Actions
- None. SuperAdmin possesses complete wildcard clearance across all endpoints.

### 2.5 Daily Operational Workflow
1. **Morning System Health Check:**
   - Log in at `/login`.
   - Review `/dashboard` KPI cards: Total Today's Revenue, Active OPD Queue, Critical Medicine Stock Alerts, and Pending Lab Test Orders.
2. **Staff & Role Management:**
   - Navigate to `/administration` $\rightarrow$ `Users` to activate new staff accounts or perform credential resets.
   - Monitor the `Audit Logs` tab to inspect sensitive operations (e.g., invoice refunds, password changes, patient record deactivations).
3. **End-of-Day Review:**
   - Open `/reports` $\rightarrow$ `Financial Summary` to verify daily revenue collected against cashier closing shift reports.

---

## 3. ROLE 2: ADMIN (CLINIC MANAGER / FRONT-DESK SUPERVISOR)

### 3.1 Role Summary
The Admin oversees daily clinic administrative operations, staff scheduling, front-desk coordination, and patient services.

### 3.2 Primary Responsibilities
- Registering and managing patient demographic records.
- Creating and maintaining doctor profiles and weekly consultation rosters.
- Managing staff attendance and monthly payroll drafts.
- Handling patient complaints, satisfaction ratings, and grievance tickets.
- Overseeing facility operations, clinical services, and asset maintenance.
- Monitoring billing invoices and cashier shifts.

### 3.3 Accessible Modules
- `Patients`, `Doctors`, `Appointments`, `Reception & Queue`, `Billing & POS`, `HR & Payroll`, `Fixed Assets`, `Operations & Services`, `CRM & Grievances`, `Reports & Analytics`, and `Administration` (staff accounts & departments).

### 3.4 Restricted Actions (Server-Enforced)
- **Finance Journals (BLOCKED):** Cannot post manual double-entry journal vouchers to general ledger (`POST /api/finance/journals` $\rightarrow$ `HTTP 403 Forbidden`).
- **Clinical Consultations (BLOCKED):** Cannot create or modify patient medical diagnosis or EMR notes (`POST /api/consultations` $\rightarrow$ `HTTP 403 Forbidden`).
- **Pharmacy Dispensing (BLOCKED):** Cannot dispense prescription medications (`POST /api/pharmacy/dispense` $\rightarrow$ `HTTP 403 Forbidden`).
- **SuperAdmin Account Modification (BLOCKED):** Cannot modify or deactivate SuperAdmin user accounts (`PATCH /api/administration/users` $\rightarrow$ `HTTP 403 Forbidden`).

### 3.5 Daily Operational Workflow
1. **Shift Start:**
   - Log in and verify that consulting doctors on duty have active rooms and rosters in `/doctors`.
   - Ensure reception staff are actively issuing queue tokens in `/reception`.
2. **Mid-Day Operations:**
   - Assist reception with patient registrations or duplicate record merges in `/patients`.
   - Record staff daily clock-in/out in `/hr` $\rightarrow$ `Daily Attendance`.
   - Log any patient grievances or service feedback in `/crm`.
3. **Shift Close:**
   - Verify cashier shifts in `/billing` to ensure all open registers are properly balanced and closed.

---

## 4. ROLE 3: DOCTOR (CONSULTANT / MEDICAL OFFICER)

### 4.1 Role Summary
The Doctor is responsible for clinical patient evaluations, diagnoses, electronic medical records (EMR), vital signs documentation, electronic prescriptions, and diagnostic test orders.

### 4.2 Primary Responsibilities
- Reviewing patient appointment schedules and waiting queues.
- Conducting patient consultations and recording clinical history, symptoms, and diagnoses.
- Recording vital signs (Blood Pressure, Pulse, Temperature, Respiratory Rate, SpO2, Weight, Height).
- Formulating treatment plans and generating electronic prescriptions.
- Ordering laboratory investigations and reviewing released pathology reports.
- Scheduling follow-up visits.

### 4.3 Accessible Modules
- `Consultations / EMR` (Full Create & View), `Patients` (View & Register), `Appointments` (View & Book), `Reception & Queue` (View Waiting List), `Laboratory` (View Catalog & Order Tests), `Operations` (View & Request Clinical Procedures), `Dashboard` (Doctor OPD View).

### 4.4 Restricted Actions (Server-Enforced)
- **Pharmacy Dispensing (BLOCKED):** Cannot dispense medications or adjust medicine batches (`POST /api/pharmacy/dispense` $\rightarrow$ `HTTP 403 Forbidden`).
- **Billing & Shift Cash (BLOCKED):** Cannot collect billing payments or modify invoices (`POST /api/billing/payments` $\rightarrow$ `HTTP 403 Forbidden`).
- **General Ledger & Finance (BLOCKED):** Cannot view or post financial journals (`GET /api/finance/journals` $\rightarrow$ `HTTP 403 Forbidden`).
- **HR & Staff Payroll (BLOCKED):** Cannot access staff salary records (`GET /api/hr/payroll` $\rightarrow$ `HTTP 403 Forbidden`).
- **System Administration (BLOCKED):** Cannot access `/administration` settings, users, or audit logs (`HTTP 403 Forbidden`).

### 4.5 Daily Operational Workflow
1. **Start of Consultation Session:**
   - Log in at `/login` and navigate to `/reception` or `/consultations`.
   - View patients currently waiting in your OPD queue with tokens marked `waiting`.
2. **Conducting a Consultation:**
   - Click `+ New Consultation`.
   - Select patient from the dropdown (or enter token number).
   - Enter vital signs: BP, Pulse, Temp, Weight, SpO2.
   - Record Chief Complaint, Clinical Notes, and primary Diagnosis.
   - In the **Prescription Builder**, select required medicines, dosage (e.g., `1 Tablet`), frequency (`TDS`), duration (`5 Days`), and instructions (`After meals`).
   - In the **Diagnostic Orders** section, check any required laboratory tests.
   - Enter follow-up instructions and click **"Finalize & Save Consultation"**.
3. **Printing:**
   - Click **"Print Prescription"** to produce the printed Rx sheet with clinical header, doctor credentials, and signature block.

---

## 5. ROLE 4: PHARMACIST (DISPENSARY MANAGER)

### 5.1 Role Summary
The Pharmacist manages the pharmacy store, medicine master catalog, stock inwarding via purchase orders and GRN, batch expiry dates, and prescription drug dispensing following First-Expired-First-Out (FEFO) rules.

### 5.2 Primary Responsibilities
- Maintaining the medicine inventory catalog (brand names, generics, strengths, categories).
- Tracking incoming stock batches, purchase rates, selling prices, and expiry dates.
- Dispensing prescribed medications to patients accurately.
- Monitoring minimum reorder levels and identifying near-expiry batches (expiring within 90 days).
- Inwarding procurement shipments via Goods Receipt Notes (GRN).

### 5.3 Accessible Modules
- `Pharmacy & Inventory` (Full Access), `Procurement` (View & Process GRN / PO), `Patients` (View List), `Dashboard` (Pharmacy Stock View).

### 5.4 Restricted Actions (Server-Enforced)
- **Clinical EMR (BLOCKED):** Cannot create or modify doctor consultation notes or diagnoses (`POST /api/consultations` $\rightarrow$ `HTTP 403 Forbidden`).
- **Billing Register Shifts (BLOCKED):** Cannot modify front-desk cash shifts (`PATCH /api/billing/shifts` $\rightarrow$ `HTTP 403 Forbidden`).
- **General Accounting Journals (BLOCKED):** Cannot post manual financial journal vouchers (`POST /api/finance/journals` $\rightarrow$ `HTTP 403 Forbidden`).
- **HR Payroll (BLOCKED):** Cannot access employee salaries or approve payroll (`GET /api/hr/payroll` $\rightarrow$ `HTTP 403 Forbidden`).
- **System Administration (BLOCKED):** Cannot access user accounts or settings (`HTTP 403 Forbidden`).

### 5.5 Daily Operational Workflow
1. **Morning Stock Inspection:**
   - Open `/pharmacy` $\rightarrow$ `Inventory` tab.
   - Review low-stock warning badges (`Stock Low - Reorder`) and near-expiry batch alerts.
2. **Dispensing Medicines:**
   - When a patient presents a prescription, click `+ Dispense`.
   - Select the patient.
   - Select the prescribed medicine. The system lists available batches sorted by expiry date (FEFO).
   - Select the earliest expiring batch with sufficient quantity, enter dispensed count, and click **"Confirm Dispense"**.
   - *System Action:* Inventory count decreases automatically, and an invoice is generated in `/billing`.
3. **Receiving New Stock:**
   - When vendor delivers medicines, open `/procurement` $\rightarrow$ `Goods Receipt Notes (GRN)`.
   - Click `+ Process GRN`, match items against the PO, enter batch numbers and expiry dates, and save.

---

## 6. ROLE 5: LABORATORY (PATHOLOGIST / LAB TECHNOLOGIST)

### 6.1 Role Summary
The Laboratory staff manages diagnostic testing, specimen collection, barcode labeling, analyzer result entry, pathologist verification, and official diagnostic report release.

### 6.2 Primary Responsibilities
- Maintaining the laboratory test catalog, normal reference ranges, specimen requirements, and test pricing.
- Registering patient sample collection and issuing barcode tracking IDs.
- Performing diagnostic testing and entering measured numerical/qualitative results.
- Flagging abnormal findings for urgent clinician attention.
- Reviewing, verifying, and releasing final diagnostic reports.

### 6.3 Accessible Modules
- `Laboratory` (Full Test Catalog, Order Queue, Result Entry, Verification & Printing), `Patients` (View List), `Dashboard` (Lab Queue View).

### 6.4 Restricted Actions (Server-Enforced)
- **Pharmacy Dispensing (BLOCKED):** Cannot dispense prescription drugs (`POST /api/pharmacy/dispense` $\rightarrow$ `HTTP 403 Forbidden`).
- **Billing Invoices (BLOCKED):** Cannot create or modify patient billing records (`POST /api/billing/invoices` $\rightarrow$ `HTTP 403 Forbidden`).
- **Financial Ledgers (BLOCKED):** Cannot access general ledger or post journal entries (`GET /api/finance/journals` $\rightarrow$ `HTTP 403 Forbidden`).
- **HR Payroll (BLOCKED):** Cannot access staff payroll or attendance records (`GET /api/hr/payroll` $\rightarrow$ `HTTP 403 Forbidden`).
- **Consultation Diagnoses (BLOCKED):** Cannot create doctor clinical consultation encounters (`POST /api/consultations` $\rightarrow$ `HTTP 403 Forbidden`).

### 6.5 Daily Operational Workflow
1. **Specimen Collection:**
   - Open `/laboratory` $\rightarrow$ `Orders Queue`.
   - Locate patient order with status `ordered`.
   - Click `Collect Sample`, confirm required specimen container (e.g., `Whole Blood EDTA`, `Urine`), and click confirm.
   - System updates status to `sample_collected` and prints barcode ID (e.g., `SMP-202611-0001`).
2. **Result Entry:**
   - Once analyzer completes testing, click `Enter Results`.
   - Enter measured values for each test parameter (e.g., Hemoglobin `14.2 g/dL`, Total Leukocyte Count `7,500 /uL`).
   - Mark abnormal checkbox if value falls outside the defined normal reference range.
   - Click `Save Results`. Status becomes `in_progress`.
3. **Verification & Release:**
   - Pathologist reviews results for clinical consistency.
   - Click `Verify & Release`. Status transitions to `completed`.
   - Click `Print Lab Report` to produce official patient report with normal ranges and pathologist sign-off.

---

## 7. ROLE 6: ACCOUNTANT (FINANCE & BILLING OFFICER)

### 7.1 Role Summary
The Accountant manages clinic financial health, cashier cash drawers, accounts receivable, vendor accounts payable, operational expenses, double-entry general ledger, and financial reporting.

### 7.2 Primary Responsibilities
- Opening and closing cashier shifts and reconciling physical drawer cash against recorded receipts.
- Processing patient invoice payments via Cash, Bank POS Card, or Online Transfer.
- Processing authorized payment refunds and posting reversing entries.
- Managing the Chart of Accounts (`1010`–`5070`).
- Recording clinic operational expenses (rent, utilities, equipment maintenance, IT).
- Posting manual journal entries and maintaining trial balance integrity.
- Reviewing financial reports, profit/loss indicators, and outstanding receivables.

### 7.3 Accessible Modules
- `Billing & POS` (Full Access), `Finance & Accounts` (Full Access), `Reports & Analytics` (Full Access), `Patients` (View & Demographic Updates), `Appointments` (View & Book), `Reception` (View Queue), `Procurement` (View Invoices & POs), `Fixed Assets` (View Register).

### 7.4 Restricted Actions (Server-Enforced)
- **Clinical EMR (BLOCKED):** Cannot record or view doctor consultation diagnoses (`POST /api/consultations` $\rightarrow$ `HTTP 403 Forbidden`).
- **Pharmacy Dispensing (BLOCKED):** Cannot dispense pharmacy medications (`POST /api/pharmacy/dispense` $\rightarrow$ `HTTP 403 Forbidden`).
- **Lab Order Entry (BLOCKED):** Cannot enter or release laboratory test results (`POST /api/laboratory/orders` $\rightarrow$ `HTTP 403 Forbidden`).
- **User Account Administration (BLOCKED):** Cannot create or modify system staff user accounts (`POST /api/administration/users` $\rightarrow$ `HTTP 403 Forbidden`).

### 7.5 Daily Operational Workflow
1. **Morning Shift Opening:**
   - Open `/billing`, click `Open Shift`, input starting cash float (e.g., `5000.00`), and confirm.
2. **Daytime Payment Collection:**
   - As patients complete consultations, pharmacy dispensing, or lab orders, invoices appear in `/billing`.
   - Select invoice, click `Process Payment`, select payment method (`cash`, `card`, `bank`), enter amount, and click `Confirm Payment`.
   - Print thermal receipt and provide to patient.
3. **Recording Expenses:**
   - When paying clinic utility or operational bills, open `/finance` $\rightarrow$ `Expenses`.
   - Click `+ Record Expense`, select category, payee, amount, and payment method (`cash` or `bank`).
4. **Shift Closing & Reconciliation:**
   - At the end of the shift, count physical cash in the drawer.
   - Click `Close Shift`, input counted cash. The system reconciles counted cash against expected cash and logs discrepancy.
5. **Ledger Audit:**
   - Open `/finance` $\rightarrow$ `Journal Entries` to confirm that all daily transactions balanced correctly.

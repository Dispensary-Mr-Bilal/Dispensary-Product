# ERP DOST — COMPLETE CLIENT ONBOARDING & 16-MODULE USER GUIDE

**Dispensary & Clinic Management Enterprise Resource Planning System**  
**Application URL:** `http://localhost:3000`  
**Target Audience:** Clinic Owners, Medical Directors, System Administrators, and Department Heads.

---

## 1. FIRST-TIME CLIENT ONBOARDING WALKTHROUGH

When launching ERP Dost for the first time on a fresh database, follow this 11-step sequence to configure your clinic.

### Step 1: Open the Application
Launch your web browser (Google Chrome, Microsoft Edge, or Mozilla Firefox) and navigate to:  
`http://localhost:3000`  
If the system has not yet been initialized, you will automatically be redirected to the Setup page (`/setup`), or you will see an initialization prompt on the Login page (`/login`).

### Step 2: Access `/setup`
If not redirected automatically, type `http://localhost:3000/setup` directly in your browser's address bar. The setup screen displays the clinic onboarding form and checks system readiness.

### Step 3: Create the Root SuperAdmin Account
Complete the setup form:
- **Full Name:** Enter the full legal name of the clinic owner or chief administrator (e.g., `Dr. Sarah Khan`).
- **Email Address:** Official administrative email (e.g., `admin@cityclinic.com`).
- **Username:** Unique login handle (e.g., `superadmin` or `sarah.khan`).
- **Mobile Phone:** Primary administrative contact number (e.g., `03001234567`).
- **Clinic / Organization Name:** The primary facility name (e.g., `City Health Dispensary & Clinic`).
- **Master Password:** Must be at least 8 characters long (e.g., `ClinicAdmin@2026`).
- **Confirm Master Password:** Must match the master password exactly.
- Click **"Create Root SuperAdmin Account"**.
- *System Action:* Creates the root SuperAdmin user in MySQL with role `SuperAdmin`, locks the setup endpoint against duplicate submissions (HTTP 403), creates an initial session, and redirects to `/dashboard`.

### Step 4: Log In
If logged out or accessing from another workstation:
1. Navigate to `http://localhost:3000/login`.
2. Enter your **Username** or **Email Address**.
3. Enter your **Password**.
4. Click **"Sign In to ERP Dost"**.
5. The system issues a secure HTTPOnly session cookie and loads your personalized Dashboard.

### Step 5: Configure Clinic Information
1. Open the left sidebar menu and click **"Administration"** (`/administration`).
2. Click the **"Settings"** tab.
3. Review and update clinic master parameters:
   - **Clinic Name:** Displays on printed receipts, prescriptions, and lab reports.
   - **Contact Phone & Email:** Customer support contact printed on patient invoices.
   - **Physical Address:** Physical location printed on official headers.
   - **Currency Code / Symbol:** Default is `PKR` or `$`.
   - **Tax ID / NTN:** Official tax registration number.
   - **Receipt Header & Footer Notes:** Disclaimers (e.g., *"Medicines once sold cannot be returned without receipt"*).
4. Click **"Save System Settings"**.

### Step 6: Create Branches
1. In `/administration`, click the **"Branches"** tab.
2. Click **"+ Add Branch"**.
3. Enter:
   - **Branch Name:** e.g., `Main Campus - Blue Area` or `Branch 02 - West Wing`.
   - **Branch Code:** Unique alphanumeric code (e.g., `MAIN-01`, `BR-02`).
   - **Address:** Street address.
   - **Phone:** Branch landline/mobile.
   - **Status:** Select `active`.
4. Click **"Create Branch"**.

### Step 7: Create Departments
1. In `/administration`, click the **"Departments"** tab.
2. Click **"+ Add Department"**.
3. Enter:
   - **Department Name:** e.g., `General OPD`, `Pharmacy`, `Clinical Laboratory`, `Reception`.
   - **Department Code:** Unique short code (e.g., `OPD`, `PHARM`, `LAB`, `REC`).
   - **Description:** Operational summary.
   - **Status:** Select `active`.
4. Click **"Save Department"**.

### Step 8: Configure Designations
1. In `/administration`, click the **"Designations"** tab.
2. Click **"+ Add Designation"**.
3. Enter:
   - **Designation Name:** e.g., `Senior Consultant`, `Staff Pharmacist`, `Medical Technologist`, `Cashier`.
   - **Department:** Select parent department from the dropdown.
   - **Description:** Job description summary.
4. Click **"Save Designation"**.

### Step 9: Configure Staff User Accounts
1. In `/administration`, click the **"Users"** tab.
2. Click **"+ Add User"**.
3. Enter:
   - **Full Name:** Staff member's name.
   - **Username:** Unique login handle for the employee.
   - **Email:** Work email address.
   - **Phone:** Contact phone.
   - **Role:** Select one of the 6 roles: `Admin`, `Doctor`, `Pharmacist`, `Laboratory`, `Accountant`.
   - **Branch:** Assign to a branch location.
   - **Department:** Assign to a clinic department.
   - **Designation:** Assign a job title.
   - **Temporary Password & Confirm Password:** Initial login credentials (minimum 8 characters).
4. Click **"Create User Account"**.

### Step 10: Assign & Verify Roles & Permissions
1. In `/administration`, click the **"Roles & Permissions"** tab.
2. Select a role from the dropdown (`Admin`, `Doctor`, `Pharmacist`, `Laboratory`, `Accountant`).
3. The matrix displays all 16 modules with checkboxes for:
   - **Can View:** Read access to lists and details.
   - **Can Create:** Ability to register new records, orders, or transactions.
   - **Can Edit:** Ability to modify existing records.
   - **Can Delete:** Ability to deactivate records (where supported).
   - **Can Approve:** Workflow authorization authority (e.g., lab verification, payroll approval, PO approval).
4. Modify permissions if required and click **"Save Role Permissions"**.

### Step 11: Configure System Settings
1. Verify operating cash shifts, consultation fee schedules, and laboratory test profiles.
2. The clinic is now configured and ready for daily operations.

---

## 2. COMPLETE 16-MODULE USER GUIDE

---

### Module 01: Patients (`/patients`)
- **Purpose:** Central demographic and electronic medical identifier registry for all clinic patients.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Doctor`, `Accountant`.
- **Navigation:** Left sidebar $\rightarrow$ **"Patients"** or URL `/patients`.
- **Primary Buttons:**
  - `+ Register Patient`: Opens patient enrollment modal.
  - `Merge Duplicates`: Opens duplicate patient record merge tool.
  - `Search Input`: Real-time search by name, MRN, CNIC, or mobile phone.
- **Form Fields:**
  - *Demographics:* First Name, Last Name, Gender (`Male`, `Female`, `Other`), Date of Birth.
  - *Identifiers:* Phone Number, CNIC / National ID, Email Address.
  - *Location:* Street Address, City (defaults to `Local`).
  - *Clinical Base:* Blood Group (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`), Known Allergies, Chronic Conditions.
  - *Emergency & Guardian:* Guardian Name, Guardian Phone, Emergency Contact Name, Emergency Contact Phone.
  - *Administrative:* Referral Source (`Walk-in`, `Doctor Referral`, `Online`, `Social Media`), General Notes, Consent Checkbox.
- **How to Save:** Fill required fields (Name, Phone, DOB, Gender) and click **"Save Patient Record"**.
- **Automatic Actions:** Automatically generates a permanent unique Medical Record Number in format `MRN-YYYYMM-XXXX`. Checks for existing records with identical CNIC or Phone and flags a duplicate alert.
- **Searching & Viewing:** Use the search bar to locate patients. Click **"View Details"** (`Eye` icon) on any patient row to view full demographic history, visit history, prescriptions, lab orders, and invoices.
- **Printing:** Click **"Print Card"** on the patient modal to generate a printable patient ID card with barcode.
- **Updating:** Click **"Edit"** on a patient record to update contact details, address, or medical conditions.
- **Deactivation:** Click **"Deactivate"** to soft-delete (`is_active = 0`). Historical consultations, appointments, and bills remain permanently intact.
- **Dependencies:** All clinical and financial modules (Appointments, Reception, Consultations, Pharmacy, Laboratory, Billing, CRM) require a registered patient.
- **Common Mistakes:** Typing phone numbers with dashes or spaces inconsistently. Always enter standard local formats (e.g., `03001234567`).

---

### Module 02: Doctors (`/doctors`)
- **Purpose:** Medical practitioner roster, consultation fees, specialties, room allocations, and weekly OPD schedules.
- **Accessible Roles:** `SuperAdmin`, `Admin`.
- **Navigation:** Left sidebar $\rightarrow$ **"Doctors"** or URL `/doctors`.
- **Primary Buttons:**
  - `+ Add Doctor`: Opens doctor profile creation modal.
  - `Manage Roster`: Configures weekly OPD schedule.
- **Form Fields:**
  - Doctor Code (auto-generated e.g., `DOC-001`).
  - Full Name (e.g., `Dr. Tariq Mehmood`).
  - Qualifications (e.g., `MBBS, FCPS (Medicine)`).
  - Department (e.g., `General OPD`, `Internal Medicine`, `Pediatrics`, `Cardiology`, `Dermatology`).
  - Specialty (e.g., `Cardiologist`, `Pediatrician`).
  - Consultation Fee (e.g., `2500.00`).
  - Room Number (e.g., `Room 102 - 1st Floor`).
  - Phone & Email.
  - Roster Days & Time Slots (e.g., `Monday` through `Friday`, `09:00:00` to `17:00:00`, max patients per day).
- **How to Save:** Fill required fields and click **"Save Doctor"**.
- **Deactivation:** Click **"Deactivate"** (`is_active = 0`). Prevents future bookings while retaining all past consultation notes.
- **Dependencies:** Required by Appointments, Reception Queue, Consultations, and Billing.
- **Common Mistakes:** Forgetting to define room number or consultation fee, which causes billing errors during front-desk check-in.

---

### Module 03: Appointments (`/appointments`)
- **Purpose:** OPD booking schedule, slot management, and appointment calendar.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Doctor`, `Accountant`.
- **Navigation:** Left sidebar $\rightarrow$ **"Appointments"** or URL `/appointments`.
- **Primary Buttons:**
  - `+ Book Appointment`: Opens booking modal.
  - Date Picker: Filter schedule by day.
  - Doctor & Status Filter dropdowns.
- **Form Fields:**
  - Patient (Search and select existing patient).
  - Doctor (Select consulting physician).
  - Appointment Date (Calendar picker).
  - Slot Time (e.g., `10:30:00`).
  - Booking Type (`walk_in`, `telephone`, `front_desk`, `follow_up`).
  - Reason / Chief Complaint.
- **How to Save:** Click **"Confirm Booking"**.
- **Status Updates:** Staff can update status: `scheduled` $\rightarrow$ `confirmed` $\rightarrow$ `arrived` $\rightarrow$ `completed` or `cancelled`.
- **Cancellation:** If cancelled, staff must enter a mandatory `Cancellation Reason` for audit compliance.
- **Dependencies:** Requires registered Patients and active Doctors.

---

### Module 04: Reception & Queue (`/reception`)
- **Purpose:** Front-desk patient check-in, token slip printing, and live queue display.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Doctor`, `Accountant`.
- **Navigation:** Left sidebar $\rightarrow$ **"Reception & Queue"** or URL `/reception`.
- **Primary Buttons:**
  - `+ Check In Patient`: Generates queue token.
  - `Print Token`: Prints physical token thermal receipt.
  - Status action buttons: `Call Patient`, `Mark In Consultation`, `Mark Completed`, `Cancel`.
- **Form Fields:**
  - Patient (Select patient).
  - Doctor (Select doctor on duty).
  - Department (e.g., `General OPD`).
  - Priority (`normal`, `urgent`, `emergency`).
- **How to Save:** Click **"Issue Token"**.
- **Automatic Actions:** Generates sequential daily token (e.g., `Q-001`, `Q-002`). Populates the live waiting queue.
- **Dependencies:** Feeds directly into Doctor Consultations (`/consultations`).

---

### Module 05: Consultations / EMR (`/consultations`)
- **Purpose:** Electronic Medical Records (EMR), doctor clinical diagnosis, vital signs recording, electronic prescriptions, and laboratory test orders.
- **Accessible Roles:** `SuperAdmin`, `Doctor`.
- **Navigation:** Left sidebar $\rightarrow$ **"Consultations"** or URL `/consultations`.
- **Primary Buttons:**
  - `+ New Consultation`: Opens comprehensive clinical EMR encounter form.
  - `Print Prescription`: Prints official Rx prescription sheet.
- **Form Fields:**
  - *Encounter Header:* Patient, Consulting Doctor, Queue Token link.
  - *Vitals Signs:* Blood Pressure (e.g., `120/80`), Pulse (bpm), Temperature (°F), Weight (kg), Height (cm), SpO2 (%).
  - *Clinical Documentation:* Chief Complaint, Clinical History/Notes, Diagnosis.
  - *Electronic Prescription Builder:* Medicine Name, Dosage (e.g., `1 Tablet`), Frequency (`OD`, `BD`, `TDS`, `QID`, `PRN`), Duration (Days), Quantity, Instructions (e.g., `After meals`).
  - *Diagnostic Orders:* Multi-select checkboxes for required laboratory investigations.
  - *Follow-up:* Follow-up Date and Care Instructions.
- **How to Save:** Click **"Finalize & Save Consultation"**.
- **Automatic Actions:** Generates consultation code `CNS-YYYYMM-XXXX`. Automatically routes lab orders to the Laboratory module (`/laboratory`) and prescription items to Pharmacy (`/pharmacy`).
- **Immutability:** Once finalized, clinical notes cannot be modified or deleted.

---

### Module 06: Pharmacy & Inventory (`/pharmacy`)
- **Purpose:** Medicine master catalogue, batch tracking with manufacturing/expiry dates, stock inwarding, FEFO stock dispensing, and reorder alerts.
- **Accessible Roles:** `SuperAdmin`, `Pharmacist`.
- **Navigation:** Left sidebar $\rightarrow$ **"Pharmacy"** or URL `/pharmacy`.
- **Tabs:** `Inventory`, `Stock Inward`, `Dispense Medicine`.
- **Primary Buttons:**
  - `+ Add Medicine`: Adds new medicine to master catalogue.
  - `+ Inward Batch`: Records incoming stock batch.
  - `+ Dispense`: Dispenses medicines to patient.
- **Form Fields:**
  - *Add Medicine:* Brand Name, Generic Name, Category (`Tablet`, `Syrup`, `Injection`, `Capsule`, `Ointment`, `Drops`), Strength (e.g., `500mg`), Unit (`Pcs`, `Strip`, `Bottle`), Manufacturer, Minimum Reorder Level.
  - *Add Batch:* Medicine Selection, Batch Number (e.g., `BAT-2026-X1`), Expiry Date, Purchase Rate, Selling Price, Quantity Received.
  - *Dispense:* Patient Selection, Medicine Selection, Batch Selection (shows available stock and expiry date), Quantity to Dispense.
- **How to Save:** Click **"Save Medicine"**, **"Inward Stock"**, or **"Confirm Dispense"**.
- **Automatic Actions:** Enforces First-Expired-First-Out (FEFO). Dispensing automatically deducts inventory from `medicine_batches` and creates an automatic pharmacy billing invoice in `/billing`.
- **Common Mistakes:** Entering batches with expired or near-expiry dates. The system flags batches expiring within 90 days.

---

### Module 07: Laboratory (`/laboratory`)
- **Purpose:** Diagnostic test catalog, specimen collection, barcode tracking, pathologist result entry, verification, and report release.
- **Accessible Roles:** `SuperAdmin`, `Laboratory`.
- **Navigation:** Left sidebar $\rightarrow$ **"Laboratory"** or URL `/laboratory`.
- **Tabs:** `Orders Queue`, `Test Catalog`.
- **Primary Buttons:**
  - `+ Add Lab Test`: Defines new diagnostic test in catalogue.
  - `Collect Sample`: Records sample draw and generates sample barcode.
  - `Enter Results`: Opens result entry sheet.
  - `Verify & Release`: Pathologist approval.
  - `Print Lab Report`: Generates patient diagnostic report.
- **Form Fields:**
  - *Test Catalog:* Test Code (e.g., `CBC-01`, `LIPID-01`), Test Name, Category (`Hematology`, `Biochemistry`, `Microbiology`, `Serology`), Sample Type (`Whole Blood (EDTA)`, `Serum`, `Urine`), Price, Turnaround Hours, Normal Reference Range, Units.
  - *Result Entry:* Measured Value, Abnormal Flag Checkbox, Remarks.
- **Workflow Actions:**
  1. Status starts at `ordered`.
  2. Click `Collect Sample` $\rightarrow$ status becomes `sample_collected` with unique sample barcode.
  3. Click `Enter Results` $\rightarrow$ status becomes `in_progress`.
  4. Click `Verify & Release` $\rightarrow$ status becomes `completed`.
- **Common Mistakes:** Releasing reports before pathologist verification. The system blocks report printing until status is `completed`.

---

### Module 08: Billing & POS (`/billing`)
- **Purpose:** Front-desk point of sale, cashier shift register, invoice generation, cash/card payment collection, thermal receipt printing, and refunds.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Accountant`.
- **Navigation:** Left sidebar $\rightarrow$ **"Billing"** or URL `/billing`.
- **Primary Buttons:**
  - `Open Shift` / `Close Shift`: Opens or closes the cashier's daily cash drawer.
  - `Process Payment`: Records payment against an invoice.
  - `Issue Refund`: Reverses payment with manager approval.
  - `Print Receipt`: Prints 80mm/58mm thermal receipt.
- **Form Fields:**
  - *Shift Register:* Opening Float Cash Amount (e.g., `5000.00`), Shift Notes. When closing: Counted Cash in Drawer. System reports discrepancy (`Over` / `Short`).
  - *Payment:* Invoice Selection, Amount Paid, Payment Method (`cash`, `card`, `bank_transfer`, `online`), Reference/Transaction Number, Notes.
  - *Refund:* Invoice ID, Refund Amount, Reason (minimum 5 characters), Payment Method (`cash` or `bank`).
- **Automatic Actions:** Cash shift tracking links every payment to the logged-in cashier. Payments automatically post balanced journal entries:
  - Cash payment: Debit `1010` (Cash in Hand), Credit Revenue (`4010`–`4040`).
  - Bank/Card payment: Debit `1020` (Bank), Credit Revenue (`4010`–`4040`).
  - Refunds automatically debit revenue and credit cash/bank, adjusting `chart_of_accounts.current_balance`.
- **Common Mistakes:** Trying to collect payment without opening an active shift. The system prompts the cashier to open a shift first.

---

### Module 09: Finance & Accounting (`/finance`)
- **Purpose:** GAAP/IFRS Chart of Accounts, general ledger, balanced double-entry journals, trial balance, and clinic operational expense tracking.
- **Accessible Roles:** `SuperAdmin`, `Accountant`.
- **Navigation:** Left sidebar $\rightarrow$ **"Finance"** or URL `/finance`.
- **Tabs:** `Chart of Accounts`, `Journal Entries`, `Expenses`.
- **Primary Buttons:**
  - `+ Add Account`: Creates new general ledger account.
  - `+ Record Expense`: Records clinic operational payout.
  - `+ New Journal Entry`: Posts manual double-entry voucher.
- **Form Fields:**
  - *Add Account:* Account Code (e.g., `1010`, `5070`), Account Name, Account Type (`Asset`, `Liability`, `Equity`, `Revenue`, `Expense`).
  - *Record Expense:* Category (`Clinic Rent & Lease`, `Electricity & Utilities`, `Medical Supplies`, `Maintenance`, `Software & IT`), Payee, Amount, Payment Method (`cash`, `bank`), Account Code, Description.
  - *Manual Journal:* Narration, Reference ID, Lines Table (Account Code, Debit Amount, Credit Amount, Line Description). Minimum 2 lines.
- **Integrity Rule:** `postJournalEntry` enforces Total Debit == Total Credit. If unbalanced, the transaction is rejected with HTTP 400.
- **Automatic Actions:** Running balance of each account updates automatically upon posting.

---

### Module 10: Procurement & Suppliers (`/procurement`)
- **Purpose:** Supplier vendor registry, purchase orders (PO), Goods Receipt Notes (GRN), and stock inward accounts payable.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Pharmacist`.
- **Navigation:** Left sidebar $\rightarrow$ **"Procurement"** or URL `/procurement`.
- **Tabs:** `Purchase Orders`, `Suppliers`, `Goods Receipt Notes (GRN)`.
- **Primary Buttons:**
  - `+ Add Supplier`: Registers vendor details.
  - `+ Create Purchase Order`: Generates formal purchase order.
  - `+ Process GRN`: Inwards received shipments against a PO.
- **Form Fields:**
  - *Supplier:* Supplier Name, Contact Person, Phone, Email, Address, Tax/NTN Number.
  - *Purchase Order:* Supplier Selection, Expected Delivery Date, Item Lines (Medicine/Supply, Quantity, Expected Unit Cost).
  - *GRN:* PO Number, Supplier Invoice Number, Delivery Challan, Received Items, Batch Numbers, Expiry Dates, Actual Received Quantities.
- **Automatic Actions:** Approving a GRN automatically:
  1. Updates pharmacy stock in `medicine_batches`.
  2. Posts accounting entry: Debit `1040` (Inventory Asset), Credit `2010` (Accounts Payable Liability).

---

### Module 11: HR & Payroll (`/hr`)
- **Purpose:** Employee records, daily attendance tracking, monthly salary calculation, payroll approvals, and payslip printing.
- **Accessible Roles:** `SuperAdmin`, `Admin`.
- **Navigation:** Left sidebar $\rightarrow$ **"HR & Payroll"** or URL `/hr`.
- **Tabs:** `Staff Directory`, `Daily Attendance`, `Monthly Payroll`.
- **Primary Buttons:**
  - `+ Add Employee`: Enrolls staff member.
  - `Record Attendance`: Logs daily clock-in / clock-out.
  - `Generate Monthly Payroll`: Computes salary drafts.
  - `Approve & Disburse`: Approves payroll and records financial disbursement.
  - `Print Payslip`: Prints individual employee salary slip.
- **Form Fields:**
  - *Employee:* First Name, Last Name, Department, Designation, Basic Salary, CNIC, Phone, Email, Hire Date.
  - *Attendance:* Employee, Date, Clock-in Time, Clock-out Time, Status (`present`, `absent`, `late`, `on_leave`), Verification Method (`biometric`, `manual`).
  - *Payroll:* Month, Year, Bonus/Allowances, Deductions.
- **Automatic Actions:** Disbursing payroll updates status to `paid` and posts journal entry: Debit `5020` (Salaries Expense), Credit `1020` (Operating Bank Account).

---

### Module 12: Fixed Assets (`/assets`)
- **Purpose:** Fixed asset register, biomedical equipment tracking, maintenance schedules, and asset disposal.
- **Accessible Roles:** `SuperAdmin`, `Admin`.
- **Navigation:** Left sidebar $\rightarrow$ **"Fixed Assets"** or URL `/assets`.
- **Primary Buttons:**
  - `+ Add Asset`: Registers equipment or property.
  - `Record Maintenance`: Logs servicing or calibration.
- **Form Fields:**
  - *Asset:* Asset Name (e.g., `GE Ultrasound Pro 5000`), Category (`medical_equipment`, `IT`, `furniture`, `building`, `vehicle`), Location, Custodian, Serial Number, Purchase Date, Purchase Cost, Useful Life (Years), Salvage Value.
  - *Maintenance:* Asset Selection, Maintenance Type (`routine`, `repair`, `calibration`), Performed By, Service Cost, Next Due Date, Service Report.
- **Automatic Actions:** Generates unique Asset Tag Code (e.g., `AST-001`).

---

### Module 13: Operations & Services (`/operations`)
- **Purpose:** Clinical services catalog (dressings, injections, nebulization, ECG, minor surgery), procedure requests, and nursing task execution.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Doctor`.
- **Navigation:** Left sidebar $\rightarrow$ **"Operations"** or URL `/operations`.
- **Tabs:** `Procedure Requests`, `Services Catalog`.
- **Primary Buttons:**
  - `+ Add Service`: Adds clinical procedure to price list.
  - `+ New Request`: Orders procedure for patient.
  - `Mark Completed`: Updates procedure status.
- **Form Fields:**
  - *Service Catalog:* Service Code, Service Name (e.g., `Nebulization Therapy`), Department, Standard Charge.
  - *Procedure Request:* Patient, Service, Priority, Operating Notes.

---

### Module 14: CRM & Complaints (`/crm`)
- **Purpose:** Patient satisfaction surveys, feedback ratings, grievance ticketing, and service resolution.
- **Accessible Roles:** `SuperAdmin`, `Admin`.
- **Navigation:** Left sidebar $\rightarrow$ **"CRM & Grievances"** or URL `/crm`.
- **Tabs:** `Complaints & Tickets`, `Patient Feedback`.
- **Primary Buttons:**
  - `+ Record Complaint`: Files patient grievance ticket.
  - `+ Submit Feedback`: Records patient rating (1 to 5 stars).
  - `Resolve Ticket`: Logs resolution action and closes ticket.
- **Form Fields:**
  - Patient Selection, Category (`Doctor Care`, `Pharmacy Delay`, `Billing Discrepancy`, `Staff Behavior`, `Facility Cleanliness`), Subject, Detailed Description, Priority (`low`, `medium`, `high`, `urgent`).
- **Resolution:** Manager enters resolution notes and updates status to `in_progress`, `resolved`, or `closed`.

---

### Module 15: Reports & Analytics (`/reports`)
- **Purpose:** Executive management reports, financial summaries, OPD patient census, and pharmacy stock reports.
- **Accessible Roles:** `SuperAdmin`, `Admin`, `Accountant`.
- **Navigation:** Left sidebar $\rightarrow$ **"Reports"** or URL `/reports`.
- **Primary Controls:**
  - Report Type Selector: `Financial Summary`, `Clinical OPD Census`, `Pharmacy Stock Movements`.
  - Date Range Filters: From Date and To Date.
  - `Export CSV`: Downloads raw spreadsheet data.
  - `Print Report`: Formats report for PDF/printer.
- **Metrics Displayed:**
  - Total Billed vs Total Collected vs Outstanding Receivables.
  - Total Operating Expenses & Net Cash Flow.
  - Patient Volume by Doctor and Department.
  - Top Dispensed Medicines & Near-Expiry Batches.

---

### Module 16: Administration & Security (`/administration`)
- **Purpose:** System configuration, staff user provisioning, password resets, role-permission matrix, clinic profile, and append-only audit trail.
- **Accessible Roles:** `SuperAdmin`, `Admin`.
- **Navigation:** Left sidebar $\rightarrow$ **"Administration"** or URL `/administration`.
- **Tabs:** `Users`, `Roles`, `Departments`, `Designations`, `Branches`, `Settings`, `Audit Logs`.
- **Key Administrative Workflows:**
  - Add or deactivate staff accounts.
  - Reset user password (opens modal with password confirmation and show/hide toggle).
  - Modify module-level permissions for any role.
  - Review immutable `Audit Logs` (tracks User ID, Action, Timestamp, IP Address, Modified Record ID).

---

## 3. COMPLETE REAL CLINIC WORKFLOWS (STEP-BY-STEP)

```mermaid
flowchart TD
    A1["Patient Arrives"] --> A2["Front Desk Registration (/patients)"]
    A2 --> A3["Book Appointment (/appointments)"]
    A3 --> A4["Issue Queue Token (/reception)"]
    A4 --> A5["Doctor Consultation & Vitals (/consultations)"]
    A5 --> B1{"Diagnostic Needed?"}
    B1 -- Yes --> B2["Lab Order Placed (/laboratory)"]
    B2 --> B3["Sample Collection & Barcode"]
    B3 --> B4["Result Entry & Pathologist Verification"]
    B4 --> B5["Release Diagnostic Report"]
    B5 --> C1["Doctor Finalizes Rx"]
    B1 -- No --> C1
    C1 --> C2["Pharmacy Dispensing (/pharmacy)"]
    C2 --> C3["FEFO Batch Deduction"]
    C3 --> D1["Billing & Payment (/billing)"]
    D1 --> D2["Cash/Card Payment & Receipt Print"]
    D2 --> D3["Auto-Journal Posted to Ledger (/finance)"]
```

### Workflow A: Patient Journey to Doctor Consultation
1. **Patient Registration (Manual):** Front desk searches for the patient by phone or CNIC in `/patients`. If new, clicks `+ Register Patient`, enters demographics, and saves. Patient is assigned permanent `MRN`.
2. **Appointment Booking (Manual):** Staff opens `/appointments`, clicks `+ Book Appointment`, selects the patient, assigns a consulting doctor, date, and slot.
3. **Queue Check-In (Manual):** Patient arrives at clinic. Receptionist opens `/reception`, selects the patient and doctor, clicks `Issue Token`, and hands the patient their printed token slip (e.g., `Q-005`).
4. **Doctor Consultation (Manual):** The doctor opens `/consultations`, views waiting patients, opens the consultation encounter, enters vitals (BP, pulse, temp), diagnosis, and clinical notes.
5. **Prescription (Manual):** Doctor adds medicines to the prescription builder with dosage and frequency.
6. **Automatic Output:** Saving the consultation locks the EMR record, displays the visit in patient history, and routes prescribed medicines to the Pharmacy dispense list.

### Workflow B: Laboratory Investigation Flow
1. **Lab Order Placement (Manual):** Doctor selects required lab tests in the consultation form (e.g., `Fasting Blood Sugar` and `Lipid Profile`).
2. **Order Appearance (Automatic):** The order appears immediately in `/laboratory` under `Orders Queue` with status `ordered`.
3. **Specimen Collection (Manual):** Phlebotomist draws sample, clicks `Collect Sample`, and verifies sample container (e.g., `Whole Blood EDTA`).
4. **Barcode Assignment (Automatic):** System assigns unique sample tracking number (e.g., `SMP-202611-0001`).
5. **Result Entry (Manual):** Lab technician analyzes sample, clicks `Enter Results`, and inputs measured values. Values outside reference ranges are flagged.
6. **Verification & Release (Manual):** Pathologist reviews results and clicks `Verify & Release`.
7. **Report Printing (Manual):** Status becomes `completed`. Staff clicks `Print Lab Report` to hand official report to patient.

### Workflow C: Pharmacy Supply Chain & Dispensing Flow
1. **Medicine Catalogue (Manual):** Pharmacist defines medicine in `/pharmacy` with brand name, generic name, category, and minimum reorder quantity.
2. **Purchase Order (Manual):** When stock is low, purchasing manager creates a PO in `/procurement`.
3. **Goods Receipt Note (Manual):** Supplier delivers shipment. Pharmacist opens `/procurement`, processes GRN, and enters batch numbers and expiry dates.
4. **Stock Addition & AP Posting (Automatic):** Stock is added to `medicine_batches`, and journal entry debits `1040` (Inventory) and credits `2010` (Accounts Payable).
5. **FEFO Dispense (Manual):** Patient presents prescription at pharmacy counter. Pharmacist selects patient, chooses prescribed drug, and selects the batch closest to expiration.
6. **Stock Reduction & Billing (Automatic):** System deducts dispensed quantity from inventory and creates an invoice in `/billing`.

### Workflow D: Billing, Payment & Shift Reconciliation Flow
1. **Shift Opening (Manual):** At shift start, cashier opens `/billing`, clicks `Open Shift`, enters opening float cash (e.g., `5000.00`), and confirms.
2. **Invoice Generation (Automatic):** When consultations, lab tests, or pharmacy items are ordered, invoices appear in `/billing` under `Invoices` list.
3. **Payment Collection (Manual):** Cashier clicks `Process Payment`, enters amount tendered, selects payment method (`cash`, `card`, `bank`), and clicks `Confirm Payment`.
4. **Receipt Printing (Manual):** System prompts to print 80mm thermal receipt.
5. **Accounting Synchronization (Automatic):** Payment automatically posts to General Ledger: Debits Cash (`1010`) or Bank (`1020`), Credits Consultation/Pharmacy/Lab Revenue (`4010`–`4040`).
6. **Shift Closing (Manual):** At end of shift, cashier counts physical cash in drawer, clicks `Close Shift`, and enters counted amount. System displays discrepancy if any.

### Workflow E: Chart of Accounts & General Ledger Flow
1. **Account Setup (Manual):** Accountant opens `/finance` $\rightarrow$ `Chart of Accounts` and verifies active accounts (`1010` Cash, `1020` Bank, `1040` Inventory, `2010` Payables, `4010`–`4040` Revenues, `5020` Salaries, `5070` Expenses).
2. **Automatic Postings:** System automatically records debits and credits during billing, refunds, GRN, and payroll.
3. **Manual Journal Adjustment (Manual):** For depreciation or adjustments, accountant clicks `+ New Journal Entry`, enters balanced debit/credit lines, and posts.
4. **Ledger Review (Manual):** Accountant clicks `Journal Entries` tab to view detailed audit trail and drill into debit/credit line items.

### Workflow F: Supplier Procurement & Invoicing Flow
1. **Supplier Registration (Manual):** Manager registers vendor in `/procurement` $\rightarrow$ `Suppliers`.
2. **Issue PO (Manual):** Purchasing officer creates PO in `/procurement` $\rightarrow$ `Purchase Orders` with required quantities.
3. **PO Approval (Manual):** Administrator approves the PO.
4. **Receive Goods / GRN (Manual):** When shipment arrives, storekeeper records GRN with batch details and supplier invoice number.
5. **Financial Liability (Automatic):** System creates credit entry to `2010` (Accounts Payable) and debit entry to `1040` (Inventory).

### Workflow G: Staff Attendance & Monthly Payroll Flow
1. **Enroll Employee (Manual):** HR registers staff member in `/hr` $\rightarrow$ `Staff Directory` with agreed basic salary.
2. **Daily Attendance (Manual / Biometric):** Staff clocks in and out daily via `/hr` $\rightarrow$ `Daily Attendance`.
3. **Draft Payroll (Manual):** At month-end, HR manager clicks `Generate Monthly Payroll` for the period. System compiles working days and calculates net salary.
4. **Approve & Disburse (Manual):** Administrator clicks `Approve & Disburse`.
5. **Ledger Update (Automatic):** System updates payroll status to `paid` and posts journal entry: Debits `5020` (Salaries Expense) and Credits `1020` (Bank Account).

### Workflow H: Fixed Asset Lifecycle Flow
1. **Capitalize Asset (Manual):** Asset manager enters medical equipment in `/assets` with purchase cost, serial number, and location.
2. **Tag Generation (Automatic):** Asset tag code (e.g., `AST-001`) is issued.
3. **Maintenance (Manual):** Biomedical technician performs calibration, opens `/assets`, and clicks `Record Maintenance`.
4. **Decommissioning (Manual):** When equipment reaches end of useful life, status is updated to `disposed`.

### Workflow I: CRM Grievance & Resolution Flow
1. **Feedback Collection (Manual):** Patient feedback is recorded in `/crm` (star rating and comments).
2. **Grievance Ticket (Manual):** If patient reports an issue, staff logs ticket with category and priority.
3. **Investigation & Action (Manual):** Clinic manager investigates incident, enters resolution remarks, and marks ticket `resolved` or `closed`.

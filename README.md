# Dispensary ERP — Clinical, Healthcare & Pharmacy Management System

A complete, production-grade, full-stack Dispensary / Clinic Management ERP built with **Next.js (App Router, JavaScript Only)**, **Tailwind CSS**, and **MySQL 8.4**.

---

## 1. Installed Technology Versions

| Technology / Package | Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | `v22.14.0` | Server runtime |
| **Next.js** | `14.2.18` (App Router) | Full-stack React framework (JavaScript only) |
| **React & React-DOM** | `18.3.1` | User interface library |
| **MySQL Server** | `8.4.11` | Relational database management system |
| **mysql2/promise** | `^3.11.4` | High-performance MySQL connection pool & queries |
| **Tailwind CSS** | `^3.4.15` | Modern healthcare UI styling system |
| **jose** | `^5.9.6` | Secure cryptographic session tokens & JWT verification |
| **bcryptjs** | `^2.4.3` | One-way password hashing (salt rounds: 10) |
| **Zod** | `^3.23.8` | Strict runtime schema & data validation |
| **Lucide React** | `^0.460.0` | Comprehensive medical & UI icons |
| **Recharts** | `^2.13.3` | Financial, clinical & operational chart analytics |
| **jsbarcode / qrcode**| `^3.11.6` / `^1.5.4`| Clinical barcode and QR code generation |
| **jspdf / autotable** | `^2.5.2` / `^3.8.4` | Client document & print exports |
| **xlsx** | `^0.18.5` | Spreadsheet and CSV analytics exports |

---

## 2. Complete Project Architecture & Structure

```
dispensary-erp/
├── jsconfig.json                  # Path alias resolution (@/* -> src/*)
├── next.config.js                 # Next.js configuration
├── tailwind.config.js             # Healthcare medical color palette
├── postcss.config.js              # PostCSS plugins
├── .eslintrc.json                 # ESLint configuration
├── .env.example                   # Environment configuration template
├── .env.local                     # Local environment settings
├── scripts/
│   ├── init-db.js                 # Database schema initialization runner
│   └── test-workflows.js          # Automated end-to-end workflow verification suite
└── src/
    ├── app/
    │   ├── layout.js              # Root layout & meta tags
    │   ├── globals.css            # Custom scrollbars & print styling
    │   ├── page.js                # Root redirect router
    │   ├── login/page.js          # Authentication portal
    │   ├── setup/page.js          # System health check & setup wizard
    │   ├── dashboard/page.js      # Executive KPI & analytics telemetry
    │   ├── patients/page.js       # Module 01: Patient Master Registry
    │   ├── doctors/page.js        # Module 02: Doctors, Specialties & Rosters
    │   ├── appointments/page.js   # Module 03: Appointments & Scheduling
    │   ├── reception/page.js      # Module 04: Token, Queue & Receptionist Desk
    │   ├── consultations/page.js  # Module 05: Consultations & EMR Workspace
    │   ├── pharmacy/page.js       # Module 06: Pharmacy & FEFO Stock Inventory
    │   ├── laboratory/page.js     # Module 07: Laboratory & Sample Management
    │   ├── billing/page.js        # Module 08: Billing, POS & Cash Shifts
    │   ├── finance/page.js        # Module 09: Finance, COA & General Ledger
    │   ├── procurement/page.js    # Module 10: Procurement, Suppliers & Stores
    │   ├── hr/page.js             # Module 11: Human Resources, Attendance & Payroll
    │   ├── assets/page.js         # Module 12: Fixed Assets & Calibration
    │   ├── operations/page.js     # Module 13: Clinic Operations & Procedures
    │   ├── crm/page.js            # Module 14: CRM, Feedback & Grievances
    │   ├── reports/page.js        # Module 15: Analytics & Custom CSV Reports
    │   ├── administration/page.js # Module 16: Security, Users & System Audit
    │   └── api/                   # Complete REST Route Handlers
    ├── components/
    │   ├── layout/                # Sidebar, Navbar, AppLayout
    │   ├── ui/                    # Card, Badge, Button, Modal
    │   └── print/                 # PrintPrescription, PrintInvoice, PrintLabReport
    └── lib/
        ├── db.js                  # MySQL pool & transaction runner
        ├── auth.js                # JWT session cookies & bcrypt
        ├── authorization.js       # Role-based access control (RBAC)
        ├── audit.js               # Centralized audit logger
        ├── security.js            # API responses & sanitization
        ├── utilities.js           # Sequential ID generators & journal posting
        ├── validation.js          # Zod validation schemas
        └── schema.sql             # Complete normalized MySQL DDL definitions
```

---

## 3. Implemented Modules (All 16 Modules)

1. **Patient Registration & Master Record**:
   - Sequential Medical Record Number (`MRN-YYYY-XXXX`) generation
   - Comprehensive demographics, CNIC, contacts, emergency contacts, blood group
   - Duplicate phone / CNIC detection with authorized override
   - Allergy profile warnings, chronic conditions, and visit history chronology
   - Printable Patient Identification Card

2. **Doctors, Specialties & Clinical Rosters**:
   - Specialist registration with `DOC-XXX` code assignment
   - Consultation fee schedules, room allocations, department categorizations
   - Weekly shift duty rosters (Monday – Sunday) with patient limits
   - Workload and visit completion statistics

3. **Appointments & Scheduling**:
   - Walk-in, telephone, and front-desk booking channels
   - Double-booking conflict detection engine
   - Slot buffers, rescheduling, cancellation reason logs, and no-show tracking

4. **Token, Queue & Reception**:
   - Configurable token series (`TKN-XXX`) per physician per day
   - Priority handling: Normal, Emergency, Elderly, VIP
   - State transitions: `waiting`, `calling`, `with_doctor`, `hold`, `recall`, `skipped`, `completed`, `transferred`
   - Real-time Doctor Chamber Calling Display interface
   - Printable thermal queue token slip

5. **Consultation & Electronic Medical Records (EMR)**:
   - Chief complaints, detailed clinical notes, and ICD-style diagnosis recording
   - Vital signs monitoring: Blood Pressure, Pulse, Temperature, Weight, Height, SpO2
   - Multi-item prescription builder with dosage, frequency, and duration
   - Laboratory investigation ordering directly from consultation
   - Automated consultation billing invoice generation
   - Professional Prescription (Rx) Print sheet with physician signature box

6. **Pharmacy & Medicine Inventory**:
   - Medicine Master: Brand name, generic salt, strength, dosage form, manufacturer
   - First-Expired-First-Out (FEFO) batch inventory allocation
   - Transaction-safe dispensing preventing negative stock or expired batch issues
   - Immutable double-entry Stock Movement Ledger
   - Minimum reorder level alerts and expiry warning notifications (<90 days)

7. **Laboratory & Sample Management**:
   - Standard clinical test catalog (CBC, ESR, Blood Sugar, LFT, RFT, Lipid Profile, Urine RE, Typhidot)
   - Diagnostic order intake, automated barcoded sample accessioning (`SMP-YYYYMM-XXXX`)
   - Observation result entry with biological reference ranges
   - Clinical flag grading: Normal, Abnormal, Critical
   - Technologist internal verification and Pathologist authorized report release
   - Official Diagnostic Laboratory Report Print layout

8. **Billing, POS & Cash Management**:
   - Consultation, pharmacy, lab test, procedure, and consolidated invoices
   - Multi-channel payments: Cash, Credit/Debit Card, Bank Transfer, Online
   - Prevention of duplicate payment posting and overpayment validation
   - Cashier shift drawer opening, closing, expected cash calculation, and discrepancy audit
   - Official Patient Billing Receipt print slip

9. **Finance & Accounting (Double-Entry Engine)**:
   - Chart of Accounts with Assets, Liabilities, Equity, Revenue, Expenses
   - Strict double-entry balance check: `Sum(Debits) === Sum(Credits)`
   - Automated posting from billing receipts, GRN vendor payables, expenses, and payroll
   - Operating expense management and cash/bank disbursements

10. **Procurement, Suppliers & Stores**:
    - Supplier vendor master with real-time Accounts Payable balance tracking
    - Purchase Orders (PO) creation, approvals, and status tracking
    - Goods Receipt Notes (GRN): Physical stock ingestion, batch initialization, and AP liability posting
    - General consumables store inventory (syringes, gloves, cleaning, stationery) with departmental issuance

11. **Human Resources & Biometric**:
    - Employee master directory, departments, designations, and contract salaries
    - Daily attendance logging with biometric and manual verification methods
    - Monthly payroll calculation, allowance additions, and tax/advance deductions
    - Executive payroll approval and automated accounting bank disbursement posting
    - Official Staff Salary Payslip print slip

12. **Fixed Assets & Maintenance**:
    - Capitalized asset register: Medical devices, IT hardware, clinic fixtures, vehicles
    - Serial number, room location, custodian, and initial purchase cost tracking
    - Useful life and salvage value straight-line depreciation calculator
    - Calibration and corrective maintenance service logs

13. **Clinic Operations & Service Management**:
    - Master catalogue of clinical nursing procedures and minor OT services
    - Procedure scheduling (dressings, injections, vaccinations, nebulizations)
    - Departmental handoff and automated procedure invoice creation

14. **CRM, Communication & Feedback**:
    - 5-star patient satisfaction feedback logging across clinic departments
    - Formal grievance/complaint ticket tracking with priority and resolution audits
    - Scheduled patient follow-up review queue

15. **Dashboards, Reports & Analytics**:
    - 100% database-calculated metrics (zero hardcoded values)
    - Interactive Recharts monthly financial inflow area charts and revenue distribution donuts
    - Live active queue monitors and low-stock inventory telemetry
    - Date-range filterable reports with one-click CSV / Excel exports

16. **Security, Administration & Integrations**:
    - User management with password hashing (bcryptjs) and session management (jose)
    - 11 pre-configured system roles with module-level permissions
    - Comprehensive immutable audit trail logging user, timestamp, module, action, record ID, and JSON delta
    - Clinic identity, currency, and numbering settings configuration

---

## 4. Cross-Module Workflows (A through H)

- **Workflow A**: Patient Registration (`/patients`) → Appointment Booking (`/appointments`) → Reception Check-in (`/reception`) → Chamber Calling → Consultation Visit (`/consultations`) → Visit Closure & Auto-Billing.
- **Workflow B**: Consultation → Prescription Generation → Pharmacy (`/pharmacy`) → FEFO Batch Selection → Stock Deduction & Ledger Entry → POS Invoice → Payment Posting (`/billing`).
- **Workflow C**: Consultation → Lab Order (`/laboratory`) → Sample Accessioning → Result Observation Entry → Technologist Verification → Pathologist Report Release → Lab Billing.
- **Workflow D**: Purchase Request → PO Generation (`/procurement`) → Goods Receipt Note (GRN) → Batch Inventory Ingestion → Supplier AP Liability Update → Balanced Accounting Journal.
- **Workflow E**: Invoice Creation → Payment Collection → Cash/Bank Ledger Debit → Revenue Account Credit → Balanced Double-Entry Journal (`/finance`).
- **Workflow F**: Staff Onboarding (`/hr`) → Biometric Attendance Log → Monthly Payroll Calculation → Salary Approval → Bank Payout Journal → Printable Payslip.
- **Workflow G**: Fixed Asset Capitalization (`/assets`) → Location & Custodian Allocation → Calibration/Maintenance Log → Annual Depreciation Adjustment.
- **Workflow H**: Patient Follow-up Scheduling → Grievance Complaint Ticket Intake (`/crm`) → Investigation & Resolution Audit Log.

---

## 5. Exact Commands to Run the Application

### A. Initialize / Reset Database Schema
```powershell
npm run db:init
```

### B. Run End-to-End Workflow Verification Suite
```powershell
npm run test:e2e
```

### C. Build for Production
```powershell
npm run build
```

### D. Start Production Server
```powershell
npm run start
```
*Application runs on http://localhost:3000*

### E. Start Development Server
```powershell
npm run dev
```

---

## 6. Real-Client Onboarding Steps

1. **Verify Database Connection**:
   - Ensure MySQL 8+ is running locally or on your remote host.
   - Verify `.env.local` credentials.
2. **Access Setup or Login**:
   - Navigate to `http://localhost:3000/login`.
   - Log in using the default SuperAdmin credentials:
     - **Username**: `admin`
     - **Password**: `Admin@123456`
3. **Configure Clinic Identity**:
   - Navigate to `/administration` -> **Clinic Configuration**.
   - Update Clinic Name, Tagline, Phone, Email, Address, and Currency Symbol.
4. **Provision Staff & Specialists**:
   - Register Doctors under `/doctors`.
   - Onboard operational staff under `/administration` (Receptionists, Pharmacists, Lab Technicians, Accountants).
5. **Begin Live Clinical Care**:
   - Register incoming patients under `/patients`.
   - Issue queue tokens at `/reception`.
   - Record physician consultations at `/consultations`.

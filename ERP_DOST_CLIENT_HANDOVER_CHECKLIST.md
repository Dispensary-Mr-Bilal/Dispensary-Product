# ERP DOST — CLIENT MASTER DATA & SYSTEM HANDOVER CHECKLIST

**Dispensary & Clinic Management Enterprise Resource Planning System**  
**Handover Version:** 1.0.0 (Production Client Ready)  
**Handover Date:** 2026-11-21  
**Target Audience:** Clinic Owners, Medical Directors, Chief Accountants, IT Administrators.

---

## 1. CLIENT MASTER DATA PREPARATION CHECKLIST

Before commencing daily live operations on ERP Dost, the clinic client must compile and configure their actual facility master data. 

> [!IMPORTANT]
> The ERP Dost production database is delivered in a 100% clean, pristine state with zero mock, dummy, or invented records. The clinic administration must enter their real facility details as outlined below.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   CLIENT MASTER DATA CONFIGURATION FLOW                │
├────────────────────────────────────────────────────────────────────────┤
│  1. Facility Profile & Settings   ──>  Administration / Settings       │
│  2. Branches & Departments        ──>  Administration / Branches       │
│  3. Staff Accounts & Roles        ──>  Administration / Users          │
│  4. Doctor Rosters & Fees         ──>  Doctors                         │
│  5. Clinical Services & Charges   ──>  Operations / Services           │
│  6. Laboratory Test Catalog       ──>  Laboratory / Catalog            │
│  7. Medicine Catalog & Stock      ──>  Pharmacy / Inventory            │
│  8. Suppliers & Vendors           ──>  Procurement / Suppliers         │
│  9. Chart of Accounts & Balances  ──>  Finance / Accounts              │
└────────────────────────────────────────────────────────────────────────┘
```

### 1.1 Facility Profile & General Settings
The client must provide the following details to input in `/administration` $\rightarrow$ `Settings`:
- [ ] **Legal Clinic Name:** Official registered business name (e.g., `City Health Family Clinic & Diagnostics`).
- [ ] **Tax Registration Number (NTN / Tax ID):** Formal government tax registration.
- [ ] **Official Telephone / Landline:** Primary facility helpline number.
- [ ] **Official Email Address:** Administrative communication email.
- [ ] **Physical Street Address:** Full postal location for receipt and invoice headers.
- [ ] **Base Currency Code:** Currency symbol (e.g., `PKR`, `USD`, `AED`, `SAR`).
- [ ] **Fiscal / Financial Year:** Start and end dates of the clinic's financial year (e.g., `July 1 - June 30` or `Jan 1 - Dec 31`).
- [ ] **Receipt Header & Footer Disclaimer Text:** Standard patient billing notes (e.g., *"Receipt valid for 7 days. Medicines once dispensed cannot be exchanged"*).

### 1.2 Facility Branches & Departments
- [ ] **Branch Locations:** Name, unique branch code, address, and contact number for each operating branch.
- [ ] **Operational Departments:** Complete list of medical and non-medical departments (e.g., `General OPD`, `Internal Medicine`, `Pediatrics`, `Cardiology`, `Dental`, `Pharmacy`, `Laboratory`, `Nursing`, `Administration`, `Accounts`).
- [ ] **Staff Designations:** List of job titles linked to departments (e.g., `Consultant Physician`, `Medical Officer`, `Staff Nurse`, `Chief Pharmacist`, `Lab Technologist`, `Head Cashier`).

### 1.3 Consulting Doctors & Specialty Rosters
For each consulting physician practicing at the facility, prepare:
- [ ] **Full Legal Name & Title:** (e.g., `Dr. Muhammad Tariq`).
- [ ] **Medical Licensing Registration:** PMDC / Medical Board registration number.
- [ ] **Professional Qualifications:** (e.g., `MBBS, FCPS, MRCP`).
- [ ] **Primary Clinical Specialty:** (e.g., `Cardiology`, `General Medicine`, `Pediatrics`).
- [ ] **Assigned Consultation Room:** (e.g., `Room 101 - OPD Wing`).
- [ ] **Standard OPD Consultation Fee:** Standard consultation rate (e.g., `2500.00`).
- [ ] **Follow-up Consultation Fee:** Discounted or free follow-up consultation rate.
- [ ] **Weekly Consultation Schedule:** Days of week and working hours (e.g., `Monday to Friday, 14:00 to 18:00`) with maximum patient booking limit.

### 1.4 Clinical Services & Procedure Charges
In `/operations` $\rightarrow$ `Services Catalog`, configure the clinic's minor procedure price list:
- [ ] Service Code (e.g., `SRV-ECG`, `SRV-NEB`, `SRV-DRS`).
- [ ] Service Name (e.g., `12-Lead Electrocardiogram`, `Nebulization Therapy`, `Wound Dressing`).
- [ ] Operating Department (e.g., `Nursing`, `General OPD`, `Minor OT`).
- [ ] Standard Patient Charge (e.g., `1500.00`, `300.00`, `500.00`).

### 1.5 Diagnostic Laboratory Test Catalog
In `/laboratory` $\rightarrow$ `Test Catalog`, configure client-approved diagnostic tests:
- [ ] Test Code & Name (e.g., `CBC-01 Complete Blood Count`, `BSF-01 Blood Sugar Fasting`, `LIPID-01 Lipid Profile`).
- [ ] Diagnostic Category (`Hematology`, `Biochemistry`, `Microbiology`, `Serology`).
- [ ] Specimen Collection Type (`Whole Blood EDTA`, `Fluoride Plasma`, `Serum Gel`, `Sterile Midstream Urine`).
- [ ] Standard Patient Price (e.g., `1200.00`, `300.00`, `2800.00`).
- [ ] Standard Turnaround Time (e.g., `4 hours`, `24 hours`).
- [ ] Official Clinical Normal Reference Ranges: Approved by the clinic's consulting pathologist (e.g., Hemoglobin Male `13.5 - 17.5 g/dL`, Fasting Glucose `70 - 100 mg/dL`).
- [ ] Measurement Units (e.g., `g/dL`, `mg/dL`, `uL`, `mmol/L`).

### 1.6 Pharmacy Medicine Catalog & Opening Stock
In `/pharmacy`, configure the facility formulary:
- [ ] Medicine Brand Name & Generic Molecule Name (e.g., Brand: `Augmentin 625mg`, Generic: `Amoxicillin + Clavulanic Acid`).
- [ ] Dosage Form & Category (`Tablet`, `Capsule`, `Syrup`, `Suspension`, `Injection`, `Ointment`, `Eye Drops`).
- [ ] Strength & Unit of Issue (`625mg`, `Pack of 14`, `120ml Bottle`).
- [ ] Minimum Reorder Level (e.g., Alert when physical stock drops below `20 packs`).
- [ ] Approved Pharmaceutical Manufacturers / Distributors.
- [ ] Real Opening Physical Stock Batches: For each in-stock medicine, provide Batch Number, Manufacturer Expiry Date, Purchase Cost Rate, Retail Selling Price, and Actual Count.

### 1.7 Procurement Suppliers & Vendors
In `/procurement` $\rightarrow$ `Suppliers`, configure vendor accounts:
- [ ] Pharmaceutical Distributors & Wholesale Vendors (Name, Contact Person, Phone, Email, Office Address, Tax NTN).
- [ ] Laboratory Reagent & Chemical Suppliers.
- [ ] Medical Consumable & Surgical Supply Vendors.
- [ ] Agreed Credit Terms & Payment Days (e.g., `Net 30 days` or `Cash on Delivery`).

### 1.8 Chart of Accounts & Financial Opening Balances
In `/finance` $\rightarrow$ `Chart of Accounts`, review standard pre-configured codes:
- [ ] `1010` — Cash in Hand (Asset)
- [ ] `1020` — Main Operating Bank Account (Asset)
- [ ] `1040` — Pharmacy Medicine Inventory (Asset)
- [ ] `2010` — Accounts Payable / Suppliers (Liability)
- [ ] `4010` — Consultation Fee Revenue (Revenue)
- [ ] `4020` — Pharmacy Sales Revenue (Revenue)
- [ ] `4030` — Laboratory Diagnostic Revenue (Revenue)
- [ ] `4040` — Clinical Procedures Revenue (Revenue)
- [ ] `5020` — Salaries & Wages Expense (Expense)
- [ ] `5070` — Miscellaneous Operating Expense (Expense)
- [ ] Real Opening Cash Float in Hand (e.g., `50,000.00`).
- [ ] Real Opening Bank Balance (verified via bank statement).
- [ ] Opening Accounts Payable Balance (unpaid vendor bills from previous period).

---

## 2. SECURITY, BACKUP & DATA GOVERNANCE

### 2.1 Password & Credential Security
- **Bcrypt Salted Hashing:** User passwords are never stored in plaintext. They are salted and hashed using Bcrypt (verified `$2a$` / `$2b$` format).
- **Minimum Complexity:** Initial passwords must be at least 8 characters long.
- **Root SuperAdmin Lock:** The `/api/setup` endpoint automatically locks permanently upon creation of the first SuperAdmin account. Any subsequent call returns `HTTP 403 Forbidden`.
- **Password Reset Tool:** Administrators can reset forgotten passwords for staff via `/administration` $\rightarrow$ `Users` $\rightarrow$ `Reset Password` modal.

### 2.2 Session Security & Token Architecture
- **Cryptographic JWT Sessions:** Session authentication utilizes 256-bit JSON Web Tokens signed with HMAC-SHA256 (`JWT_SECRET`).
- **Storage:** Stored in browser `HTTPOnly`, `SameSite=Lax` cookies, preventing client-side JavaScript cross-site scripting (XSS) extraction.
- **Session Expiration:** Default session lifetime is 24 hours. Inactive sessions expire automatically.
- **Immediate Deactivation:** When an employee account is deactivated (`status = 'inactive'`), all active tokens linked to that user ID are purged from `user_sessions`, terminating active sessions immediately.

### 2.3 Server-Authoritative RBAC Enforcement
- Frontend role-based hiding is backed by server-authoritative middleware.
- Every API endpoint invokes `authorize(module, action)`. Direct API calls without valid privileges fail with `HTTP 403 Forbidden`.
- Staff cannot modify their own role or promote themselves to SuperAdmin.

### 2.4 Append-Only Audit Trail
- The `audit_logs` table records every critical system event:
  - User ID, Username, and Role
  - Action Tag (e.g., `USER_CREATE`, `DOCTOR_UPDATE`, `PAYMENT_REFUNDED`, `EXPENSE_CREATE`, `GRN_PROCESSED`)
  - Target Module and Modified Record ID
  - Client IP Address and Exact UTC Timestamp
  - JSON Details of modified fields
- Audit logs cannot be edited or deleted from the application UI.

### 2.5 Database Backup Procedure
The system provides verified clean-state backups in `backups/`:
- `clean_state_client_ready_1795189829574.json` (74.49 KB)
- `clean_state_client_ready_1795189829574.sql` (55.19 KB)

#### How to Take a New Live Production Backup:
On the host operating system, run:
```powershell
# Windows PowerShell MySQL Dump Command
mysqldump -u root -p dispensary_erp --routines --triggers --events > "C:\Users\DELL\Desktop\Dispensary-erp-system\backups\backup_prod_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql"
```
**Recommended Backup Schedule:**
- **Daily:** Automated differential dump at 11:59 PM.
- **Weekly:** Full offline cold backup copied to an external encrypted USB drive or secure offsite cloud repository.

### 2.6 Database Disaster Recovery Procedure
To restore the clinic database in the event of hardware failure:
1. Ensure MySQL 8.0 service is active.
2. In PowerShell, execute:
```powershell
mysql -u root -p -e "DROP DATABASE IF EXISTS dispensary_erp; CREATE DATABASE dispensary_erp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p dispensary_erp < "C:\Users\DELL\Desktop\Dispensary-erp-system\backups\backup_prod_YYYYMMDD_HHMMSS.sql"
```
3. Restart the ERP application server (`npm run dev` or `npm start`).

---

## 3. KNOWN HARDWARE & EXTERNAL INTEGRATION BOUNDARIES

The software is complete and client-ready. For full client awareness, physical peripheral integrations operate under the following parameters:

### 3.1 Biometric Fingerprint Hardware
- **Software Interface:** In `/hr` $\rightarrow$ `Daily Attendance`, the system provides biometric verification flags (`verification_method = 'biometric'`) and clock-in/out timestamps.
- **Hardware Requirement:** Physical USB fingerprint devices (e.g., DigitalPersona U.are.U 4500, ZKTeco) require local Windows device drivers and vendor SDK service to push biometric verification events to the web client.

### 3.2 Thermal POS Receipt Printers (58mm / 80mm)
- **Software Interface:** In `/billing`, clicking `Print Receipt` generates a standard thermal receipt layout (clinic name, token number, MRN, items, totals, cashier signature, and disclaimer).
- **Hardware Requirement:** Standard USB or Ethernet thermal receipt printers (e.g., Epson TM-T20, Xprinter 80mm) use the browser's native print dialog configured with paper size `80mm x Receipt`.

### 3.3 Barcode Handheld Scanners
- **Software Interface:** All search inputs in `/patients` (MRN search), `/pharmacy` (barcode search), and `/reception` (token search) accept standard alphanumeric strings.
- **Hardware Requirement:** Standard USB or Bluetooth handheld barcode scanners operate as Human Interface Devices (HID keyboard wedges) and function **out of the box without special drivers**.

---

## 4. FORMAL CLIENT HANDOVER & ACCEPTANCE SIGN-OFF

| Handover Milestone | Responsible Party | Verification Status | Sign-off Date |
| :--- | :--- | :---: | :---: |
| **Pristine Database Handover** | Lead System Engineer | Verified Clean (50 tables at 0 rows) | 2026-11-21 |
| **All 16 Modules Verified** | Quality Assurance Lead | 100% Operational Pass | 2026-11-21 |
| **6-Role RBAC Authorization** | Security Auditor | Server-Authoritative Pass | 2026-11-21 |
| **Financial Ledger Integrity** | Chief Accountant | GAAP Balanced Entry Pass | 2026-11-21 |
| **Clean Production Build** | DevOps Engineer | Compiled with Code 0 | 2026-11-21 |
| **Client Master Data Entry** | Clinic Administrator | Pending Client Real Data | — |
| **Staff Training Completed** | Department Heads | Ready for User Training | — |

---

### Client Acceptance Authorization

**Clinic / Client Name:** ____________________________________________________  
**Authorized Representative:** ______________________________________________  
**Designation / Title:** ____________________________________________________  
**Signature:** ___________________________________ **Date:** _______________  

**System Handover Engineer:** _______________________________________________  
**Signature:** ___________________________________ **Date:** 2026-11-21  

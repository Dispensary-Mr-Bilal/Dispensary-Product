# DMS — CLIENT USER GUIDE & ROLE-WISE OPERATIONAL MANUAL

**Document ID:** DMS-DOC-USR-2026-002-RC2  
**System Name:** Dispensary Management System  
**System Short Name:** DMS  
**Applicable Baseline:** `dms-v1.0.0-rc.2`  
**Application Commit:** `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`  
**Preserved Prior Releases:** `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`), `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)  
**Revision Date:** November 27, 2026  
**Audience:** Healthcare Facility Administrators, Clinical Staff, Department Heads, and Operating Personnel  

---

## 1. System Access & RBAC Governance Overview

DMS (Dispensary Management System) is an enterprise healthcare management system operating under strict **Role-Based Access Control (RBAC)**, separation of clinical and financial duties, and patient privacy safeguards.

### 1.1. Technical Inventory Summary
- **Operational Modules:** 24 integrated modules covering all healthcare facility workflows.
- **Frontend Routes:** 25 application route entry points across 27 compiled Next.js route segments.
- **Backend API Endpoints:** 60 API route files providing 143 distinct endpoint-methods.
- **Selector Infrastructure:** 69 total dropdown selectors across 17 pages (43 dynamic searchable comboboxes + 26 static enumeration exceptions).
- **Canonical Roles:** Exactly 15 system roles governing 400 granular RBAC permissions.
- **Database Architecture:** 53 relational tables, 54 foreign key constraints, 22 standard Chart of Accounts ledger codes.

### 1.2. Login & Session Management
1. Navigate to the DMS Portal URL in your workstation web browser (`http://localhost:3000` during local evaluation, or your designated HTTPS production domain).
2. Enter your authorized **Username** and **Password**.
3. Click **Sign In**.
4. The system validates your credentials against the active database user directory using cryptographically salted bcrypt hashing. If your account is suspended or inactive, access is denied immediately (`401 Unauthorized`).
5. Upon successful authentication, a cryptographically signed JSON Web Token (JWT) session is issued, and you are routed directly to the dashboard tailored to your canonical role.

### 1.3. The 15 Canonical Roles & Separation of Duties
DMS recognizes exactly 15 canonical roles with strict separation of clinical, financial, diagnostic, and administrative responsibilities:

```mermaid
graph TD
    subgraph "Clinical Governance & Care"
        MD["MedicalDirector - Clinical Quality & Department Governance"]
        DOC["Doctor - Clinical Consultations & Prescriptions"]
        NUR["Nurse - Vitals Intake & Patient Triage"]
    end
    subgraph "Diagnostics & Dispensary"
        LT["LabTechnician - Specimen Measurement Entry"]
        LV["LabVerifier - Certified Diagnostic Sign-Off"]
        LA["LabAdmin - Test Catalog & Tariff Setup"]
        PH["Pharmacist - FEFO Dispensing & Batch Inward"]
    end
    subgraph "Front Desk & Administration"
        REC["Receptionist - Patient Intake & Queue Tokens"]
        ADM["Admin - Facility Operations & User Accounts"]
        SA["SuperAdmin - Enterprise System Oversight"]
        HRM["HRManager - Staff Directory & Attendance"]
    end
    subgraph "Finance, Cash & Materials"
        CSH["Cashier - Point of Sale Billing & Shifts"]
        ACC["Accountant - General Ledger & Financial Reports"]
        AUD["Auditor - Read-Only Transaction Inspection"]
        INVM["InventoryManager - Warehouse Stock & Asset Register"]
    end
```

---

## 2. Searchable Combobox & Dropdown User Guide

DMS utilizes an enterprise combobox selector system (`SearchableSelect.js`) across all dynamic selection workflows to handle extensive healthcare catalogs (doctors, patients, departments, medicines, tests, accounts, and suppliers) efficiently.

### 2.1. Dynamic Combobox Mechanics (`SearchableSelect.js`)
Across 17 module pages, 43 critical dynamic selectors operate as full searchable comboboxes:

1. **Instantaneous Non-Animated Opening**: Clicking or focusing into the selector immediately displays the options list with zero motion effects, zero CSS transitions, and zero artificial delays.
2. **Default Downward Opening**: The dropdown panel opens directly below the input field by default, flipping upwards only in the rare event of severe bottom-viewport obstruction (< 120px).
3. **Dedicated Search Input**: An integrated search input box appears at the top of the dropdown menu with instant autofocus.
4. **Immediate Options Visibility**: All available options are immediately visible beneath the search input without requiring any typing.
5. **Real-Time Substring Filtering**: Typing into the search box dynamically filters available records by label, name, code, or descriptive subtext (e.g., patient phone number, doctor specialty, or account code) using case-insensitive multi-token matching across small and large catalogs (tested and verified on 1,000+ items).
6. **Keyboard Navigation Support**:
   - `ArrowDown` / `ArrowUp`: Seamlessly navigate up and down through filtered options.
   - `Enter`: Select the currently highlighted option and close the dropdown.
   - `Escape`: Close the dropdown menu without modifying the selection.
7. **Selection Clearing**: An optional clear button (`<X>`) allows users to instantly reset optional selector fields to an empty state without manual backspacing.
8. **Required-Field Validation**: Mandatory dropdown fields trigger browser and form validation if submitted without an active selection.
9. **Empty Catalog State**: When a master entity has zero active records configured in the database, the dropdown cleanly displays:
   ```text
   No options available.
   ```
10. **No Matching Results State**: When a search filter query matches no options in the active catalog, the dropdown cleanly displays:
   ```text
   No matching results found.
   ```

### 2.2. Critical Operational Pre-requisite: Master Data Populates Dropdowns
> [!IMPORTANT]
> In a fresh, unpopulated installation of DMS, **dynamic comboboxes will initially display "No options available."**  
> Dynamic dropdowns pull live data from the database. Master records must first be registered in their respective administrative and operational modules before they become selectable:
> - **Doctor Dropdowns** (Consultations, Appointments, Queue): Populate once doctors are registered in `/doctors`.
> - **Patient Dropdowns** (Billing, Appointments, Queue, Lab): Populate once patients are registered in `/patients`.
> - **Department Dropdowns** (Staff, Rooms, Doctors): Populate once departments are configured in `/administration`.
> - **Medicine Dropdowns** (Prescriptions, Dispensing): Populate once formulary drugs are registered in `/pharmacy`.
> - **Diagnostic Test Dropdowns** (Lab Orders): Populate once test tariffs are created in `/laboratory`.
> - **Supplier Dropdowns** (Purchase Orders): Populate once vendors are registered in `/procurement`.
> - **Account Dropdowns** (Journal Entries): Populate from the 22 pre-configured standard Chart of Accounts.

### 2.3. Static Enumeration Exceptions
26 selectors across the application represent fixed system status codes, types, or categories rather than database-backed records. These intentionally use standard native dropdowns:
- **Gender** (`Male`, `Female`, `Other`)
- **Queue Priority** (`Normal`, `Urgent`, `Emergency`)
- **Appointment Status** (`Scheduled`, `Completed`, `Cancelled`)
- **Payment Method** (`Cash`, `Card`, `Bank Transfer`, `Insurance`)
- **Account Category** (`Asset`, `Liability`, `Equity`, `Revenue`, `Expense`)
- **Blood Group** (`A+`, `A-`, `B+`, `B-`, `O+`, `O-`, `AB+`, `AB-`)

---

## 3. Operational Procedures by Role

### 3.1. Receptionist (Front Desk & Registration)
- **Primary Pages**: `/reception`, `/patients`, `/appointments`
- **Authorized Workflows**:
  1. **Register New Patient**: Navigate to **Patients** $\rightarrow$ Click **+ New Patient**. Input patient demographics (First Name, Last Name, Phone, Date of Birth, Gender, Blood Group, Address). Record known drug/food allergies into the intake field.
  2. **Issue Queue Token**: Navigate to **Reception** $\rightarrow$ **Queue Management**. Select the patient from the searchable combobox, select the consulting doctor, set priority level (`Normal` or `Urgent`), and click **Issue Token**.
  3. **Book Appointment**: Navigate to **Appointments** $\rightarrow$ Click **New Appointment**. Select Doctor, Appointment Date, Time Slot, and Patient via searchable selectors.
- **Strict Boundaries**:
  - Receptionists **cannot view** past clinical consultation histories, physician diagnoses, or lab results.
  - On general patient searches, detailed clinical records are redacted.
  - Zero access to financial accounting ledgers, purchase orders, or administrative settings.

### 3.2. Nurse (Outpatient Triage & Vitals Intake)
- **Primary Pages**: `/reception`, `/patients`, `/appointments`, `/consultations`
- **Authorized Workflows**:
  1. **Record Patient Vitals**: From the waiting queue or consultation list, select the checked-in patient. Record Blood Pressure (Systolic/Diastolic), Pulse Rate (bpm), Body Temperature (°F/°C), Respiratory Rate, Oxygen Saturation ($\text{SpO}_2\%$), and Body Weight ($\text{kg}$).
  2. **Triage Walk-In Patients**: Escalate urgent or high-risk cases in the waiting queue by adjusting queue priority to `Urgent`.
  3. **Medication Administration Oversight**: Review physician-approved medication instructions for patients under observation.
- **Strict Boundaries**:
  - Nurses **cannot formulate clinical diagnoses** or electronically sign prescriptions.
  - Attempting to finalize a physician consultation note returns `403 Forbidden`.

### 3.3. Doctor (Consulting Physician)
- **Primary Pages**: `/consultations`, `/patients`, `/appointments`, `/laboratory`, `/pharmacy`
- **Authorized Workflows**:
  1. **Conduct Clinical Encounter**: Navigate to **Consultations** $\rightarrow$ select patient from the active waiting queue. Review vitals recorded during nursing triage.
  2. **Clinical Documentation**: Document Chief Complaint, History of Present Illness, Clinical Observations, and enter Provisional/Final Diagnoses.
  3. **Order Diagnostic Investigations**: Select required laboratory tests from the test catalog selector. Investigations appear immediately in the laboratory worklist.
  4. **Electronic Prescription**: Search medicines from the formulary combobox, specify dosage (e.g., 500mg), frequency (e.g., TDS / 3 times daily), and duration (e.g., 5 days). Click **Sign & Finalize Consultation**.
- **Strict Boundaries**:
  - Doctors **cannot edit or verify lab results** (verification requires the certified `LabVerifier` credential).
  - Doctors **cannot delete patient master records** or access financial accounting journals.

### 3.4. Lab Technician (Diagnostic Specimen Bench)
- **Primary Pages**: `/laboratory` (Worklist & Specimen Intake)
- **Authorized Workflows**:
  1. **Access Lab Worklist**: Navigate to **Laboratory** $\rightarrow$ **Pending Orders**.
  2. **Specimen Result Entry**: Select order, input numeric and qualitative values for test parameters against standard reference ranges.
  3. **Submit for Verification**: Review entered measurements and click **Submit Results**.
- **Strict Boundaries**:
  - Lab Technicians **CANNOT electronically verify or release reports to patients**. Verification requires the separate `LabVerifier` credential.
  - Zero access to physician clinical encounter notes or billing transactions.

### 3.5. Lab Verifier / Pathologist (Certified Verification)
- **Primary Pages**: `/laboratory` (Verification Queue)
- **Authorized Workflows**:
  1. **Review Pending Tests**: Navigate to **Laboratory** $\rightarrow$ **Verification Queue**.
  2. **Verify & Release**: Review entered measurements against clinical indicators and reference ranges. Click **Verify & Release Report**.
- **Strict Boundaries**:
  - **Only an authorized LabVerifier** can verify and release lab results. MedicalDirector governance access does NOT substitute for or automatically grant LabVerifier permissions.
  - Verified lab reports are immutable; they cannot be deleted or modified post-release.

### 3.6. Lab Admin (Laboratory Operations Manager)
- **Primary Pages**: `/laboratory`, `/procurement`
- **Authorized Workflows**:
  1. **Manage Test Catalog**: Configure diagnostic test offerings, units of measure, reference ranges, and catalog pricing.
  2. **Reagent Stock Monitoring**: Track laboratory supplies and raise procurement requisitions.
- **Strict Boundaries**:
  - Lab Admin **cannot verify diagnostic test results** without the explicit `LabVerifier` role.

### 3.7. Pharmacist (Dispensary Lead)
- **Primary Pages**: `/pharmacy`, `/procurement`
- **Authorized Workflows**:
  1. **Prescription Dispensing (FEFO)**: Navigate to **Pharmacy** $\rightarrow$ select pending prescription. The system automatically allocates batches by **First-Expiry-First-Out (FEFO)**. Verify pack labels and click **Confirm Dispense**.
  2. **Stock Batch Inward**: Navigate to **Pharmacy** $\rightarrow$ **Batch Receipts**. Enter Batch Number, Expiry Date, Quantity, Purchase Rate, and Selling Price.
  3. **Stock Requisitions**: Create purchase orders for low-stock drugs.
- **Strict Boundaries**:
  - Pharmacists **CANNOT modify or alter signed physician prescriptions**.
  - Pharmacists **cannot approve their own purchase orders** (separation of duties).
  - Pharmacists have zero access to doctor consultation notes or diagnostic lab reports.

### 3.8. Cashier (POS Counter & Shift Billing)
- **Primary Pages**: `/billing`
- **Authorized Workflows**:
  1. **Generate Invoices**: Navigate to **Billing** $\rightarrow$ **+ Create Invoice**. Select patient, review billable lines, and apply approved discounts.
  2. **Receive Payment**: Record payment method (Cash, Card, Transfer), input received amount, click **Post Payment & Print Receipt**.
  3. **Shift Closure**: Navigate to **Billing** $\rightarrow$ **Cashier Shifts** $\rightarrow$ **Close Shift**. Count and reconcile cash drawer balance against POS collections.
- **Strict Boundaries**:
  - Cashiers **have ZERO accounting authority** (cannot post manual general ledger journal entries or modify Chart of Accounts).
  - Cashiers **have ZERO clinical authority** (clinical diagnoses and consultation notes are hidden from the billing counter).

### 3.9. Accountant (Financial Controller)
- **Primary Pages**: `/finance`, `/billing`, `/reports`
- **Authorized Workflows**:
  1. **Manage Chart of Accounts**: Review and manage Asset, Liability, Equity, Revenue, and Expense accounts.
  2. **Post Journal Entries**: Navigate to **Finance** $\rightarrow$ **+ New Journal Entry**. Input balanced Debit and Credit lines ($\sum \text{Dr} = \sum \text{Cr}$).
  3. **Financial Statements**: Generate Trial Balance, Income Statement (P&L), and Balance Sheet.
- **Strict Boundaries**:
  - Accountants **are strictly blocked from all patient clinical records, doctor consultation notes, and laboratory reports**.

### 3.10. Auditor (Compliance & Internal Inspection)
- **Primary Pages**: `/reports`, `/finance`, `/administration` (Audit Logs)
- **Authorized Workflows**:
  1. **Inspect Audit Trails**: Review system-wide transactional logs (`logAudit`), timestamps, user IDs, and IP addresses.
  2. **Review Ledgers**: Examine general ledger vouchers, accounts payable/receivable, and shift logs.
- **Strict Boundaries**:
  - Auditors **are STRICTLY READ-ONLY**. All creation, modification, approval, and deletion operations return `403 Forbidden`.

### 3.11. Inventory Manager (Warehouse & Materials)
- **Primary Pages**: `/procurement`, `/assets`, `/pharmacy` (Stock View)
- **Authorized Workflows**:
  1. **Manage Stores & Warehouses**: Create and track internal store locations.
  2. **Goods Received Notes (GRN)**: Inspect delivered supplier shipments against approved purchase orders and post stock additions.
  3. **Fixed Assets & Maintenance**: Register hospital machinery, serial numbers, locations, and log maintenance/calibration events.
- **Strict Boundaries**:
  - Blocked from dispensing patient medications, creating patient bills, and viewing medical notes.

### 3.12. HR Manager (Personnel & Staff Records)
- **Primary Pages**: `/hr`, `/administration` (Staff Directory)
- **Authorized Workflows**:
  1. **Employee Management**: Onboard staff, assign departments and designations.
  2. **Staff Attendance Recording**: Log daily attendance check-ins, record working hours, and review leave requests via the administrative interface.
  3. **Monthly Payroll**: Generate itemized salary vouchers with statutory deductions.
- **Strict Boundaries**:
  - Blocked from patient medical records and cannot assign administrative credentials to user accounts.

### 3.13. Medical Director (Chief Medical Officer)
- **Primary Pages**: `/consultations`, `/patients`, `/doctors`, `/reports`
- **Authorized Workflows**:
  1. **Clinical Governance**: Conduct clinical outcome reviews, peer mortality/morbidity audits, and departmental quality reviews.
  2. **Doctor Rosters**: Oversee physician availability and department allocations.
- **Strict Boundaries**:
  - MedicalDirector governance access **does not grant permission to modify past signed notes of independent physicians** or electronically release lab reports without the specific `LabVerifier` credential.

### 3.14. Admin (Facility Operations Administrator)
- **Primary Pages**: 24 Operational and Administrative Modules
- **Authorized Workflows**:
  1. **Facility Configuration**: Manage branches, departments, rooms, and doctor schedules.
  2. **User Administration**: Create staff accounts and assign canonical roles.
- **Strict Boundaries**:
  - Admins **are strictly blocked from clinical data** (notes, diagnoses, verified lab reports).
  - Admins **cannot assign or elevate accounts to SuperAdmin**.

### 3.15. SuperAdmin (Enterprise System Administrator)
- **Primary Pages**: All 24 System Modules
- **Authorized Workflows**:
  1. Universal administrative oversight, system parameters, security logs, and role permissions matrix review.
- **Strict Boundaries**:
  - SuperAdmin **does not possess clinical signing authority** and cannot verify laboratory results without explicit certified medical role assignments.

---

## 4. Currency & Localization Configuration

The DMS application is equipped with a global currency configuration setting located in:
**Administration** $\rightarrow$ **System Settings** $\rightarrow$ **Currency Symbol**.

- In fresh installations, currency formatting displays `$` as a neutral fallback when unassigned.
- To configure the local facility currency (e.g., `Rs.`, `PKR`, `AED`, `EUR`, `GBP`), an authorized Administrator inputs the desired symbol in System Settings.
- Changing the currency symbol dynamically updates all invoice printouts, POS receipts, and dashboard counters across the application without altering historical database numerical values.

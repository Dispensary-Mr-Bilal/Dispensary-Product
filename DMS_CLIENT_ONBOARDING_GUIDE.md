# DMS — CLIENT ONBOARDING & MASTER DATA CONFIGURATION GUIDE

**Document ID:** DMS-DOC-ONB-2026-002-RC2  
**System Name:** Dispensary Management System  
**System Short Name:** DMS  
**Applicable Baseline:** `dms-v1.0.0-rc.2`  
**Application Commit:** `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`  
**Preserved Prior Releases:** `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`), `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)  
**Revision Date:** November 27, 2026  
**Audience:** Hospital Directors, Project Leads, Lead System Administrators, and Department Heads  

---

## 1. Introduction & Onboarding Philosophy

The **Dispensary Management System (DMS)** is delivered as a clean, client-neutral, production-ready enterprise healthcare ERP. 

To ensure complete data integrity, patient confidentiality, and regulatory compliance, the operational database contains **zero mock operational records, zero demonstration transactions, and zero dummy catalog entries**. 

This guide defines the authoritative **12-Stage Onboarding Roadmap** for transitioning a newly deployed DMS instance from a fresh, clean database slate into a fully configured, operational healthcare facility ERP.

---

## 2. Technical System Baseline

| System Parameter | Authoritative Value | Verification Reference |
| :--- | :--- | :--- |
| **Product Name** | Dispensary Management System (DMS) | Clean Branding Specification |
| **Release Version** | `dms-v1.0.0-rc.2` | Annotated Git Tag `dms-v1.0.0-rc.2` |
| **Application Commit** | `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01` | `git rev-parse HEAD` |
| **Operational Modules** | 24 Integrated Healthcare Modules | Module Matrix & Navigation |
| **Application Routes** | 25 Application Routes / 27 Compiled Segments | Next.js App Router |
| **API Endpoints** | 60 Route Files / 143 Distinct Endpoints | REST API Inventory |
| **Dropdown Selectors** | 69 Total (43 Searchable Comboboxes, 26 Static) | Selector Verification Audit |
| **Canonical Roles** | 15 Canonical System Roles | `PRIMARY_ROLES` Matrix |
| **RBAC Permissions** | 400 Authoritative Permission Rules | Frozen Baseline `dms-rbac-v1.0.0` |
| **Database Architecture** | 53 Tables, 54 Foreign Key Constraints | MySQL Schema Definition |
| **Chart of Accounts** | 22 Balanced Double-Entry Accounts (0.00) | MySQL `chart_of_accounts` |
| **Initial Clean Database** | `backups/dms_clean_client_initialization_rc3_1795724364462.sql` | SHA-256: `1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d` (449 rows, 0 users) |

---

## 3. The 12-Stage Client Onboarding Roadmap

```mermaid
flowchart TD
    subgraph "Phase 1: Infrastructure & Core Security"
        S1["Stage 1: Server & Host Provisioning"] --> S2["Stage 2: Least-Privilege DB Setup"]
        S2 --> S3["Stage 3: Clean Schema Restoration"]
        S3 --> S4["Stage 4: Application Build & Startup"]
        S4 --> S5["Stage 5: Reverse Proxy & TLS Setup"]
        S5 --> S6["Stage 6: SuperAdmin Initial Handover"]
    end
    subgraph "Phase 2: Master Data Configuration"
        S6 --> S7["Stage 7: Facility & System Settings"]
        S7 --> S8["Stage 8: Role & User Provisioning"]
        S8 --> S9["Stage 9: Clinical & Diagnostic Tariffs"]
        S9 --> S10["Stage 10: Formulary & Stock Inward"]
        S10 --> S11["Stage 11: POS Counters & Finance Setup"]
    end
    subgraph "Phase 3: Operational Validation"
        S11 --> S12["Stage 12: Dry-Run Pilot & Production Go-Live"]
    end
```

---

## 4. Master Data Configuration Sequence & Dependencies

Healthcare data has strict relational dependencies. Master entities must be configured in the exact sequential order defined below:

```
[System Settings] ➔ [Departments & Rooms] ➔ [User Accounts & Staff] ➔ [Doctors & Tariffs] 
                  ➔ [Lab Test Catalog] ➔ [Suppliers & Stores] ➔ [Formulary Medicines] 
                  ➔ [Batch Inward (FEFO)] ➔ [Cashier POS Counters] ➔ [Patient Intake & Live Operations]
```

### Stage 7: Facility Structure & System Settings
1. **Facility Branding & Localization**:
   - Navigate to **Administration** $\rightarrow$ **System Settings**.
   - Input Facility Name (e.g., `City Central Dispensary & Medical Center`).
   - Configure **Currency Symbol** (e.g., `Rs.`, `PKR`, `AED`, `EUR`, `GBP`).
   - Configure Operating Contact, Address, and Emergency Phone.
2. **Branch Management**:
   - Navigate to **Administration** $\rightarrow$ **Branches**.
   - Edit the root Main Branch or create additional clinical branches if multi-facility operations are required.
3. **Department Setup**:
   - Navigate to **Administration** $\rightarrow$ **Departments**.
   - Create clinical and administrative departments (e.g., General Medicine, Pediatrics, Pathology, Dispensary, Accounts, Front Desk).
4. **Rooms & Beds**:
   - Configure consultation rooms, examination booths, and observation beds.

### Stage 8: User Account & Canonical Role Provisioning
1. **Understand Canonical Roles**:
   - DMS enforces 15 canonical roles: `SuperAdmin`, `Admin`, `Doctor`, `Nurse`, `Receptionist`, `Pharmacist`, `LabTechnician`, `LabVerifier`, `LabAdmin`, `Cashier`, `Accountant`, `Auditor`, `InventoryManager`, `HRManager`, `MedicalDirector`.
2. **Staff User Creation**:
   - Navigate to **Administration** $\rightarrow$ **Users** $\rightarrow$ Click **+ Create User**.
   - Assign full name, username, initial secure password, and select the canonical role.
   - Assign the user to their designated Department and Branch.
3. **Staff Directory Registration**:
   - In **HR** $\rightarrow$ **Staff Directory**, register employee details, employment start date, and designation.

### Stage 9: Clinical & Diagnostic Master Catalogs
1. **Doctor Profiles & Consultation Tariffs**:
   - Navigate to **Doctors** $\rightarrow$ Click **+ New Doctor**.
   - Select the Doctor's user account from the searchable combobox.
   - Specify Medical Specialty, License/Registration Number, Room Number, OPD Consultation Fee, and Available Days/Times.
2. **Laboratory Diagnostic Catalog**:
   - Navigate to **Laboratory** $\rightarrow$ **Test Catalog** $\rightarrow$ Click **+ New Test**.
   - Input Test Code (e.g., `CBC`, `LFT`, `RBS`, `LIPID`), Test Name, Category (Hematology, Biochemistry, etc.), Standard Fee, Sample Type (Blood, Urine), and Normal Reference Ranges.

### Stage 10: Pharmacy Formulary & Inventory Inward
1. **Supplier Directory**:
   - Navigate to **Procurement** $\rightarrow$ **Suppliers** $\rightarrow$ Click **+ New Supplier**.
   - Input supplier business name, contact person, phone, email, and payment terms.
2. **Warehouse & Store Locations**:
   - In **Procurement** $\rightarrow$ **Stores**, register physical storage areas (e.g., Main Dispensary, Cold Storage, Bulk Warehouse).
3. **Formulary Medicines**:
   - Navigate to **Pharmacy** $\rightarrow$ **Medicines** $\rightarrow$ Click **+ Add Medicine**.
   - Record Generic Name, Brand Name, Category, Formulation/Dosage Form (Tablet, Syrup, Injection), Unit of Measure, Reorder Alert Level, and Tax Category.
4. **Opening Stock Batch Receipts (FEFO)**:
   - Navigate to **Pharmacy** $\rightarrow$ **Batch Receipts** (or **Procurement** $\rightarrow$ **GRN**).
   - Inward genuine starting batches with Batch Number, Expiry Date, Received Quantity, Purchase Rate, and Selling Price.
   - The system automatically activates First-Expiry-First-Out (FEFO) dispensing order based on these expiry dates.

### Stage 11: Financial Ledger & Cashier Shift Allocation
1. **Chart of Accounts Review**:
   - Navigate to **Finance** $\rightarrow$ **Chart of Accounts**.
   - Verify the 22 pre-configured standard accounts across Assets, Liabilities, Equity, Revenue, and Expense categories. All initial balances reflect `0.00`.
2. **Cashier POS Setup**:
   - Verify Cashier user accounts are assigned the canonical `Cashier` role.
   - Establish daily cash float protocols and shift opening/closing procedures.

### Stage 12: End-to-End Operational Validation & Go-Live
1. **Front Desk Test**: Register a test patient, issue a queue token.
2. **Nursing Triage Test**: Record sample vitals for the queued patient.
3. **Physician Encounter Test**: Conduct consultation, order a lab test, prescribe a medicine.
4. **Laboratory Workflow Test**: LabTechnician enters specimen measurements; LabVerifier inspects and releases report.
5. **Dispensary Dispense Test**: Pharmacist verifies and dispenses prescription via FEFO batch allocation.
6. **Cashier Billing Test**: Cashier generates invoice, collects payment, prints receipt, closes shift.
7. **Accounting Ledger Test**: Accountant inspects balanced double-entry vouchers.
8. **Formal Go-Live Sign-Off**: Execute Client Acceptance Gates.

---

## 5. Searchable Combobox Behavior During Onboarding

The DMS UI features 43 dynamic searchable comboboxes powered by `SearchableSelect.js`. Understanding their lifecycle during onboarding is vital:

```
┌────────────────────────────────────────────────────────┐
│ Dynamic Combobox State:                                │
│                                                        │
│ 1. Before Master Setup:                                │
│    [ Select Doctor...                               ▼ ]│
│    └─ "No options available."                          │
│                                                        │
│ 2. After Registering Master Records:                   │
│    [ Dr. Sarah Khan - Cardiology                    ▼ ]│
│    ├─ [ Search doctor name or specialty...          ]  │
│    ├─ Dr. Sarah Khan - Cardiology (Room 102)           │
│    ├─ Dr. Tariq Mahmood - Pediatrics (Room 104)        │
│    └─ Dr. Zafar Iqbal - General Medicine (Room 101)   │
└────────────────────────────────────────────────────────┘
```

- When onboarding staff encounter **"No options available."** in any dropdown, refer to the Dependency Matrix below to identify the preceding master setup step.

### Dropdown Dependency Matrix
| Dropdown Field | Module Page | Pre-requisite Master Entity | Configuration Page |
| :--- | :--- | :--- | :--- |
| **Doctor Selector** | `/reception`, `/appointments`, `/consultations` | Registered Doctor Profile | `/doctors` |
| **Patient Selector** | `/reception`, `/billing`, `/appointments`, `/laboratory` | Registered Patient Demographics | `/patients` |
| **Department Selector** | `/administration`, `/hr`, `/doctors` | Department Definition | `/administration` |
| **Room Selector** | `/administration`, `/doctors` | Room Definition | `/administration` |
| **Medicine Selector** | `/consultations`, `/pharmacy` | Registered Formulary Medicine | `/pharmacy` |
| **Diagnostic Test Selector** | `/consultations`, `/laboratory` | Active Test Catalog Item | `/laboratory` |
| **Supplier Selector** | `/procurement` | Registered Supplier Profile | `/procurement` |
| **Store Selector** | `/procurement`, `/pharmacy` | Registered Store Location | `/procurement` |
| **Account Selector** | `/finance` | Chart of Accounts | `/finance` (22 Pre-Configured) |

---

## 6. Master Data Collection Template Guidelines

To accelerate onboarding, the facility project lead should gather and format data using the following standardized templates before initiating system entry:

### Template A: Consulting Doctors & Physicians
- Doctor Full Name
- Department / Specialty
- License / PMDC / Registration ID
- Consultation Room Number
- Standard OPD Consultation Fee
- Weekly Availability Schedule (Days and Operating Hours)

### Template B: Diagnostic Laboratory Catalog
- Investigation Code (e.g., `CBC`, `FBS`, `LIPID`, `URINE-RE`)
- Investigation Name
- Laboratory Category (Hematology, Biochemistry, Microbiology, Serology)
- Specimen Type (Whole Blood, Serum, Plasma, Urine, Swab)
- Standard Tariff Price
- Reference Ranges (Gender/Age specific lower and upper normal bounds)
- Measurement Units (e.g., `mg/dL`, `g/dL`, `cells/mcL`)

### Template C: Pharmacy Formulary & Inward Stock
- Brand Name & Generic Name
- Therapeutic Category (Antibiotics, Analgesics, Antihypertensives, etc.)
- Formulation / Dosage Form (Tablet, Capsule, Syrup, Vial, Ointment)
- Unit of Measure & Pack Size
- Reorder Threshold Quantity
- Opening Batch Number, Expiry Date, Quantity, Purchase Unit Cost, Selling Unit Price
- Approved Supplier Name

---

## 7. Client Onboarding Sign-Off Checkpoints

Upon completion of each onboarding stage, the designated facility stakeholder and project manager verify and record sign-off:

| Stage | Onboarding Milestone | Verifying Role | Sign-Off Status | Date Verified |
| :-: | :--- | :--- | :-: | :--- |
| **S1-S6** | Technical Deployment & SuperAdmin Handover | Lead System Administrator | `[ ] COMPLETED` | |
| **S7** | Facility Name, Currency & Departments Configured | Hospital Operations Manager | `[ ] COMPLETED` | |
| **S8** | 15 Canonical Role Accounts & Staff Created | HR Manager / Administrator | `[ ] COMPLETED` | |
| **S9** | Doctor Profiles & Laboratory Test Tariffs Created | Medical Director / Lab Admin | `[ ] COMPLETED` | |
| **S10** | Pharmacy Formulary & FEFO Opening Stock Inwarded | Lead Pharmacist / Inventory Lead | `[ ] COMPLETED` | |
| **S11** | Cashier POS Counters & Financial Ledgers Ready | Head of Accounts / Cashier | `[ ] COMPLETED` | |
| **S12** | End-to-End Pilot Workflow Validated Across Roles | Facility Project Sponsor | `[ ] COMPLETED` | |

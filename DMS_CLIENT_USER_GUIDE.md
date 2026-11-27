# DMS — CLIENT USER GUIDE & ROLE-WISE OPERATIONAL MANUAL

**Document ID:** DMS-DOC-USR-2026-008-RC8
**System Name:** Dispensary Management System
**System Short Name:** DMS
**Applicable Baseline:** `dms-v1.0.0-rc.8`
**Base Currency:** Pakistani Rupee (`PKR` / `Rs.`, `en-PK`, 2 decimals)
**Preserved Prior Releases:**
- `dms-v1.0.0-rc.7` (`454483de2457e6bd6ee0a24b1ec46329b1b08e36`)
- `dms-v1.0.0-rc.6` (`87af043ebe5f5842cf42678f3f921615963cee8b`)
- `dms-v1.0.0-rc.5` (`3f32c37341d1bc22e4c1ea097f485d5459e5aa68`)
- `dms-v1.0.0-rc.4` (`4353959f0266ebf2c47c238bc99018be4474b751`)
- `dms-v1.0.0-rc.3` (`f724f5f7199c31cf80f4735453524cb941e3b716`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
- `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
**Revision Date:** November 27, 2026
**Audience:** Healthcare Facility Administrators, Clinical Staff, Department Heads, and Operating Personnel

---

## 1. System Access & RBAC Governance Overview

DMS (Dispensary Management System) is an enterprise healthcare management system operating under strict **Role-Based Access Control (RBAC)**, separation of clinical and financial duties, and patient privacy safeguards.

### 1.1. Technical Inventory Summary
- **Operational Modules:** 24 integrated modules covering all healthcare facility workflows.
- **Frontend Routes:** 25 application route entry points across 27 compiled Next.js route segments.
- **Backend API Endpoints:** 60 API route files providing 143 distinct endpoint-methods.
- **Selector Infrastructure:** 71 total dropdown selectors across 17 pages (45 dynamic searchable comboboxes + 26 static enumeration exceptions).
- **Canonical Roles:** Exactly 15 system roles governing 400 granular RBAC permissions.
- **Currency Standard:** Pakistani Rupee (`PKR`, `Rs.`, `en-PK`) formatted with 2 decimals (e.g. `Rs. 1,500.00`).
- **Database Architecture:** 59 relational tables, 66 foreign key constraints, 22 standard Chart of Accounts ledger codes.

### 1.2. The 15 Canonical System Roles
DMS recognizes exactly 15 canonical roles with strict separation of clinical, financial, diagnostic, and administrative responsibilities:
1. `SuperAdmin` — Enterprise System Oversight & Technical Administration
2. `Admin` — Facility Operations & User Directory Management
3. `Accountant` — General Ledger, Financial Reporting & Double-Entry Journals
4. `Pharmacist` — FEFO Medicine Dispensing & Batch Management
5. `LabTechnician` — Specimen Result Measurement Entry
6. `LabAdmin` — Test Catalog Setup & Lab Workflow Oversight
7. `Doctor` — Clinical Consultations, Prescriptions & Diagnostic Orders
8. `Receptionist` — Patient Registration, Appointments & Queue Tokens
9. `Nurse` — Patient Triage, Vitals Intake & Care Coordination
10. `InventoryManager` — Warehouse Stock, Assets & Procurement Requests
11. `HRManager` — Employee Directory, Biometric Attendance & Payroll
12. `Cashier` — POS Counter Invoicing, Shift Settlement & Payment Intake
13. `MedicalDirector` — Clinical Governance & Department Policy Oversight
14. `Auditor` — Strictly Read-Only Compliance & System Inspection
15. `LabVerifier` — Certified Diagnostic Test Sign-Off & Electronically Released Reports

---

## 2. Currency Localization & Financial Standards

### 2.1. Authoritative Currency Standard
- **Official Base Currency:** Pakistani Rupee (`PKR`)
- **Display Prefix Symbol:** `Rs.` (e.g., `Rs. 1,500.00`)
- **Formatting Standard:** `Rs. {amount}` with commas separating thousands and exactly 2 decimal places.
- **Zero Values:** Explicitly displayed as `Rs. 0.00` (never blank or unformatted).
- **Negative Values / Refunds:** Formatted as `-Rs. 500.00` or `(Rs. 500.00)`.

### 2.2. Currency Display Across Operational Modules
1. **Billing & Invoices (`/billing`):**
   - Consultation fees, lab charges, pharmacy line items, and invoice totals displayed in `Rs.`.
   - Payment method intake (Cash, Bank Transfer, JazzCash/EasyPaisa) reconciled in `Rs.`.
2. **Pharmacy (`/pharmacy`):**
   - Medicine purchase prices, unit retail prices, and dispensed item subtotals formatted in `Rs.`.
3. **Finance & General Ledger (`/finance`):**
   - Chart of Accounts balances, manual journal debits/credits, and operating expense vouchers recorded in `Rs.`.
4. **Procurement (`/procurement`):**
   - Supplier purchase orders, Goods Received Notes (GRN), and inward batch costs formatted in `Rs.`.
5. **HR & Payroll (`/hr`):**
   - Employee monthly base salaries, allowances, deductions, and net payroll disbursement vouchers formatted in `Rs.`.
6. **Executive Dashboard (`/dashboard`):**
   - Today's revenue, monthly collections, outstanding receivables, and expense metrics aggregated in `Rs.`.

---

## 3. Dropdown Selector Usage & Keyboard Navigation

DMS utilizes modern **Searchable Comboboxes** (`SearchableSelect.js`) across 43 operational relationship selectors:

1. **Instant Opening:** Clicking the selector opens the dropdown immediately without animations, transitions, or delays.
2. **Top Search Input:** A dedicated search input box is pinned at the top and auto-focused immediately.
3. **Immediate Visibility:** Available options are listed immediately upon opening; typing is only needed to filter large catalogs.
4. **Sub-4ms Filtering:** Fast client-side partial string matching across large lists (patients, medicines, accounts).
5. **Keyboard Support:**
   - `ArrowDown` / `ArrowUp`: Navigate through options.
   - `Enter`: Select the highlighted item.
   - `Escape`: Close the dropdown without selection.
6. **Portal Architecture:** Rendered directly to `document.body` at `z-index: 100005`, preventing clipping inside modal dialogs or overflow containers.

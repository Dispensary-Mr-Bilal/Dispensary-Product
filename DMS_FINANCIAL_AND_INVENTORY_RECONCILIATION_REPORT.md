# DMS â€” FINANCIAL & INVENTORY RECONCILIATION & ACCOUNTANT POLICY REPORT

**Document ID:** `DMS-FIN-REC-2026-011-RC11`  
**System:** DMS â€” Dispensary Management System  
**Authoritative Release:** `dms-v1.0.0-rc.12` (Enterprise Financial Integrity, Advance Refund Subledger & Reconciliation Closure; preserved RC11: `26cba66f2aeec35c1b16c45bdc022ad66fa64057`, RC10: `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`, RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Clean Client Database:** `dispensary_erp_rc12_clean_client` (75 tables, 83 FKs, 31 COA accounts, 458 essential rows, 70 empty tables, 0 operational records; SQL artifact `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql`, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1`)  
**Currency Localization:** Pakistani Rupee (`PKR` / `Rs.`, `en-PK`, 2-decimal precision)  
**Accountant Gate 3 Status:** **PENDING AUTHORIZED ACCOUNTANT REVIEW & SIGN-OFF (UNSIGNED)**

---

## 1. Exact Chart of Accounts Inventory (Verified Against `dispensary_erp_rc10_clean_client`)

All **31 seeded accounts** (`22` base + `9` RC10 extensions) in `chart_of_accounts` were queried directly from `dispensary_erp_rc10_clean_client` (`is_active = 1`, `current_balance = Rs. 0.00`):

| Code | Account Name | Type | Normal Balance | Opening Balance |
| :--- | :--- | :--- | :--- | :--- |
| `1010` | Cash on Hand | Asset | Debit | `Rs. 0.00` |
| `1020` | Bank Account - Operating | Asset | Debit | `Rs. 0.00` |
| `1030` | Accounts Receivable (Patients) | Asset | Debit | `Rs. 0.00` |
| `1039` | Allowance for Doubtful Receivables | Asset (Contra) | Credit | `Rs. 0.00` |
| `1040` | Pharmacy Inventory Asset | Asset | Debit | `Rs. 0.00` |
| `1050` | General Consumables Asset | Asset | Debit | `Rs. 0.00` |
| `1510` | Medical Equipment | Asset | Debit | `Rs. 0.00` |
| `1520` | Furniture & Fixtures | Asset | Debit | `Rs. 0.00` |
| `1590` | Accumulated Depreciation | Asset (Contra) | Credit | `Rs. 0.00` |
| `2010` | Accounts Payable (Suppliers) | Liability | Credit | `Rs. 0.00` |
| `2020` | Accrued Payroll & Salaries | Liability | Credit | `Rs. 0.00` |
| `2030` | Taxes Payable | Liability | Credit | `Rs. 0.00` |
| `2040` | Patient Advances & Deposits | Liability | Credit | `Rs. 0.00` |
| `2050` | Payroll Deductions & Withholdings Payable | Liability | Credit | `Rs. 0.00` |
| `3010` | Owner Equity / Retained Capital | Equity | Credit | `Rs. 0.00` |
| `3020` | Retained Earnings | Equity | Credit | `Rs. 0.00` |
| `4010` | Consultation Fee Revenue | Revenue | Credit | `Rs. 0.00` |
| `4020` | Pharmacy Medicine Sales Revenue | Revenue | Credit | `Rs. 0.00` |
| `4030` | Laboratory Test Revenue | Revenue | Credit | `Rs. 0.00` |
| `4040` | Clinical Procedures Revenue | Revenue | Credit | `Rs. 0.00` |
| `4050` | IPD Room & Bed Revenue | Revenue | Credit | `Rs. 0.00` |
| `4060` | Operation Theater & Surgical Revenue | Revenue | Credit | `Rs. 0.00` |
| `5010` | Cost of Goods Sold (Medicines) | Expense | Debit | `Rs. 0.00` |
| `5020` | Salaries & Staff Benefits | Expense | Debit | `Rs. 0.00` |
| `5030` | Clinic Rent & Lease | Expense | Debit | `Rs. 0.00` |
| `5040` | Utilities & Electricity | Expense | Debit | `Rs. 0.00` |
| `5050` | Depreciation Expense | Expense | Debit | `Rs. 0.00` |
| `5060` | Repairs & Maintenance | Expense | Debit | `Rs. 0.00` |
| `5070` | General Administration & Supplies | Expense | Debit | `Rs. 0.00` |
| `5080` | Inventory Write-Off & Adjustment Expense | Expense | Debit | `Rs. 0.00` |
| `5090` | Bad Debt Expense | Expense | Debit | `Rs. 0.00` |

> [!NOTE]
> **Account `3020` Verification:** Direct query of `dispensary_erp_rc10_clean_client.chart_of_accounts` confirms `3020` is `Retained Earnings` (`Equity`, `Rs. 0.00`), matching `DMS_ENTERPRISE_FINANCIAL_ARCHITECTURE_SPEC.md`. Contra-assets `1039` and `1590` are stored as `Asset` type and reduce `totalAssets` in `GET /api/finance/statements`.

---

## 2. Complete RC10 Financial & Inventory Posting Matrix (Actual Code Behavior)

> [!CAUTION]
> **Manual Duplication Prohibited:** Because RC10 automatically posts balanced double-entry journals for finalized invoices, IPD discharges, payments, credit notes, refunds, GRNs, pharmacy COGS, stock write-offs, supplier settlements, patient advances, expenses, asset capitalization/depreciation, and payroll accrual/payout, operators must **NEVER** post duplicate manual journals in `/finance` for these workflows.

| Workflow | Source API & Function | Posting Timing | Debit Account | Credit Account | Atomicity & Controls | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OPD / Lab / Procedure / Consolidated Invoices** | `POST /api/billing/invoices` (`postInvoiceAccrualJournal`) | At invoice finalization | `1030` Accounts Receivable | `4010`â€“`4060` (line-item proportional) + `2030` (active tax only) | `withTransaction`, `idempotency_key`, inactive `tax_codes` blocked (`400`) | **Automated & Verified** |
| **IPD Discharge Invoice** | `PATCH /api/operations/admissions` (`action='discharge'`) | At discharge | `1030` Accounts Receivable | `4050` IPD Room & Bed Revenue | `withTransaction`, `FOR UPDATE`, bed released | **Automated & Verified** |
| **Partial & Full Payments** | `POST /api/billing/payments` (`postJournalEntry`) | At payment receipt | `1010` (Cash) or `1020` (Bank/Card) | `1030` (if accrued) / `40xx` (legacy unaccrued) | `FOR UPDATE`, overpayment blocked (`400`), `idempotency_key` | **Automated & Verified** |
| **Credit Notes & Refunds** | `POST /api/billing/credit-notes`, `POST /api/billing/refunds` | At approval / issuance | `4010`â€“`4060` | `1030` (credit note) / `1010`\|`1020` (refund) | `FOR UPDATE`, Separation of Duties | **Automated & Verified** |
| **Goods Received Notes (GRN)** | `POST /api/procurement/grn` (`postJournalEntry`) | At GRN receipt | `1040` Pharmacy Inventory | `2010` Accounts Payable | `withTransaction`, increments `suppliers.balance` & `medicine_batches` | **Automated & Verified** |
| **Supplier Payment Settlement** | `POST /api/procurement/suppliers/payments` | At settlement | `2010` Accounts Payable | `1010` or `1020` | `FOR UPDATE`, decrements `suppliers.balance`, overpayment blocked (`400`) | **Automated & Verified** |
| **Pharmacy Dispensing & Perpetual COGS** | `POST /api/pharmacy/dispense` | At dispense | `5010` COGS (`purchase_rate * qty`) + `1030` (invoice) | `1040` Inventory + `4020` Sales | `FOR UPDATE`, FEFO, blocks expired batches, `stock_ledger` | **Automated & Verified** |
| **Inventory Write-Offs & Adjustments** | `POST /api/pharmacy/adjustments` | At adjustment | `5080` (write-off) / `1040` (positive) | `1040` (write-off) / `5080` (positive) | `FOR UPDATE`, `stock_ledger` entry | **Automated & Verified** |
| **Patient Advances** | `POST /api/billing/advances` (`collect` / `apply` / `refund`) | At action | `1010`\|`1020` (collect), `2040` (apply/refund) | `2040` (collect), `1030` (apply), `1010`\|`1020` (refund) | `FOR UPDATE`, concurrent over-apply blocked (`400`) | **Automated & Verified** |
| **Operating Expenses** | `POST /api/finance/expenses` | At expense entry | Selected `5xxx` account | `1010` or `1020` | `withTransaction` + balanced journal | **Automated & Verified** |
| **Asset Capitalization & Depreciation** | `POST/PATCH /api/assets` | At acquisition / depreciation | `1510`\|`1520` (acq), `5050` (dep) | `1020` (acq), `1590` Accum. Depr. (dep) | Duplicate period depreciation blocked (`400`) | **Automated & Verified** |
| **Payroll Accrual & Settlement** | `PATCH /api/hr/payroll` (`approve` / `pay`) | At approval & payout | `5020` (approve), `2020` (pay) | `2020` + `2050` (approve), `1020` (pay) | `hr:approve` RBAC, `withTransaction` | **Automated & Verified** |
| **Manual Journals, Transfers & Opening Balances** | `POST/PATCH /api/finance/journals`, `/transfers`, `/periods` | At posting | User-specified / `1010`â†”`1020` | User-specified / `1010`â†”`1020` | Period lock enforced, `DELETE` returns `403`, reversal via `PATCH` | **Automated & Verified** |
| **Statements & 11-Area Reconciliation** | `GET /api/finance/statements`, `GET /api/finance/reconciliation` | Read-only query | N/A | N/A | TB, P&L, Balance Sheet, Cash Flow, AR/AP aging, 11-area checks | **Implemented (See Â§4.5)** |

---

## 3. Financial & Inventory Gap Register (14-Item RC10 Resolution Status)

| # | Gap / Area | RC10 Resolution Status | Verification Evidence | Remaining Governance / Defect Notes |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **AR Recognition & Settlement (`1030`)** | **Resolved & Verified** | `ENT-01`, `FIN-REV-AR` PASS | Pending Accountant Gate 3 sign-off |
| **2** | **Dedicated IPD Revenue (`4050`/`4060`)** | **Resolved & Verified** | `ENT-01`, `IPD-DISCHARGE-DB` PASS | Pending Accountant Gate 3 sign-off |
| **3** | **Automated Perpetual COGS (`5010`/`1040`)** | **Resolved & Verified** | `ENT-03`, `FIN-INV-COGS` PASS | Uses `batch.purchase_rate * qty` |
| **4** | **Supplier Settlement (`2010`)** | **Resolved & Verified (API + UI)** | `ENT-02`, `FIN-PROC-CONC`, `UI-PROC-PAY` PASS | `/procurement` Supplier Payments tab & modal |
| **5** | **Patient Advances (`2040`)** | **Resolved & Verified (API + UI)** | `ENT-01`, `FIN-ADV-CONC`, `UI-BILL-ADV-CN` PASS | `/billing` Patient Advances tab & modals |
| **6** | **Expired & Damaged Write-Offs (`5080`)** | **Resolved & Verified (API + UI)** | `ENT-03`, `FIN-INV-COGS`, `UI-PHARM-ADJ` PASS | `/pharmacy` Inventory Adjustments tab & modal |
| **7** | **Inventory Adjustments** | **Resolved & Verified (API + UI)** | `ENT-03`, `FIN-INV-COGS`, `UI-PHARM-ADJ` PASS | `/pharmacy` Inventory Adjustments tab & modal |
| **8** | **Asset Acquisition Accounting (`1510`/`1520`)** | **Resolved & Verified** | `ENT-05`, `FIN-ASSET-DEP` PASS | Disposal gain/loss COA (`4xxx`/`5xxx`) pending review |
| **9** | **Automated Depreciation (`5050`/`1590`)** | **Resolved & Verified** | `ENT-05`, `FIN-ASSET-DEP` PASS | Period duplicate blocked (`400`) |
| **10** | **Payroll Accrual & Settlement (`2020`/`2050`)** | **Resolved & Verified** | `ENT-05`, `FIN-PAYROLL-ACCR` PASS | Approve accrues `2020`, Pay clears `2020` |
| **11** | **Automated Financial Statements** | **Resolved & Verified** | `ENT-06`, `FIN-STATEMENTS` PASS | TB, P&L, BS, Cash Flow, AR/AP aging |
| **12** | **11-Area Subledger Reconciliation** | **Resolved & Verified (Independent)** | `FIN-RECON-DETECT` (`AP` variance caught), `UI-FIN-RECON` | Area #4 (`1050`) `NOT_CONFIGURED`; Area #10 (`1010`) independent cash movements; Area #11 (`1020`) `bank_reconciliations` (`NOT_RECONCILED` until statement saved) |
| **13** | **Consolidated Line-Item Allocation** | **Resolved & Verified** | `ENT-01`, `FIN-REV-AR` PASS | `allocateProportional()` across `4010`â€“`4060` |
| **14** | **Tax Liability Treatment (`2030`)** | **Resolved & Verified (Inactive Default)** | `ENT-04`, `SEC-TAX-RBAC` PASS | `tax_codes` ships with `0` active rows pending Gate 3 |

### 3.1 Explicit 4-Way Scope Classification Summary
- **Confirmed Reconciliation / Policy-Critical Items (Require Accountant Decision Before Go-Live):** Item **#4** (Supplier Payment Settlement vs. `2010` AP subledger), Item **#14** (Nonzero Tax Liability `2030` separation if tax > 0 is enabled), Item **#3** (Perpetual vs. Periodic Pharmacy COGS `5010`/`1040`), Item **#13** (Mixed-Service Consolidated Invoice line-item allocation).
- **Accounting-Policy-Dependent Items:** Item **#1** (Cash vs. Accrual AR `1030`), Item **#2** (Dedicated IPD revenue head vs. `4010`), Item **#10** (Cash vs. `2020` Payroll Accrual).
- **Optional Future Enhancements (If Manual GL Approved):** Items **#5** (Patient Advances), **#6â€“#7** (Expired/Damaged Write-Off & Adjustments UI), **#8â€“#9** (Automated Asset Capitalization & Depreciation `5050`), **#11â€“#12** (Automated Balance Sheet & Subledger Reconciliation UI).

### 3.2 Practical Manual Operating Procedure (Where Manual GL Is Approved)
1. **Do Not Duplicate Automated Postings:** Never post manual journals in `/finance` for Patient Payments (`POST /api/billing/payments`), Refunds (`POST /api/billing/refunds`), GRNs (`POST /api/procurement/grn`), Expenses (`POST /api/finance/expenses`), or Payroll Payouts (`PATCH /api/hr/payroll`).
2. **Monthly Period-End Manual Journals:** When operating under cash/periodic policy, the Accountant posts: (a) Periodic COGS (`Dr 5010 / Cr 1040`) from `stock_ledger` cost totals; (b) Monthly Depreciation (`Dr 5050 / Cr 1510|1520`) from `/assets` book value schedule; (c) Supplier Settlements (`Dr 2010 / Cr 1010|1020`) noting the supplier reference.

---

## 4. Accountant Policy Decision Register (10 Decisions Required Before Gate 3)

| # | Policy Area | Current Implemented Behavior | Decision Options for Client Accountant |
| :--- | :--- | :--- | :--- |
| **1** | **Cash vs. Accrual Accounting** | Cash/collection-basis GL (`invoices` = memo receivable until paid) | `[ ] Approve Cash-Basis` / `[ ] Require Accrual-Basis` |
| **2** | **Invoice-Time vs. Payment-Time Revenue** | Revenue (`4010`â€“`4040`) credited at `POST /api/billing/payments` | `[ ] Approve Payment-Time` / `[ ] Require Invoice-Time` |
| **3** | **Accounts Receivable (`1030`)** | Tracked on `invoices.balance_amount`; `1030` at `Rs. 0.00` | `[ ] Approve Subledger AR` / `[ ] Require GL 1030 Posting` |
| **4** | **IPD Revenue Classification** | `'ipd'` payments credit `4010` | `[ ] Approve 4010` / `[ ] Add Dedicated IPD Account` |
| **5** | **Periodic vs. Perpetual Inventory** | FEFO `stock_ledger` active; COGS (`5010`/`1040`) manual | `[ ] Approve Periodic Manual COGS` / `[ ] Require Perpetual Auto-COGS` |
| **6** | **Supplier Settlement (`2010`)** | GRN credits `2010`; settlement via manual journal | `[ ] Approve Manual Journal` / `[ ] Require Dedicated Settlement API` |
| **7** | **Patient Advance Liabilities** | Not implemented (no `2040` account) | `[ ] Not Required` / `[ ] Add Patient Advances Module` |
| **8** | **Depreciation Policy (`5050`)** | Subledger `current_book_value` updated; GL manual | `[ ] Approve Manual GL` / `[ ] Require Automated Monthly GL` |
| **9** | **Payroll Accrual Policy (`2020`)** | Expense `5020` posted at disbursement (`1020`) | `[ ] Approve Cash-Basis Payroll` / `[ ] Require 2020 Accrual` |
| **10** | **Financial Statement Requirements** | Cash summary in `/api/reports`; COA & Journals in Finance | `[ ] Approve Current Reports` / `[ ] Require Automated Balance Sheet` |

---

## 4.5 Critical Operational Reconciliation & Duplicate-Posting Controls (Section 3 Focus)

1. **Supplier Balance vs. GL Payable (`2010`):** `POST /api/procurement/grn` atomically increments `suppliers.balance` and posts `Dr 1040 / Cr 2010`. Because no dedicated supplier payment API exists yet, settling a supplier via manual journal (`Dr 2010 / Cr 1020`) updates GL `2010` without decrementing `suppliers.balance` â€” a dedicated settlement endpoint is required if subledger AP aging must stay synchronized automatically.
2. **Nonzero Tax Classification (`2030`):** When `tax_amount > 0` on an invoice, `POST /api/billing/payments` currently credits the full collected amount to `40xx` rather than splitting tax into `2030 Taxes Payable`.
3. **Inventory Valuation (`1040` / `5010`):** `POST /api/pharmacy/dispense` updates `medicine_batches` and `stock_ledger` accurately via FEFO; periodic COGS/inventory write-off journals (`Dr 5010 / Cr 1040`) are required unless perpetual auto-COGS is authorized.
4. **Mixed-Service Consolidated Invoices:** `POST /api/billing/payments` routes the entire payment by header `invoices.invoice_type`; proportional line-item allocation (`invoice_items.item_type`) is required if mixed-department invoices are billed together.
5. **Duplicate Posting Prevention:** All automated GL routes (`payments`, `refunds`, `grn`, `expenses`, `payroll`) run inside `withTransaction` with `FOR UPDATE` locks where applicable; operators must **not** post manual journal vouchers in `/finance` for transactions already posted automatically by Billing, GRN, Expenses, or Payroll.

---

## 5. Authorized Accountant Sign-Off (Gate 3 Prerequisite)

- **Reviewed By (Client Accountant):** _______________________________
- **Policy Decision:** `[ ] APPROVED AS IMPLEMENTED` | `[ ] CHANGES REQUESTED` | `[X] PENDING REVIEW`
- **Signature & Date:** _______________________________ Date: ______________

---

## 6. RC10 Enterprise Financial Implementation Summary (All 12 Approved Requirements)

Under `dms-v1.0.0-rc.12`, all 12 financial architecture requirements from `DMS_ENTERPRISE_FINANCIAL_ARCHITECTURE_SPEC.md` (`DMS-FIN-ARCH-2026-010-PROPOSED`) and Migrations `003` & `004` (`src/lib/migrations/003_enterprise_financial_architecture.sql`, `src/lib/migrations/004_patient_advance_refunds_and_reconciliation.sql`) are implemented and verified in `dispensary_erp_rc12_clean_client` (75 tables, 83 FKs, 31 COA accounts):

1. **9 COA Extensions Seeded (`Rs. 0.00`):** `1039` Allowance for Doubtful Accounts, `1590` Accumulated Depreciation, `2040` Patient Advances / Deposits, `2050` Payroll Tax & Deductions Payable, `3020` Opening Balance Equity, `4050` Inpatient (IPD) Revenue, `4060` Operation Theater (OT) & Surgery Revenue, `5080` Inventory Write-off & Shrinkage Expense, `5090` Bad Debt Expense.
2. **Automated Accrual & Perpetual Accounting:**
   - **Invoice Finalization (`POST /api/billing/invoices` & IPD Discharge `PATCH /api/operations/admissions`):** Posts `Dr 1030 / Cr 4010..4060 (+ Cr 2030)` with proportional line-item revenue allocation (`allocateProportional()`).
   - **Payments (`POST /api/billing/payments`):** Settles `1030` (`Dr 1010|1020 / Cr 1030`) on accrued invoices without duplicating revenue.
   - **Perpetual COGS (`POST /api/pharmacy/dispense`):** Posts `Dr 5010 / Cr 1040` using `batch.purchase_rate * quantity` alongside FEFO deduction.
   - **Supplier Settlement (`POST /api/procurement/suppliers/payments`):** Posts `Dr 2010 / Cr 1010|1020` and atomically decrements `suppliers.balance`.
   - **Patient Advances (`POST/PATCH /api/billing/advances`):** Collects (`Dr 1010|1020 / Cr 2040`), applies (`Dr 2040 / Cr 1030`), and refunds (`Dr 2040 / Cr 1010|1020`).
   - **Credit Notes (`POST /api/billing/credit-notes`) & Inventory Adjustments (`POST /api/pharmacy/adjustments`):** Posts balanced GL reversals/write-offs (`5080`/`1040`).
   - **Fixed Assets (`POST/PATCH /api/assets`) & Payroll (`PATCH /api/hr/payroll`):** Capitalizes `1510`/`1520`, runs period-locked depreciation (`Dr 5050 / Cr 1590`), accrues payroll (`Dr 5020 / Cr 2020 + 2050`), and settles (`Dr 2020 / Cr 1020`).
   - **Statements, Periods, Taxes & 11-Area Reconciliation:** `GET /api/finance/statements` (TB, P&L, Balance Sheet, Cash Flow), `GET/POST/PATCH /api/finance/periods`, `GET/POST/PATCH /api/finance/taxes` (`tax_codes` ships with `0` active rows; inactive taxes rejected with `400`), `GET /api/finance/reconciliation` (11 subledger-to-GL checks), and immutable journal reversals (`PATCH /api/finance/journals`, `DELETE` returns `403`).

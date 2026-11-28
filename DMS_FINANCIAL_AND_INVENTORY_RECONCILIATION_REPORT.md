# DMS — FINANCIAL & INVENTORY RECONCILIATION & ACCOUNTANT POLICY REPORT

**Document ID:** `DMS-FIN-REC-2026-012-RC12`  
**Revision Date:** November 28, 2026 (documentation corrected after the tagged RC12 source; application source unchanged)  
**System:** DMS — Dispensary Management System  
**Authoritative Release:** `dms-v1.0.0-rc.12` (Enterprise Financial Integrity, Advance Refund Subledger & Reconciliation Closure; preserved RC11: `26cba66f2aeec35c1b16c45bdc022ad66fa64057`, RC10: `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`, RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Clean Client Database:** `dispensary_erp_rc12_clean_client` (75 tables, 83 FKs, 31 COA accounts, 458 essential rows, 70 empty tables, 0 operational records; SQL artifact `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql`, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1`)  
**Currency Localization:** Pakistani Rupee (`PKR` / `Rs.`, `en-PK`, 2-decimal precision)  
**Accountant Gate 3 Status:** **PENDING AUTHORIZED ACCOUNTANT REVIEW & SIGN-OFF (UNSIGNED)**

---

## 1. Exact Chart of Accounts Inventory (Verified Against `dispensary_erp_rc12_clean_client`)

All **31 seeded accounts** (`22` base + `9` RC10 extensions) in `chart_of_accounts` were queried directly from `dispensary_erp_rc12_clean_client` (`is_active = 1`, `current_balance = Rs. 0.00`):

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
> **Account `3020` Verification:** Direct query of `dispensary_erp_rc12_clean_client.chart_of_accounts` confirms `3020` is `Retained Earnings` (`Equity`, `Rs. 0.00`) — it is **not** Opening Balance Equity — matching `DMS_ENTERPRISE_FINANCIAL_ARCHITECTURE_SPEC.md`. Contra-assets `1039` and `1590` are stored as `Asset` type and reduce `totalAssets` in `GET /api/finance/statements`.

---

## 2. Complete RC12 Financial & Inventory Posting Matrix (Actual Code Behavior)

> [!CAUTION]
> **Manual Duplication Prohibited:** Because RC12 automatically posts balanced double-entry journals for finalized invoices, IPD discharges, payments, credit notes, refunds, GRNs, pharmacy COGS, stock write-offs, supplier settlements, patient advances, expenses, asset capitalization/depreciation, and payroll accrual/payout, operators must **NEVER** post duplicate manual journals in `/finance` for these workflows.

| Workflow | Source API & Function | Posting Timing | Debit Account | Credit Account | Atomicity & Controls | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OPD / Lab / Procedure / Consolidated Invoices** | `POST /api/billing/invoices` (`postInvoiceAccrualJournal`) | At invoice finalization | `1030` Accounts Receivable | `4010`–`4060` (line-item proportional) + `2030` (active tax only) | `withTransaction`, `idempotency_key`, inactive `tax_codes` blocked (`400`) | **Automated & Verified** |
| **IPD Discharge Invoice** | `PATCH /api/operations/admissions` (`action='discharge'`) | At discharge | `1030` Accounts Receivable | `4050` IPD Room & Bed Revenue | `withTransaction`, `FOR UPDATE`, bed released | **Automated & Verified** |
| **Partial & Full Payments** | `POST /api/billing/payments` (`postJournalEntry`) | At payment receipt | `1010` (Cash) or `1020` (Bank/Card) | `1030` (if accrued) / `40xx` (legacy unaccrued) | `FOR UPDATE`, overpayment blocked (`400`), `idempotency_key` | **Automated & Verified** |
| **Credit Notes & Refunds** | `POST /api/billing/credit-notes`, `POST /api/billing/refunds` | At approval / issuance | `4010`–`4060` | `1030` (credit note) / `1010`\|`1020` (refund) | `FOR UPDATE`, Separation of Duties | **Automated & Verified** |
| **Goods Received Notes (GRN)** | `POST /api/procurement/grn` (`postJournalEntry`) | At GRN receipt | `1040` Pharmacy Inventory | `2010` Accounts Payable | `withTransaction`, increments `suppliers.balance` & `medicine_batches` | **Automated & Verified** |
| **Supplier Payment Settlement** | `POST /api/procurement/suppliers/payments` | At settlement | `2010` Accounts Payable | `1010` or `1020` | `FOR UPDATE`, decrements `suppliers.balance`, overpayment blocked (`400`) | **Automated & Verified** |
| **Pharmacy Dispensing & Perpetual COGS** | `POST /api/pharmacy/dispense` | At dispense | `5010` COGS (`purchase_rate * qty`) + `1030` (invoice) | `1040` Inventory + `4020` Sales | `FOR UPDATE`, FEFO, blocks expired batches, `stock_ledger` | **Automated & Verified** |
| **Inventory Write-Offs & Adjustments** | `POST /api/pharmacy/adjustments` | At adjustment | `5080` (write-off) / `1040` (positive) | `1040` (write-off) / `5080` (positive) | `FOR UPDATE`, `stock_ledger` entry | **Automated & Verified** |
| **Patient Advances** | `POST /api/billing/advances` (`collect` / `apply` / `refund`) | At action | `1010`\|`1020` (collect), `2040` (apply/refund) | `2040` (collect), `1030` (apply), `1010`\|`1020` (refund) | `FOR UPDATE`; over-apply and over-refund blocked (`400`); each refund stored in `patient_advance_refunds` (method, reference, `idempotency_key`) | **Automated & Verified** |
| **Operating Expenses** | `POST /api/finance/expenses` | At expense entry | Selected `5xxx` account | `1010` or `1020` | `withTransaction` + balanced journal | **Automated & Verified** |
| **Asset Capitalization & Depreciation** | `POST/PATCH /api/assets` | At acquisition / depreciation | `1510`\|`1520` (acq), `5050` (dep) | `1020` (acq), `1590` Accum. Depr. (dep) | Duplicate period depreciation blocked (`400`) | **Automated & Verified** |
| **Payroll Accrual & Settlement** | `PATCH /api/hr/payroll` (`approve` / `pay`) | At approval & payout | `5020` (approve), `2020` (pay) | `2020` + `2050` (approve), `1020` (pay) | `hr:approve` RBAC, `withTransaction` | **Automated & Verified** |
| **Manual Journals, Transfers & Opening Balances** | `POST/PATCH /api/finance/journals`, `/transfers`, `/periods` | At posting | User-specified / `1010`↔`1020` | User-specified / `1010`↔`1020` | Period lock enforced, `DELETE` returns `403`, reversal via `PATCH`; transfers reject insufficient funds (`400`), lock accounts in `account_code` order, support `idempotency_key` | **Automated & Verified** |
| **Statements & 11-Area Reconciliation** | `GET /api/finance/statements`, `GET /api/finance/reconciliation` | Read-only query | N/A | N/A | TB, P&L, Balance Sheet, Cash Flow, AR/AP aging, 11-area checks | **Implemented (See §4.5)** |

---

## 3. Financial & Inventory Resolution Register (14 Items — RC12 Status)

| # | Gap / Area | RC12 Status | Verification Evidence (isolated DB) | Remaining Governance Notes |
| :--- | :--- | :--- | :--- | :--- |
| **1** | AR recognition & settlement (`1030`) | Implemented & verified | `ENT-01`, `FIN-REV-AR` | Pending Accountant Gate 3 sign-off |
| **2** | Dedicated IPD revenue (`4050`/`4060`) | Implemented & verified | `ENT-01`, IPD discharge billing in `test_inpatient_lifecycle_and_nat20.js` | Pending Gate 3 |
| **3** | Perpetual COGS (`5010`/`1040`) | Implemented & verified | `ENT-03`, `FIN-INV-COGS` | Valuation = batch `purchase_rate × qty` (FEFO); accountant to confirm method |
| **4** | Supplier settlement (`2010`) | Implemented & verified (API + UI) | `ENT-02`, `FIN-PROC-CONC`, `UI-07-SUP-PAY` | `/procurement` Supplier Payments |
| **5** | Patient advances (`2040`) incl. **refund records** | Implemented & verified (API + UI) | `ENT-01`, `FIN-ADV-CONC`, `ADV-REF-CONC-IDEM`, `UI-08-ADVANCE-FULL` (120 cash + 80 bank refund persisted in `patient_advance_refunds`) | `/billing` Patient Advances + Refund modal (method, reference) |
| **6** | Expired & damaged write-offs (`5080`) | Implemented & verified (API + UI) | `ENT-03`, `UI-10-INV-ADJ` | `/pharmacy` Inventory Adjustments |
| **7** | Inventory adjustments | Implemented & verified (API + UI) | `ENT-03`, `UI-10-INV-ADJ` | — |
| **8** | Asset acquisition accounting (`1510`/`1520`) | Implemented & verified | `ENT-05`, `FIN-ASSET-DEP` | Disposal gain/loss accounts pending accountant decision |
| **9** | Depreciation (`5050`/`1590`) | Implemented & verified | `ENT-05`, `FIN-ASSET-DEP` | Duplicate period depreciation blocked (`400`) |
| **10** | Payroll accrual & settlement (`2020`/`2050`) | Implemented & verified | `ENT-05`, `FIN-PAYROLL-ACCR` | Approve accrues `2020`; Pay clears `2020` |
| **11** | Financial statements | Implemented & verified | `ENT-06`, `FIN-STATEMENTS` | TB, P&L, Balance Sheet, Cash Flow, AR/AP aging |
| **12** | 11-area reconciliation | Implemented & verified | `FIN-RECON-DETECT`, `UI-12-RECONCILIATION`, `REC-NA-APPROVAL`, `G7`/`G8` | Area 4 (`1050`) is `NOT_CONFIGURED` until the accountant decides (§4 item 12); area 11 (`1020`) is `NOT_RECONCILED` until a bank statement is recorded. Neither is counted as reconciled. |
| **13** | Consolidated line-item allocation | Implemented & verified | `ENT-01`, `FIN-REV-AR` | `allocateProportional()` across `4010`–`4060` |
| **14** | Tax liability (`2030`) | Implemented; **inactive by default** | `ENT-04`, `SEC-TAX-RBAC`, `G9`, `G10` | `tax_codes` ships with 0 active rows; rates/exemptions await accountant confirmation |

### 3.1 Items Requiring Accountant Decision Before Go-Live
Accrual basis and invoice-time revenue (#1); COGS valuation method (#3); tax rates and exemptions (#14); applicability of general consumables reconciliation (#12, area 4); equity account for opening-balance offsets and opening balances; period-closing procedure; asset disposal accounts (#8).

### 3.2 Current Operating Procedure (automated postings)
1. **Do not duplicate automated postings.** Never post manual journals in `/finance` for patient payments, refunds, credit notes, invoices/IPD discharge, GRNs, supplier payments, dispensing, inventory adjustments, advances, expenses, asset capitalization/depreciation, or payroll.
2. **Period end (accountant):** review the 11-area reconciliation and resolve every `VARIANCE`; record the bank statement reconciliation; run asset depreciation from `/assets` for the period; approve and pay payroll in `/hr`; review Trial Balance and Balance Sheet; then lock the financial period.
3. **Manual journals** are reserved for accountant-approved adjustments that have no automated workflow, with a narration and an approver; corrections are made by reversal, never deletion.

---

## 4. Accountant Policy Confirmation Register (Implemented Policies Awaiting Confirmation)

| # | Policy Area | Implemented RC12 Behavior | Accountant Decision |
| :--- | :--- | :--- | :--- |
| **1** | Accrual accounting | Invoice finalization posts `Dr 1030 / Cr 40xx` | `[ ] Confirm` / `[ ] Change` |
| **2** | Revenue timing | Revenue at invoice time; payments settle `1030` | `[ ] Confirm` / `[ ] Change` |
| **3** | Accounts receivable | GL `1030` integrated with invoices | `[ ] Confirm` / `[ ] Change` |
| **4** | IPD / OT revenue | `4050` / `4060` | `[ ] Confirm` / `[ ] Change` |
| **5** | Inventory & COGS | Perpetual; batch purchase cost | `[ ] Confirm` / `[ ] Change` |
| **6** | Supplier settlement | Dedicated API, `2010` and subledger in one transaction | `[ ] Confirm` / `[ ] Change` |
| **7** | Patient advances | `2040`; refunds recorded per method in `patient_advance_refunds` | `[ ] Confirm` / `[ ] Change` |
| **8** | Depreciation | Automated monthly run (`5050`/`1590`) | `[ ] Confirm` / `[ ] Change` |
| **9** | Payroll | Accrue on approve (`2020`), settle on pay | `[ ] Confirm` / `[ ] Change` |
| **10** | Financial statements | TB, P&L, Balance Sheet, Cash Flow, aging | `[ ] Confirm` / `[ ] Change` |
| **11** | Tax | Configurable; none active until approved | `[ ] Provide rates/exemptions` |
| **12** | General consumables (`1050`) reconciliation | `NOT_CONFIGURED` (no independent subledger) | `[ ] Build subledger` / `[ ] Approve not applicable` |
| **13** | Opening balances | Posted via `/finance`; offset account chosen by accountant (`3010` Owner Equity / Retained Capital is the base equity account; `3020` is Retained Earnings) | `[ ] Approve account & balances` |
| **14** | Period closing | Open → closed/locked periods; closed-period postings rejected | `[ ] Approve procedure` |

---

## 4.5 Operational Reconciliation & Duplicate-Posting Controls

1. **Supplier balance vs. GL payable (`2010`):** GRN increments `suppliers.balance` and posts `Dr 1040 / Cr 2010`; `POST /api/procurement/suppliers/payments` posts `Dr 2010 / Cr 1010|1020` and decrements the balance atomically. A manual `Dr 2010` journal would desynchronize the subledger and must not be used.
2. **Tax (`2030`):** posted at invoice time only when an active tax code applies; no tax code is active by default and inactive codes are rejected server-side (`400`).
3. **Inventory (`1040`/`5010`):** perpetual; dispensing posts COGS and FEFO deducts batches in the same transaction.
4. **Consolidated invoices:** revenue split per line item across `4010`–`4060`.
5. **Advance refunds:** each refund is a `patient_advance_refunds` row with method, reference and journal link; the cash reconciliation (area 10) subtracts cash refunds only.
6. **Duplicate-posting prevention:** see `DMS_ENTERPRISE_FINANCIAL_ARCHITECTURE_SPEC.md` §5. Database freshness does not remove the risk; idempotency keys, unique business keys, row locks and period locks do, and manual journals for automated workflows remain prohibited.
7. **Reconciliation statuses:** `RECONCILED`, `VARIANCE`, `NOT_CONFIGURED`, `NOT_RECONCILED` and `APPROVED_NOT_APPLICABLE` are reported separately; only `RECONCILED` and `APPROVED_NOT_APPLICABLE` count toward `allReconciled`.
---

## 5. Authorized Accountant Sign-Off (Gate 3 Prerequisite)

- **Reviewed By (Client Accountant):** _______________________________
- **Policy Decision:** `[ ] APPROVED AS IMPLEMENTED` | `[ ] CHANGES REQUESTED` | `[X] PENDING REVIEW`
- **Signature & Date:** _______________________________ Date: ______________

---

## 6. RC12 Enterprise Financial Implementation Summary (All 12 Requirements)

Under `dms-v1.0.0-rc.12`, all 12 financial architecture requirements from `DMS_ENTERPRISE_FINANCIAL_ARCHITECTURE_SPEC.md` and Migrations `003` and `004` (`src/lib/migrations/003_enterprise_financial_architecture.sql`, `src/lib/migrations/004_patient_advance_refunds_and_reconciliation.sql`) are implemented and verified in isolated databases restored from the RC12 artifact lineage (75 tables, 83 FKs, 31 COA accounts in `dispensary_erp_rc12_clean_client`):

1. **9 COA extensions seeded (`Rs. 0.00`):** `1039` Allowance for Doubtful Receivables, `1590` Accumulated Depreciation, `2040` Patient Advances & Deposits, `2050` Payroll Deductions & Withholdings Payable, `3020` Retained Earnings, `4050` IPD Room & Bed Revenue, `4060` Operation Theater & Surgical Revenue, `5080` Inventory Write-Off & Adjustment Expense, `5090` Bad Debt Expense.
2. **Automated accrual & perpetual accounting:** invoice and IPD discharge posting with line-item allocation; payments settling `1030`; perpetual COGS; supplier settlement; patient advances (collect/apply/refund with refund records); credit notes; inventory adjustments; fixed assets and period depreciation; payroll accrual and settlement.
3. **RC12 corrections:** `patient_advance_refunds` subledger and refund modal; `reconciliation_approvals` with authorized, audited `PUT`; `allReconciled` and `statusCounts` corrected; cash reconciliation includes actual advance refunds; fund transfer insufficient-funds, locking and idempotency safeguards.
4. **Statements, periods, taxes & reconciliation:** `GET /api/finance/statements`, `GET/POST/PATCH /api/finance/periods`, `GET/POST/PATCH /api/finance/taxes` (0 active rows by default; activation requires `finance:approve`, audited), `GET/POST/PATCH/PUT /api/finance/reconciliation`, and immutable journals (`DELETE` returns `403`; reversal via `PATCH /api/finance/journals`).

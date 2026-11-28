# DMS — FINANCIAL & INVENTORY RECONCILIATION & ACCOUNTANT POLICY REPORT

**Document ID:** `DMS-FIN-REC-2026-010-RC10`  
**System:** DMS — Dispensary Management System  
**Authoritative Release:** `dms-v1.0.0-rc.10` (Enterprise Accrual Accounting & Reconciliation; preserved RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Clean Client Database:** `dispensary_erp_rc10_clean_client` (73 tables, 79 FKs, 31 COA accounts, 0 operational records; SQL artifact `backups/dms_clean_client_initialization_pkr_rc10_1795864692757.sql`, SHA-256 `d6869cf2d0fd8b1c0d038933ed571761cc59540a55ba61b2aec45bf87fa1e3eb`)  
**Currency Localization:** Pakistani Rupee (`PKR` / `Rs.`, `en-PK`, 2-decimal precision)  
**Accountant Gate 3 Status:** **PENDING AUTHORIZED ACCOUNTANT REVIEW & SIGN-OFF (UNSIGNED)**

---

## 1. Exact Chart of Accounts Inventory (Verified Against `dispensary_erp_clean_client`)

All 22 seeded accounts in `chart_of_accounts` were queried directly from `dispensary_erp_clean_client` (`is_active = 1`, `current_balance = Rs. 0.00`):

| Code | Account Name | Type | Normal Balance | Opening Balance |
| :--- | :--- | :--- | :--- | :--- |
| `1010` | Cash on Hand | Asset | Debit | `Rs. 0.00` |
| `1020` | Bank Account - Operating | Asset | Debit | `Rs. 0.00` |
| `1030` | Accounts Receivable (Patients) | Asset | Debit | `Rs. 0.00` |
| `1040` | Pharmacy Inventory Asset | Asset | Debit | `Rs. 0.00` |
| `1050` | General Consumables Asset | Asset | Debit | `Rs. 0.00` |
| `1510` | Medical Equipment | Asset | Debit | `Rs. 0.00` |
| `1520` | Furniture & Fixtures | Asset | Debit | `Rs. 0.00` |
| `2010` | Accounts Payable (Suppliers) | Liability | Credit | `Rs. 0.00` |
| `2020` | Accrued Payroll & Salaries | Liability | Credit | `Rs. 0.00` |
| `2030` | Taxes Payable | Liability | Credit | `Rs. 0.00` |
| `3010` | Owner Equity / Retained Capital | Equity | Credit | `Rs. 0.00` |
| `4010` | Consultation Fee Revenue | Revenue | Credit | `Rs. 0.00` |
| `4020` | Pharmacy Medicine Sales Revenue | Revenue | Credit | `Rs. 0.00` |
| `4030` | Laboratory Test Revenue | Revenue | Credit | `Rs. 0.00` |
| `4040` | Clinical Procedures Revenue | Revenue | Credit | `Rs. 0.00` |
| `5010` | Cost of Goods Sold (Medicines) | Expense | Debit | `Rs. 0.00` |
| `5020` | Salaries & Staff Benefits | Expense | Debit | `Rs. 0.00` |
| `5030` | Clinic Rent & Lease | Expense | Debit | `Rs. 0.00` |
| `5040` | Utilities & Electricity | Expense | Debit | `Rs. 0.00` |
| `5050` | Depreciation Expense | Expense | Debit | `Rs. 0.00` |
| `5060` | Repairs & Maintenance | Expense | Debit | `Rs. 0.00` |
| `5070` | General Administration & Supplies | Expense | Debit | `Rs. 0.00` |

---

## 2. Complete Financial & Inventory Posting Matrix (Actual Code Audit)

| Workflow | Source API & Function | Posting Timing | Debit Account | Credit Account | Atomicity & Controls | Implemented? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OPD / Lab / Procedure / Pharmacy / Consolidated Invoices** | `POST /api/billing/invoices` | At invoice creation | *None* (receivable tracked on `invoices.balance_amount`) | *None* | `withTransaction`, retry on `ER_DUP_ENTRY`, `INV-YYYYMM-XXXX` | Yes (receivable only) |
| **IPD Discharge Invoice** | `PATCH /api/operations/admissions` (`action='discharge'`) | At discharge | *None* (creates unpaid `'ipd'` invoice with `room_charge`/`bed_charge`) | *None* | `withTransaction`, bed released to `available` | Yes (receivable only) |
| **Partial & Full Payments** | `POST /api/billing/payments` (`postJournalEntry`) | At payment receipt | `1010` (Cash) or `1020` (Bank/Card/Online) | `4010` (Consultation/`'ipd'`), `4020` (Pharmacy), `4030` (Lab), `4040` (Procedure) | `SELECT ... FOR UPDATE`, updates `paid_amount`, `balance_amount`, `payment_status` | Yes (`FIN-01` PASS) |
| **Discounts** | `POST /api/billing/invoices` | At invoice creation | Reduces `grand_total` directly | *None* (no contra-revenue journal) | `Math.max(0, subtotal - discount + tax)` | Yes (net-of-discount) |
| **Refund Request & Execution** | `POST /api/billing/refunds` (`postJournalEntry`) | At refund approval | `4010`/`4020`/`4030`/`4040` | `1010` or `1020` | `FOR UPDATE`, Separation of Duties (cashier/requester blocked from approving), `REF-` negative payment | Yes |
| **Goods Received Notes (GRN)** | `POST /api/procurement/grn` (`postJournalEntry`) | At GRN receipt | `1040` (Pharmacy Inventory Asset) | `2010` (Accounts Payable) | `withTransaction`, increments `suppliers.balance` & `medicine_batches` | Yes |
| **Pharmacy Dispensing & FEFO** | `POST /api/pharmacy/dispense` | At dispense | *None* (creates unpaid `'pharmacy'` invoice) | *None* (`5010` COGS & `1040` credit **not** auto-posted) | `FOR UPDATE`, blocks expired batches, logs `stock_ledger` | Yes (stock + invoice; no auto-COGS) |
| **Operating Expenses** | `POST /api/finance/expenses` (`postJournalEntry`) | At expense entry | Selected `5xxx` account (default `5070`) | `1010` (Cash) or `1020` (Bank) | `withTransaction` + balanced journal | Yes (`FIN-02` PASS) |
| **Payroll Disbursement** | `PATCH /api/hr/payroll` (`action='pay'`) | At salary payment | `5020` (Salaries & Staff Benefits) | `1020` (Bank Account - Operating) | `hr:approve` RBAC, `withTransaction` | Yes (no auto-accrual to `2020`) |
| **Asset Registration & Depreciation** | `POST/PATCH /api/assets` | At action | *None* (updates `assets.current_book_value` only) | *None* (`1510`/`5050` **not** auto-posted) | Subledger tracking only | Partial (subledger only) |
| **Manual Journal Vouchers** | `POST /api/finance/journals` (`postJournalEntry`) | At posting | User-specified | User-specified | Rejects $\sum D \neq \sum C$ (`HTTP 400`) | Yes (`FIN-03` PASS) |
| **Financial Summary Report** | `GET /api/reports?type=financial` | Read-only query | Aggregates `invoices`, `payments`, `expenses` | N/A | RBAC restricts clinical/inventory roles (`403`) | Yes (cash-basis summary; no automated Balance Sheet endpoint) |
| **Supplier Payment Settlement, Patient Advances, Inventory Write-Offs** | Not implemented as dedicated GL-posting endpoints | — | — | — | Must be recorded via `POST /api/finance/journals` if needed | **Not implemented** |

---

## 3. Financial & Inventory Gap Register (14-Item Review)

| # | Gap / Area | Existing Implementation | Classification | Financial Impact | Policy Decision Needed | Proposed Minimum Technical Solution | Required DB / Permissions | Test Scenarios |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **AR Recognition & Settlement** | `invoices` tracks `balance_amount`; `1030` unused | Optional enhancement (cash-basis active) | Unpaid invoices stay off GL until paid | Cash vs. accrual recognition | Post `Dr 1030 / Cr 40xx` on invoice creation; `Dr 1010|1020 / Cr 1030` on payment | None (`1030` exists); `billing:create` | Create unpaid invoice → verify `1030` Dr; pay → `1030` Cr = 0 |
| **2** | **Dedicated IPD Revenue Classification** | `'ipd'` payments credit `4010` | Optional enhancement | IPD revenue grouped under `4010` | Separate IPD COA vs. `4010` | Add `4050` IPD Revenue if approved; route `'ipd'` in `payments/route.js` & `refunds/route.js` | New COA row (requires approval); `billing:create` | Discharge IPD + collect payment → verify `4050` Cr |
| **3** | **Automated Pharmacy COGS & Inventory Valuation** | `dispense/route.js` updates `medicine_batches` & `stock_ledger`; no `5010`/`1040` GL | Optional enhancement (periodic COGS) | Inventory asset `1040` & COGS `5010` require manual journal | Perpetual vs. periodic inventory | Post `Dr 5010 / Cr 1040` using `batch.purchase_price * qty` inside `dispense/route.js` | None (`5010`,`1040` exist); `pharmacy:edit` | Dispense batch → verify `5010` Dr & `1040` Cr |
| **4** | **Supplier Payment Settlement & AP Reconciliation** | `grn/route.js` credits `2010` & increments `suppliers.balance`; no settlement API | Mandatory if AP settlement in UI required; else manual journal | `2010` & `suppliers.balance` cannot be settled via API | Automated AP voucher vs. manual journal | Add `POST /api/procurement/suppliers/payments` (`Dr 2010 / Cr 1010|1020`, decrement `suppliers.balance`) | Optional `supplier_payments` table; `procurement:edit` + `finance:create` | Settle GRN payable → `2010` Dr & `suppliers.balance` reduced |
| **5** | **Patient Advance Collection, Application & Refund** | Not implemented (no advance liability COA or API) | Optional enhancement | Advances cannot be held as liability | Patient advance policy | Add `2040 Patient Advances` COA + advance deposit/apply endpoints | New COA row + `patient_advances` table; `billing:create` | Collect advance → `2040` Cr; apply to invoice → `2040` Dr |
| **6** | **Expired & Damaged Inventory Write-Offs** | Expired dispensing blocked (`dispense/route.js`); no write-off GL API | Optional enhancement | Expired/damaged stock write-off is manual | Write-off approval & expense account | Add batch write-off endpoint (`Dr 5070/5010 / Cr 1040` + `stock_ledger` entry) | None; `pharmacy:approve` | Write off expired batch → qty 0, `1040` Cr |
| **7** | **Inventory Returns & Adjustments** | No supplier return or stock adjustment GL API | Optional enhancement | Physical count variances require manual journal | Variance threshold & approval | Add stock adjustment endpoint posting `1040` vs. `5070`/`2010` | None; `inventory:approve` | Adjust stock -5 → `stock_ledger` + balanced GL |
| **8** | **Asset Acquisition Accounting** | `POST /api/assets` records asset subledger; no `1510`/`1520` GL | Optional enhancement | Fixed asset purchases not auto-posted to GL | Capitalization via subledger vs. manual journal | Optionally post `Dr 1510|1520 / Cr 1020|2010` on asset creation | None (`1510`,`1520` exist); `assets:create` | Register equipment → `1510` Dr |
| **9** | **Automated Depreciation Journal Postings** | `PATCH /api/assets` (`depreciate`) updates `current_book_value`; no `5050` GL | Optional enhancement | Depreciation expense `5050` requires manual journal | Monthly depreciation method & contra-asset | Post `Dr 5050 / Cr 1510|1520` (or contra-asset if added) | None (or `1590` Accum. Depr.); `assets:edit` | Depreciate asset → `5050` Dr |
| **10** | **Payroll Accrual & Settlement** | `PATCH /api/hr/payroll` (`pay`) posts `Dr 5020 / Cr 1020`; `2020` unused | Optional enhancement (cash-basis payroll) | Salaries hit expense on payout, not accrual | Cash-basis vs. `2020` accrual | On `approve`: `Dr 5020 / Cr 2020`; on `pay`: `Dr 2020 / Cr 1020` | None (`2020` exists); `hr:approve` | Approve payroll → `2020` Cr; Pay → `2020` Dr |
| **11** | **Automated Balance Sheet Reporting** | `GET /api/reports?type=financial` returns cash summary; no Balance Sheet endpoint | Optional enhancement | Accountant exports COA balances from `/api/finance/accounts` | Required statutory statement format | Add `GET /api/reports?type=balance_sheet` grouping `chart_of_accounts` by `account_type` | None; `reports:view` + financial role guard | Query Balance Sheet → `Assets = Liabilities + Equity + Net Income` |
| **12** | **Financial Subledger-to-GL Reconciliation** | Manual SQL/audit check (`invoices`, `payments`, `suppliers`, `assets` vs. `chart_of_accounts`) | Optional enhancement | No automated UI reconciliation report | Reconciliation cadence | Add read-only reconciliation endpoint comparing `invoices`, `suppliers.balance`, `batches`, `assets` vs. COA | None; `finance:view` | Run reconciliation → Rs. 0.00 variance |
| **13** | **Consolidated Invoice Revenue Allocation** | `POST /api/billing/payments` maps entire payment to 1 revenue account by `invoice_type` | Optional enhancement | Mixed-item invoices credit a single revenue head | Line-item revenue split vs. header type | Allocate `payments` proportionally across `invoice_items.item_type` (`4010`–`4040`) | None; `billing:create` | Pay mixed invoice → proportional credits to `4010` & `4020` |
| **14** | **Tax Liability Treatment** | `invoices.tax_amount` added to `grand_total`; `2030 Taxes Payable` unused | Optional enhancement (tax = Rs. 0.00 default) | Collected tax would credit `40xx` instead of `2030` if tax > 0 | Applicable tax rate & `2030` split | Split proportional `tax_amount` into `Cr 2030` inside `payments/route.js` | None (`2030` exists); `billing:create` | Pay taxed invoice → `2030` Cr |

### 3.1 Explicit 4-Way Scope Classification Summary
- **Confirmed Reconciliation / Policy-Critical Items (Require Accountant Decision Before Go-Live):** Item **#4** (Supplier Payment Settlement vs. `2010` AP subledger), Item **#14** (Nonzero Tax Liability `2030` separation if tax > 0 is enabled), Item **#3** (Perpetual vs. Periodic Pharmacy COGS `5010`/`1040`), Item **#13** (Mixed-Service Consolidated Invoice line-item allocation).
- **Accounting-Policy-Dependent Items:** Item **#1** (Cash vs. Accrual AR `1030`), Item **#2** (Dedicated IPD revenue head vs. `4010`), Item **#10** (Cash vs. `2020` Payroll Accrual).
- **Optional Future Enhancements (If Manual GL Approved):** Items **#5** (Patient Advances), **#6–#7** (Expired/Damaged Write-Off & Adjustments UI), **#8–#9** (Automated Asset Capitalization & Depreciation `5050`), **#11–#12** (Automated Balance Sheet & Subledger Reconciliation UI).

### 3.2 Practical Manual Operating Procedure (Where Manual GL Is Approved)
1. **Do Not Duplicate Automated Postings:** Never post manual journals in `/finance` for Patient Payments (`POST /api/billing/payments`), Refunds (`POST /api/billing/refunds`), GRNs (`POST /api/procurement/grn`), Expenses (`POST /api/finance/expenses`), or Payroll Payouts (`PATCH /api/hr/payroll`).
2. **Monthly Period-End Manual Journals:** When operating under cash/periodic policy, the Accountant posts: (a) Periodic COGS (`Dr 5010 / Cr 1040`) from `stock_ledger` cost totals; (b) Monthly Depreciation (`Dr 5050 / Cr 1510|1520`) from `/assets` book value schedule; (c) Supplier Settlements (`Dr 2010 / Cr 1010|1020`) noting the supplier reference.

---

## 4. Accountant Policy Decision Register (10 Decisions Required Before Gate 3)

| # | Policy Area | Current Implemented Behavior | Decision Options for Client Accountant |
| :--- | :--- | :--- | :--- |
| **1** | **Cash vs. Accrual Accounting** | Cash/collection-basis GL (`invoices` = memo receivable until paid) | `[ ] Approve Cash-Basis` / `[ ] Require Accrual-Basis` |
| **2** | **Invoice-Time vs. Payment-Time Revenue** | Revenue (`4010`–`4040`) credited at `POST /api/billing/payments` | `[ ] Approve Payment-Time` / `[ ] Require Invoice-Time` |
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

1. **Supplier Balance vs. GL Payable (`2010`):** `POST /api/procurement/grn` atomically increments `suppliers.balance` and posts `Dr 1040 / Cr 2010`. Because no dedicated supplier payment API exists yet, settling a supplier via manual journal (`Dr 2010 / Cr 1020`) updates GL `2010` without decrementing `suppliers.balance` — a dedicated settlement endpoint is required if subledger AP aging must stay synchronized automatically.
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

Under `dms-v1.0.0-rc.10`, all 12 financial architecture requirements from `DMS_ENTERPRISE_FINANCIAL_ARCHITECTURE_SPEC.md` (`DMS-FIN-ARCH-2026-010-PROPOSED`) and Migration `003` (`src/lib/migrations/003_enterprise_financial_architecture.sql`) are implemented and verified in `dispensary_erp_rc10_clean_client` (73 tables, 79 FKs, 31 COA accounts):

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

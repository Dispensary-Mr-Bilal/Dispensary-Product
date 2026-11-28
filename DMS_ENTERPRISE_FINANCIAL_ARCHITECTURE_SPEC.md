# DMS â€” ENTERPRISE FINANCIAL ARCHITECTURE, MIGRATION & POLICY SPECIFICATION (IMPLEMENTED IN RC10 â€” PENDING ACCOUNTANT SIGN-OFF)

**Document ID:** `DMS-FIN-ARCH-2026-012-RC12`  
**Authoritative Release:** `dms-v1.0.0-rc.12` (Preserved RC11: `26cba66f2aeec35c1b16c45bdc022ad66fa64057`, RC10: `c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`, RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Preserved Prior Release:** `dms-v1.0.0-rc.9` (`8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Clean RC12 Initialization Artifact:** `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` (75 tables, 83 FKs, 31 COA accounts, 0 users, 0 operational records; 134,882 bytes, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1`)  
**Target Clean RC12 Database:** `dispensary_erp_rc12_clean_client` (Note: historical `dispensary_erp_clean_client` contains 70 synthetic rows across 19 operational tables and `dispensary_erp_rc10_clean_client` is preserved as RC10 evidence; neither should be delivered)  
**Status:** **IMPLEMENTED & VERIFIED IN RC10 â€” PENDING FORMAL ACCOUNTANT & CLIENT ACCEPTANCE (0/5 GATES SIGNED)**

---

## 1. Purpose & Governance Gate

This specification defines the exact technical design, Chart of Accounts extensions, additive database migrations, posting rules, and isolated test matrix required to transition DMS from its current RC9 **cash/collection-basis** model to an **integrated accrual-based double-entry accounting system**.

Per DMS release governance, **no accounting behavior, Chart of Accounts rows, permissions, or database schemas have been modified in RC9** (`8db7578c5f0083dc5476505a203be818ebda40f7`). Implementation and RC10 creation will proceed only after the authorized Client Accountant signs Section 7 of this document.

---

## 2. Proposed Accounting Policy & Posting Matrix (12 Areas)

| # | Financial Area | Current RC9 Behavior | Proposed Target Behavior (Pending Approval) | Target Journal Posting (Dr / Cr) |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Revenue Recognition & AR** | GL posted only at payment (`POST /api/billing/payments`) | **Accrual:** Recognize revenue on invoice finalization; settle `1030` on payment | Finalize: `Dr 1030 / Cr 40xx (+ 2030)`<br>Collect: `Dr 1010\|1020 / Cr 1030` |
| **2** | **Consolidated Invoices** | Header `invoice_type` routes entire payment to one account | **Line-Item Allocation:** Split revenue & proportional discount/tax per `invoice_items.item_type` | `Cr 4010/4020/4030/4040/4050/4060` per line |
| **3** | **IPD Revenue** | `'ipd'` payments credit `4010` Consultation Revenue | **Dedicated IPD Accounts:** Separate IPD room/bed (`4050`) & OT (`4060`) revenue | `Dr 1030 / Cr 4050` (Room/Bed), `4060` (OT) |
| **4** | **Supplier Payments & AP** | GRN posts `Dr 1040 / Cr 2010`; no settlement API | **Integrated AP Settlement:** Atomic supplier payment + `suppliers.balance` decrement + aging | `Dr 2010 / Cr 1010\|1020` (reduces `suppliers.balance`) |
| **5** | **Pharmacy COGS & Inventory** | FEFO `stock_ledger` only; no `5010`/`1040` GL on dispense | **Perpetual COGS:** Post actual consumed `medicine_batches.purchase_price * qty` | `Dr 5010 / Cr 1040` (per batch cost, never retail) |
| **6** | **Stock Write-Offs & Returns** | No write-off/return GL API | **Controlled Adjustments:** Expired/damaged write-offs, supplier returns, eligible patient returns | Write-off: `Dr 5080 / Cr 1040`<br>Sup. Return: `Dr 2010 / Cr 1040` |
| **7** | **Tax Liability (`2030`)** | `tax_amount` credited to `40xx` on payment | **Tax Engine:** Configurable taxable/exempt items & rates; separate output tax in `2030` | Invoice: `Cr 2030`<br>Remit: `Dr 2030 / Cr 1010\|1020` |
| **8** | **Patient Advances** | Not implemented | **Advance Liability (`2040`):** Collect deposit, apply to posted invoice, refund unused | Collect: `Dr 1010\|1020 / Cr 2040`<br>Apply: `Dr 2040 / Cr 1030` |
| **9** | **Fixed Assets & Depreciation** | Subledger `assets` only; no GL | **Capitalization & Depreciation:** Acquisition GL + monthly `5050` / `1590` + disposal gain/loss | Acq: `Dr 1510\|1520 / Cr 1020\|2010`<br>Depr: `Dr 5050 / Cr 1590` |
| **10** | **Payroll Accrual** | Posts `Dr 5020 / Cr 1020` on `pay` only | **Accrual & Settlement:** Accrue on `approve`; settle `2020` on `pay` (no double expense) | Approve: `Dr 5020 / Cr 2020 (+2050)`<br>Pay: `Dr 2020 / Cr 1020` |
| **11** | **Cash/Bank & Transfers** | Shift tracking + payments/expenses | **Internal Transfers:** Cashâ†”Bank transfers without revenue/expense distortion + bank rec | `Dr 1020 / Cr 1010` (or vice versa) |
| **12** | **Financial Statements & Periods** | Cash summary in `/api/reports` + COA list | **Full Statements & Period Lock:** GL, Trial Balance, P&L, Balance Sheet, Cash Flow, 11-Subledger Rec | Enforces `Assets = Liabilities + Equity` |

---

## 3. Proposed Chart of Accounts Extension (Preserving All 22 Existing Accounts)

All 22 existing accounts (`1010`â€“`5070`) remain **unchanged**. Proposed additive accounts (subject to accountant approval):

| Code | Proposed Account Name | Type | Normal Balance | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `1039` | Allowance for Doubtful Receivables | Asset (Contra) | Credit | Bad debt provisioning (optional) |
| `1590` | Accumulated Depreciation | Asset (Contra) | Credit | Preserves gross `1510`/`1520` cost separately |
| `2040` | Patient Advances & Deposits | Liability | Credit | Unapplied OPD/IPD patient deposits |
| `2050` | Payroll Deductions & Withholdings Payable | Liability | Credit | Tax/EOBI/PF payroll deductions |
| `3020` | Retained Earnings (Current / Prior) | Equity | Credit | Year-end closing without double-counting P&L |
| `4050` | IPD Room & Bed Revenue | Revenue | Credit | Dedicated inpatient accommodation revenue |
| `4060` | Operation Theater & Surgical Revenue | Revenue | Credit | Dedicated OT revenue |
| `5080` | Inventory Write-Off & Adjustment Expense | Expense | Debit | Expired/damaged/shrinkage stock losses |
| `5090` | Bad Debt Expense | Expense | Debit | Authorized uncollectible receivable write-offs |

---

## 4. Proposed Additive Database Migration Plan (Zero Destructive DDL)

Before any migration executes, an AES-256-GCM pre-migration backup (`scripts/backup_encrypted.js`) and isolated restoration test are mandatory.

1. **Centralized Engine Enhancements (`journal_entries`):** Add `idempotency_key` (`UNIQUE`), `period_id`, `branch_id`, `department_id`, `approved_by`, `reversed_entry_id`, and `status` (`draft`/`approved`/`posted`/`reversed`). Prevent `DELETE` on posted journals.
2. **Accounting Periods & Opening Balances:** Add `financial_periods` (`start_date`, `end_date`, `status` = `open`/`closed`/`locked`).
3. **Subledger Tables (Additive):**
   - `supplier_payments` & `supplier_payment_allocations` (atomic `suppliers.balance` + `2010` sync).
   - `tax_codes` (rate, type, effective dates, `is_active`; zero default tax rates invented).
   - `patient_advances` & `patient_advance_applications` (atomic `2040` tracking).
   - `inventory_adjustments` (type, batch_id, qty, unit_cost, total_cost, reason, approver, journal_id).
   - `credit_notes` (linked to `invoices`, line-item tax/revenue reversal).
   - `assets` additive columns (`in_service_date`, `salvage_value`, `depreciation_method`, `accumulated_depreciation`) + `asset_depreciation_runs` (unique `(asset_id, period_id)` preventing duplicate depreciation).
   - `fund_transfers` (cashâ†”bank internal transfers).

---

## 5. Accrual Transition & Duplicate-Revenue Prevention Strategy

- **Fresh Clean Target (`dispensary_erp_rc10_clean_client` via `dms_clean_client_initialization_pkr_rc8_1795805353281.sql`):** Contains **0** invoices, **0** payments, **0** journal entries, and **0** users. Provisioning this fresh empty database and applying the approved accrual policy before client onboarding requires **zero historical data backfill** and carries zero duplicate-revenue risk.
- **Historical `dispensary_erp_clean_client` & `dispensary_erp`:** Preserved untouched (`dispensary_erp_clean_client` holds 70 synthetic rows from pre-hardening `test-workflows.js` runs and is excluded from client delivery).

---

## 6. Isolated Financial Integration Test Matrix (Post-Approval Execution)

Upon approval and implementation, an isolated suite (`scripts/test_enterprise_financial_integration.js`) will verify against a freshly migrated sandbox DB (`0` diffs on `dispensary_erp_clean_client` & `dispensary_erp`):
1. **AR & Accrual:** Finalize invoice (`Dr 1030 / Cr 40xx`) â†’ partial payment (`Dr 1010 / Cr 1030`) â†’ full payment (`1030 = 0`, no duplicate revenue) â†’ credit note â†’ bad debt write-off.
2. **Supplier AP:** GRN (`Dr 1040 / Cr 2010`) â†’ concurrent partial/full settlement (`Dr 2010 / Cr 1020`, `suppliers.balance = 0`) â†’ duplicate rejection â†’ reversal.
3. **Perpetual COGS & Adjustments:** Multi-batch FEFO dispense using `purchase_price` (`Dr 5010 / Cr 1040`) â†’ expired write-off (`Dr 5080 / Cr 1040`) â†’ supplier return â†’ negative stock blocked.
4. **IPD, Tax & Consolidated:** Mixed invoice line-item split (`4010`+`4020`+`4050`+`2030`) â†’ rounding reconciliation â†’ advance collection (`2040`) & application.
5. **Fixed Assets, Payroll & Statements:** Capitalization â†’ period depreciation (`Dr 5050 / Cr 1590`, duplicate blocked) â†’ disposal gain/loss â†’ payroll accrual (`Dr 5020 / Cr 2020`) & payout (`Dr 2020 / Cr 1020`) â†’ Trial Balance, Income Statement, Balance Sheet (`A = L + E`), Cash Flow, 11-subledger reconciliation, and closed-period rejection.

---

## 7. Required Accountant & Stakeholder Authorizations

1. **Accountant Policy Approval (12 Areas in Section 2):** `[ ] APPROVED` | `[ ] MODIFIED` | `[X] PENDING ACCOUNTANT APPROVAL`
2. **Chart of Accounts Extension Approval (Section 3):** `[ ] APPROVED` | `[ ] MODIFIED` | `[X] PENDING ACCOUNTANT APPROVAL`
3. **Database Migration & RC10 Implementation Authorization:** `[ ] AUTHORIZED` | `[X] PENDING STAKEHOLDER AUTHORIZATION`

**Authorized Client Accountant:** _______________________________ Date: ______________  
**Client Project Sponsor:** ___________________________________ Date: ______________

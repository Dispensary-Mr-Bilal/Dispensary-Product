# DMS — Accountant Decision Register (12 Pending Policy Decisions)

**Document ID:** DMS-ACCT-DEC-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727` (Post-tag docs: `6b9f627`)
**Revision Date:** November 29, 2026
**Status:** PENDING AUTHORIZED ACCOUNTANT DECISION (0 / 12 Approved)

> [!IMPORTANT]
> No tax rates, depreciation percentages, opening balances, or accounting policies have been invented or pre-approved. All 12 decisions require formal review and written authorization by the client's appointed Chartered Accountant before live financial operations commence. Where a requested policy is not supported by the frozen RC12 application, it must be logged as a separate Change Request.

---

## Decision 1 — Chart of Accounts (31 Accounts) Approval

- **Implemented System Behavior:** Clean RC12 database (`dispensary_erp_rc12_clean_client`) seeds 31 standard accounts across Asset, Liability, Equity, Revenue, and Expense classifications (including `3020 Retained Earnings`), all initialized at `Rs. 0.00`.
- **Proposed Operating Policy:** Adopt the 31-account Chart of Accounts as seeded, with optional client-specific sub-accounts added via Finance > Chart of Accounts if needed.
- **Supported Options in RC12:**
  1. Approve the 31 seeded accounts as-is.
  2. Approve seeded accounts plus additional custom sub-accounts created through the UI/API (`POST /api/finance/accounts`).
- **Configuration Requirements:** Accountant review of all 31 account codes and classifications; add any required sub-accounts before opening balances are posted.
- **Accounting Implications:** Automated journal posting maps directly to codes `1010`, `1020`, `1030`, `1039`, `1040`, `1510`, `1520`, `1590`, `2010`, `2020`, `2030`, `2040`, `2050`, `3010`, `3020`, `4010`–`4060`, `5010`–`5090`. Core system account codes must not be deleted or repurposed.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 2 — General Consumables Account `1050` Applicability

- **Implemented System Behavior:** Account `1050` (*General Consumables Asset*) exists in the COA at `Rs. 0.00`. In `GET /api/finance/reconciliation`, Area 4 (*General Consumables Inventory*) intentionally reports `NOT_CONFIGURED` because no independent consumables subledger exists in RC12. It is NOT counted as reconciled in `allReconciled`.
- **Proposed Operating Policy:** Accountant confirms whether general consumables are expensed directly on purchase (`5070`), tracked via an authorized manual reconciliation, or excluded as `APPROVED_NOT_APPLICABLE` via `PUT /api/finance/reconciliation` (requires `finance:approve`).
- **Supported Options in RC12:**
  1. Expense general consumables directly (`5070`) and mark Area 4 as `APPROVED_NOT_APPLICABLE` with documented reason via `PUT /api/finance/reconciliation`.
  2. Retain `NOT_CONFIGURED` until a separate Change Request authorizes an independent consumables subledger.
- **Configuration Requirements:** If Option 1 is chosen, Accountant executes `PUT /api/finance/reconciliation` with a formal reason; action is recorded in `reconciliation_approvals` and `audit_logs`.
- **Accounting Implications:** Determines whether non-pharmacy consumables are capitalized in `1050` or expensed immediately, and whether `allReconciled` can evaluate to `true`.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 3 — Applicable Tax Rates and Exemptions

- **Implemented System Behavior:** `tax_codes` table has **0 active tax codes** by default (`dispensary_erp_rc12_clean_client`). Creating and activating tax codes (`POST / PATCH /api/finance/taxes`) requires `Accountant` / `finance:approve` authorization and is audit-logged. Inactive tax codes are rejected on invoices (`400`).
- **Proposed Operating Policy:** Accountant supplies applicable Pakistani federal/provincial GST, withholding, or healthcare exemption rules and activates only approved tax codes.
- **Supported Options in RC12:**
  1. Configure and activate applicable percentage tax codes mapped to `2030 Taxes Payable`.
  2. Confirm zero-rated/exempt tax treatment (0 active tax codes) if legally applicable to the dispensary.
- **Configuration Requirements:** Accountant creates and activates approved tax codes in Finance > Tax Configuration (`PATCH /api/finance/taxes`).
- **Accounting Implications:** Active tax codes split tax liability into `2030 Taxes Payable` on invoices; do NOT assume tax-exempt status without written accountant confirmation.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 4 — Opening Balance Amounts

- **Implemented System Behavior:** All 31 COA accounts start at `Rs. 0.00`. `opening_balances` table is empty.
- **Proposed Operating Policy:** Accountant supplies verified trial balance / balance-sheet opening figures as of the cutover date and posts them via the Opening Balances workflow.
- **Supported Options in RC12:**
  1. Post balanced opening entries (`Dr = Cr`) as of cutover date via Finance > Opening Balances.
  2. Start with zero balances (only for a brand-new greenfield facility with no prior assets, cash, receivables, or payables).
- **Configuration Requirements:** Open initial financial period (`POST /api/finance/periods`), then post verified opening balances.
- **Accounting Implications:** Establishes baseline Cash (`1010`), Bank (`1020`), Receivables (`1030`), Inventory (`1040`), Fixed Assets (`1510`/`1520`), Payables (`2010`), Equity (`3010`), and Retained Earnings (`3020`).
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 5 — Asset Depreciation Policy

- **Implemented System Behavior:** Fixed assets (`assets`, `asset_depreciation_runs`) support straight-line depreciation posting (`Dr 5050 Depreciation Expense / Cr 1590 Accumulated Depreciation`). Specific depreciation rates and useful lives are not pre-seeded.
- **Proposed Operating Policy:** Accountant defines useful life / annual straight-line depreciation rates per asset category (`1510 Medical Equipment`, `1520 Furniture & Fixtures`) and monthly/annual posting cadence.
- **Supported Options in RC12:**
  1. Straight-line depreciation per asset record with periodic depreciation run.
  2. Reducing-balance or custom tax depreciation (NOT natively automated in RC12 — would require manual adjustment or separate Change Request).
- **Configuration Requirements:** Set useful life / rate when registering each asset in HR & Assets > Assets.
- **Accounting Implications:** Governs periodic charge to `5050` and contra-asset balance in `1590`.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 6 — Bad Debt Provision Policy

- **Implemented System Behavior:** Account `1039` (*Allowance for Doubtful Receivables*) and `5090` (*Bad Debt Expense*) exist at `Rs. 0.00`. Bad debt write-offs or allowance provisions are posted by authorized Accountant journal/credit-note entries.
- **Proposed Operating Policy:** Accountant defines aging thresholds and provisioning percentage for overdue patient receivables (`1030`).
- **Supported Options in RC12:**
  1. Periodic manual provision journal (`Dr 5090 / Cr 1039`) based on AR aging review.
  2. Specific write-off via credit note / authorized journal upon Management approval.
- **Configuration Requirements:** None in code; governed by Accountant's periodic AR aging review schedule.
- **Accounting Implications:** Ensures Patient Receivables (`1030` net of `1039`) are fairly stated on the Balance Sheet.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 7 — Payroll Accrual Cadence

- **Implemented System Behavior:** `payrolls` supports monthly payroll generation, accrual (`Dr 5020 / Cr 2020 & 2050`), and settlement (`Dr 2020 / Cr 1020 or 1010`).
- **Proposed Operating Policy:** Monthly payroll accrual at month-end and settlement on the approved salary disbursement date.
- **Supported Options in RC12:**
  1. Monthly payroll run and accrual.
  2. Bi-weekly or custom cycle (managed via payroll run dates).
- **Configuration Requirements:** HRManager & Accountant agree on cut-off date for attendance/leaves before payroll generation.
- **Accounting Implications:** Ensures salary expense (`5020`) and withholdings (`2050`) are recognized in the correct accounting period.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 8 — Financial Period Closing Schedule

- **Implemented System Behavior:** `financial_periods` enforces period controls (`GET/POST/PATCH /api/finance/periods`). No periods are pre-created in the clean database; closed periods reject new postings.
- **Proposed Operating Policy:** Monthly financial periods opened prior to the 1st of each month and soft/hard closed by the Accountant after month-end reconciliation.
- **Supported Options in RC12:**
  1. Monthly periods (recommended for accrual accounting & reconciliation).
  2. Quarterly or Annual periods.
- **Configuration Requirements:** Accountant creates and opens initial period(s) in Finance > Financial Periods prior to go-live.
- **Accounting Implications:** Prevents backdated or unauthorized postings into closed periods.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 9 — Inventory Valuation Method

- **Implemented System Behavior:** RC12 implements **FEFO (First-Expired, First-Out)** batch dispensing with **perpetual COGS** (`Dr 5010 / Cr 1040`) calculated from batch unit cost at the time of dispensing/issuance.
- **Proposed Operating Policy:** Confirm acceptance of FEFO batch-cost perpetual valuation as implemented.
- **Supported Options in RC12:**
  1. FEFO batch-cost perpetual valuation (ONLY method implemented in RC12).
  2. LIFO or pure Periodic Weighted Average (NOT supported in RC12 — requires separate Change Request).
- **Configuration Requirements:** Ensure accurate unit purchase cost on every GRN (`goods_received_notes` / `grn_items`).
- **Accounting Implications:** Maintains real-time synchronization between `medicine_batches` / `stock_ledger` and GL account `1040 Pharmacy Inventory Asset`.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 10 — Retained Earnings (`3020`) Opening Balance

- **Implemented System Behavior:** Account `3020` is seeded as **Retained Earnings** (Equity, Credit normal balance) at `Rs. 0.00`.
- **Proposed Operating Policy:** Accountant supplies verified accumulated surplus/deficit from prior audited financial statements (if migrating an existing dispensary) or confirms `Rs. 0.00` for a new entity.
- **Supported Options in RC12:**
  1. Post verified prior-year Retained Earnings via Opening Balances.
  2. Confirm `Rs. 0.00` for greenfield entity.
- **Configuration Requirements:** Part of Opening Balance entry (Decision 4).
- **Accounting Implications:** Anchors cumulative equity in Balance Sheet.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 11 — Supplier Credit and Settlement Policy

- **Implemented System Behavior:** GRNs credit `2010 Accounts Payable (Suppliers)`. Supplier settlements (`supplier_payments`, `supplier_payment_allocations`) debit `2010` and credit `1010` (Cash) or `1020` (Bank). Credit day limits are tracked operationally; automated credit-hold enforcement is not implemented in RC12.
- **Proposed Operating Policy:** Define authorized approval thresholds for supplier settlements and payment methods (Cash vs. Bank).
- **Supported Options in RC12:**
  1. Settlement via Bank (`1020`) or Cash (`1010`) with voucher allocation per GRN/invoice.
  2. Automated vendor credit-limit blocking (NOT implemented — requires separate Change Request if needed).
- **Configuration Requirements:** Operational SOP for Cashier/Accountant settlement approval.
- **Accounting Implications:** Keeps `2010` reconciled with independent supplier subledger balances.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Decision 12 — Patient Advance Refund Method Policy

- **Implemented System Behavior:** RC12 Migration 004 (`patient_advance_refunds`) records every advance refund with its actual `payment_method` (`Cash` or `Bank`), amount, date, and reference. Cash reconciliation (Area 10) deducts only Cash refunds; Bank reconciliation (Area 11) deducts only Bank refunds.
- **Proposed Operating Policy:** Confirm whether refunds may be issued via any authorized method (Cash or Bank) as recorded in `patient_advance_refunds`, or restricted operationally to the original collection method.
- **Supported Options in RC12:**
  1. Allow Cash or Bank refunds with mandatory method capture in `patient_advance_refunds` (implemented).
  2. Operational policy requiring refund via original receipt method (enforced by Cashier/Accountant SOP).
- **Configuration Requirements:** None in code; Cashier/Accountant training on selecting accurate refund method.
- **Accounting Implications:** Guarantees `1010 Cash on Hand` and `1020 Bank Account - Operating` reconcile accurately against subledger movements.
- **Authorized Accountant Decision:** `[ ] APPROVED AS STATED` | `[ ] OPTION SELECTED: ____` | `[ ] CHANGE REQUESTED (#____)`
- **Authorized Accountant:** _______________________________ **Approval Ref:** _______________
- **Signature:** _______________________________ **Date:** ______________

---

## Overall Register Sign-Off

| Role | Name | Signature | Date |
|:-----|:-----|:----------|:-----|
| **Client Chartered Accountant** | _______________________ | _______________________ | __________ |
| **Client Project Sponsor** | _______________________ | _______________________ | __________ |
| **Blank Slate Technology Representative** | _______________________ | _______________________ | __________ |

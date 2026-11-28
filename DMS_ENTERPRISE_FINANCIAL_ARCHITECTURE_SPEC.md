# DMS — ENTERPRISE FINANCIAL ARCHITECTURE, MIGRATIONS & POLICY SPECIFICATION (IMPLEMENTED IN RC12 — PENDING ACCOUNTANT SIGN-OFF)

**Document ID:** `DMS-FIN-ARCH-2026-012-RC12`  
**Revision Date:** November 28, 2026 (documentation corrected after the tagged RC12 source; application source unchanged)  
**Authoritative Application Release:** `dms-v1.0.0-rc.12` — commit `5cc26ffd15ec38886e3ad19ea97547918954a727`  
**Historical Releases (evidence only):** `dms-v1.0.0-rc.11` (`26cba66f2aeec35c1b16c45bdc022ad66fa64057`), `dms-v1.0.0-rc.10` (`c3a5b8e1ee33953fbf0bf7f1d599c0493bf9c9a1`), `dms-v1.0.0-rc.9` (`8db7578c5f0083dc5476505a203be818ebda40f7`)  
**Clean RC12 Initialization Artifact:** `backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql` (75 tables, 83 FKs, 31 COA accounts, 458 essential rows in 5 tables, 70 empty tables, 0 users, 0 operational records; 134,882 bytes, SHA-256 `e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1`)  
**Clean RC12 Database:** `dispensary_erp_rc12_clean_client` (protected; never used by tests). Historical `dispensary_erp_clean_client` (70 synthetic rows in 19 tables) and `dispensary_erp_rc10_clean_client` are preserved as evidence and must not be delivered.  
**Status:** **IMPLEMENTED & VERIFIED IN RC12 — PENDING FORMAL ACCOUNTANT & CLIENT ACCEPTANCE (0/5 GATES SIGNED)**

---

## 1. Purpose & Governance Gate

This document records the financial design **as implemented** in RC12. The RC9 cash/collection-basis model is retained only as the historical "before" column in §2. The implemented policies below are technical implementations; they are **not** accountant-approved until the authorized Client Accountant signs §7. No approval has been fabricated.

---

## 2. Implemented Accounting Behavior (12 Areas)

| # | Financial Area | Historical RC9 Behavior | Implemented RC12 Behavior | Posting (Dr / Cr) |
| :-: | :--- | :--- | :--- | :--- |
| **1** | Revenue recognition & AR | GL posted only at payment | **Accrual:** revenue recognized at invoice finalization; payment settles `1030` | Finalize: `Dr 1030 / Cr 40xx (+ 2030 if an active tax code applies)`; Collect: `Dr 1010\|1020 / Cr 1030` |
| **2** | Consolidated invoices | Header `invoice_type` routed the whole payment | **Line-item allocation** across `4010`–`4060` (`allocateProportional()`) | `Cr 4010/4020/4030/4040/4050/4060` per line |
| **3** | IPD / OT revenue | `'ipd'` credited `4010` | **Dedicated accounts** `4050` (IPD room & bed) and `4060` (OT & surgical) | `Dr 1030 / Cr 4050\|4060` |
| **4** | Supplier payments & AP | GRN only; no settlement API | **`POST /api/procurement/suppliers/payments`** — atomic settlement, `suppliers.balance` decrement, overpayment and duplicate (`idempotency_key`) rejected | `Dr 2010 / Cr 1010\|1020` |
| **5** | Pharmacy COGS & inventory | FEFO `stock_ledger` only | **Perpetual COGS** at batch `purchase_rate × qty` on dispense | `Dr 5010 / Cr 1040` |
| **6** | Stock write-offs & adjustments | None | **`POST /api/pharmacy/adjustments`** (`inventory_adjustments`) | Write-off: `Dr 5080 / Cr 1040` |
| **7** | Tax liability (`2030`) | `tax_amount` credited to revenue | **Configurable `tax_codes`**; ships with 0 rows/0 active; inactive codes rejected (`400`); activation requires `finance:approve` and is audited | `Cr 2030` on invoice when an active code applies |
| **8** | Patient advances | Not implemented | **`2040` liability:** collect, apply to invoice, and **refund with real refund records** (§4.2) | Collect `Dr 1010\|1020 / Cr 2040`; Apply `Dr 2040 / Cr 1030`; Refund `Dr 2040 / Cr 1010\|1020` |
| **9** | Fixed assets & depreciation | Subledger only | **Capitalization and period depreciation**; unique `(asset_id, period_id)` blocks duplicate depreciation | Acq `Dr 1510\|1520 / Cr 1020`; Depr `Dr 5050 / Cr 1590` |
| **10** | Payroll | `Dr 5020 / Cr 1020` at pay only | **Accrual on approve, settlement on pay** | Approve `Dr 5020 / Cr 2020 (+2050)`; Pay `Dr 2020 / Cr 1020` |
| **11** | Cash/bank & transfers | Shift tracking only | **Internal transfers with safeguards** (§4.3) and bank statement reconciliation | `Dr <to> / Cr <from>` (e.g. `1010`↔`1020`) |
| **12** | Statements, periods, reconciliation | Cash summary + COA list | **TB, P&L, Balance Sheet, Cash Flow, AR/AP aging; period lock; 11-area reconciliation with explicit statuses** (§4.4) | Enforces `Assets = Liabilities + Equity` |

---

## 3. Chart of Accounts (31 accounts; verified against `dispensary_erp_rc12_clean_client`)

22 base accounts (`1010`–`5070`) plus 9 extensions, all `Rs. 0.00` on a clean database:

| Code | Account Name | Type | Purpose |
| :--- | :--- | :--- | :--- |
| `1039` | Allowance for Doubtful Receivables | Asset (contra) | Bad-debt provisioning |
| `1590` | Accumulated Depreciation | Asset (contra) | Keeps gross `1510`/`1520` cost separate |
| `2040` | Patient Advances & Deposits | Liability | Unapplied OPD/IPD patient deposits |
| `2050` | Payroll Deductions & Withholdings Payable | Liability | Payroll deductions |
| `3020` | **Retained Earnings** | Equity | Year-end closing without double-counting P&L |
| `4050` | IPD Room & Bed Revenue | Revenue | Inpatient accommodation |
| `4060` | Operation Theater & Surgical Revenue | Revenue | OT revenue |
| `5080` | Inventory Write-Off & Adjustment Expense | Expense | Expired/damaged/shrinkage |
| `5090` | Bad Debt Expense | Expense | Authorized uncollectible write-offs |

Account `3010` (*Owner Equity / Retained Capital*) is the base-set equity account used for opening-balance offsets in the verification suites. **`3020` is Retained Earnings — it is not "Opening Balance Equity".** Which equity account receives genuine opening-balance offsets is an accountant decision (§7).

---

## 4. Implemented Database Migrations (additive; zero destructive DDL)

Before any migration on a database holding genuine data, an AES-256-GCM pre-migration backup (`scripts/backup_encrypted.js`) and an isolated restoration test are mandatory.

### 4.1 Migration `003_enterprise_financial_architecture.sql` (+ `_rollback.sql`)
Adds 14 tables (59 → 73): `financial_periods`, `opening_balances`, `tax_codes`, `supplier_payments`, `supplier_payment_allocations`, `patient_advances`, `patient_advance_applications`, `inventory_adjustments`, `credit_notes`, `credit_note_items`, `asset_depreciation_runs`, `fund_transfers`, `bank_reconciliations`, `bank_reconciliation_items`; additive `journal_entries` controls (`idempotency_key` unique `uq_journal_idempotency`, period, status, reversal link); additive `assets` depreciation columns; 9 COA extensions (§3). `inventory_adjustments` stores `quantity_change`, `unit_cost`, `total_value`.

### 4.2 Migration `004_patient_advance_refunds_and_reconciliation.sql` (+ `_rollback.sql`) — RC12
Adds 2 tables (73 → 75; FKs 79 → 83), idempotent (`CREATE TABLE IF NOT EXISTS`; re-apply and rollback/re-apply verified on an isolated database):
- **`patient_advance_refunds`** — actual refund records: `refund_number` (unique), `advance_id` (FK), `refund_amount`, `payment_method` (`cash`/`bank_transfer`/`card`/`cheque`), `refund_date`, `reference_number`, `idempotency_key` (unique), `journal_entry_id` (FK), `refunded_by` (FK), `notes`. `POST /api/billing/advances` (`action:'refund'`) locks the advance row (`FOR UPDATE`), rejects refunds above the remaining balance, posts `Dr 2040 / Cr 1010|1020` by method, and supports partial, multiple, full and cross-method refunds. Retries with the same `idempotency_key` return the original record (`idempotent:true`) without double posting.
- **`reconciliation_approvals`** — explicit, audited "approved not applicable" decisions (`account_code` unique, `reason`, `approved_by` FK, `approved_at`, `revoked_at`, `is_active`).

### 4.3 Fund Transfer Safeguards (`POST /api/finance/transfers`)
Positive finite amount; distinct, existing, active source and destination accounts; deterministic `ORDER BY account_code ASC ... FOR UPDATE` locking of both accounts (prevents deadlock between opposing transfers); source available balance checked under the lock — insufficient funds returns `400` with zero journal/transfer rows; `idempotency_key` replay returns the original transfer; period lock enforced by the posting engine.

### 4.4 Reconciliation Status Semantics (`GET /api/finance/reconciliation`)
| Status | Meaning |
| :--- | :--- |
| `RECONCILED` | Independent subledger and GL balances match |
| `VARIANCE` | Subledger and GL differ |
| `NOT_CONFIGURED` | No independent subledger exists (area 4, `1050` General Consumables, until approved N/A) |
| `NOT_RECONCILED` | Required external evidence missing (area 11, `1020` until a bank statement is recorded) |
| `APPROVED_NOT_APPLICABLE` | Accountant explicitly approved the area as not applicable (`PUT`, requires `finance:approve` and a reason of at least 5 characters; audited as `RECONCILIATION_NA_APPROVED` / `RECONCILIATION_NA_REVOKED`) |

`allReconciled` is true only when every area is `RECONCILED` or `APPROVED_NOT_APPLICABLE`; the response also returns `statusCounts` (`reconciled`, `variance`, `notConfigured`, `notReconciled`, `approvedNotApplicable`). Only area 4 (`1050`) consults `reconciliation_approvals`; approvals for any other code are stored but do not change another area's computed status. Area 10 (cash) subtracts actual cash advance refunds and excludes transfers whose journal was reversed. No independent consumables subledger was invented.

---

## 5. Duplicate-Posting Controls (apply in every environment, including a fresh database)

A fresh or empty database does **not** remove duplicate-posting risk: the risk comes from operator and API behavior, not from stored data. The application mitigates it with:
- `journal_entries.idempotency_key` (unique), plus unique business keys: `supplier_payments.idempotency_key`, `patient_advance_refunds.idempotency_key`, `patient_advance_refunds.refund_number`, `credit_notes.credit_note_number`, `fund_transfers.transfer_number`, and `asset_depreciation_runs (asset_id, period_id)`.
- Row locks (`FOR UPDATE`) and overpayment/over-application/over-refund checks inside `withTransaction`.
- Period lock (closed-period postings return `400`), `DELETE` on journals returns `403`, corrections only by reversal.

Residual risk (procedural): `/finance` manual journals are still permitted for authorized users. Operators must **never** post a manual journal for a transaction an automated workflow already posts (invoices, payments, refunds, credit notes, GRNs, supplier payments, dispensing, adjustments, advances, expenses, assets, payroll). Client accountant training must cover this.

---

## 6. Verification Evidence (isolated `dms_iso_*` databases only)

Final-source evidence is listed in `DMS_RC12_DELIVERY_READINESS_REPORT.md` §3 (Enterprise Financial 6/6, RC10 audit 17/17, UI workflows 14/14, concurrency/validation 7/7, final guards 11/11, and the others reported there with exact counts).

---

## 7. Required Accountant & Stakeholder Authorizations (all UNSIGNED)

1. **Accounting policy confirmation (12 areas in §2):** `[ ] APPROVED` | `[ ] MODIFIED` | `[X] PENDING ACCOUNTANT APPROVAL`
2. **Chart of Accounts approval (§3, incl. equity account used for opening balances):** `[ ] APPROVED` | `[ ] MODIFIED` | `[X] PENDING ACCOUNTANT APPROVAL`
3. **Tax treatment and rates (`tax_codes` ship inactive):** `[ ] APPROVED` | `[ ] MODIFIED` | `[X] PENDING ACCOUNTANT APPROVAL`
4. **General consumables (`1050`) reconciliation applicability:** `[ ] REQUIRED (build subledger)` | `[ ] APPROVED NOT APPLICABLE` | `[X] PENDING ACCOUNTANT DECISION`
5. **Opening balances and period-closing procedure:** `[ ] APPROVED` | `[X] PENDING ACCOUNTANT APPROVAL`

**Authorized Client Accountant:** _______________________________ Date: ______________  
**Client Project Sponsor:** ___________________________________ Date: ______________

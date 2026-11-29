# DMS Financial Accounting Guide

**Document ID:** DMS-FIN-ACC-2026-012-RC12
**Product:** Dispensary Management System (DMS)
**Release:** RC12
**Developed by:** Blank Slate Technology Pvt. Ltd.
**Document Status:** FINAL — Pending Accountant Sign-Off
**Prepared by:** Blank Slate Technology Pvt. Ltd. — Delivery Team
**Date:** 2026-12-01
**Classification:** Confidential — Client Financial Reference

---

## Table of Contents

1. [Document Header & Purpose](#1-document-header--purpose)
2. [Chart of Accounts (COA)](#2-chart-of-accounts-coa)
3. [Automated Journal Posting Matrix](#3-automated-journal-posting-matrix)
4. [Duplicate-Posting Prohibition Policy](#4-duplicate-posting-prohibition-policy)
5. [Journal Immutability Policy](#5-journal-immutability-policy)
6. [Financial Period Controls](#6-financial-period-controls)
7. [Reconciliation Overview](#7-reconciliation-overview)
8. [Pending Accountant Sign-Off](#8-pending-accountant-sign-off)

---

## 1. Document Header & Purpose

### 1.1 Purpose

This document is the authoritative financial accounting reference for the Dispensary Management System (DMS) RC12 as delivered by **Blank Slate Technology Pvt. Ltd.**. It describes the system's Chart of Accounts, automated journal posting logic, accounting policies, financial period controls, and reconciliation configuration as implemented and frozen in RC12.

This guide is intended for:
- **Client Accountants & Finance Managers** — to review, verify, and formally approve the accounting configuration before go-live.
- **System Administrators** — to understand the financial data model and configuration requirements.
- **Auditors** — to understand automated posting rules and immutability controls.

### 1.2 Scope

This guide covers all financial accounting functions embedded in DMS RC12, including:
- General Ledger (GL) and Chart of Accounts
- Automated double-entry journal posting triggered by business events
- Payable and receivable sub-ledger integration
- Inventory COGS posting
- Payroll accrual and settlement
- Asset and depreciation tracking
- Financial period management
- Reconciliation monitoring

### 1.3 Important Notice

> **All financial values in a fresh RC12 installation are Rs. 0.00. No tax codes, depreciation rates, opening balances, or provision percentages are configured by default. These require accountant decisions and must be formally recorded in the DMS Accountant Decision Register (DMS-ACCT-DEC-2026-012-RC12) before go-live.**

### 1.4 Document Version History

| Version | Date | Author | Description |
|---------|------|--------|-------------|
| 1.0 | 2026-12-01 | Blank Slate Technology Pvt. Ltd. | Initial RC12 delivery draft |

---

## 2. Chart of Accounts (COA)

### 2.1 Overview

The DMS RC12 Chart of Accounts contains **31 accounts** organized across five account types: Asset, Liability, Equity, Revenue, and Expense. All accounts are pre-loaded in the system at installation with a zero opening balance. The accountant must review, approve, and post opening balances before the system goes live.

The COA is accessible via the Finance module under **Finance → Chart of Accounts** (requires `Accountant` or `Finance Manager` role).

### 2.2 Account Numbering Convention

| Range | Type |
|-------|------|
| 1000–1999 | Asset Accounts |
| 2000–2999 | Liability Accounts |
| 3000–3999 | Equity Accounts |
| 4000–4999 | Revenue Accounts |
| 5000–5999 | Expense Accounts |

### 2.3 Chart of Accounts — Full 31-Account Listing

| Code | Name | Type | Normal Balance |
|------|------|------|----------------|
| 1010 | Cash on Hand | Asset | Debit |
| 1020 | Bank Account - Operating | Asset | Debit |
| 1030 | Accounts Receivable (Patients) | Asset | Debit |
| 1039 | Allowance for Doubtful Receivables | Asset | Credit (contra) |
| 1040 | Pharmacy Inventory Asset | Asset | Debit |
| 1050 | General Consumables Asset | Asset | Debit |
| 1510 | Medical Equipment | Asset | Debit |
| 1520 | Furniture & Fixtures | Asset | Debit |
| 1590 | Accumulated Depreciation | Asset | Credit (contra) |
| 2010 | Accounts Payable (Suppliers) | Liability | Credit |
| 2020 | Accrued Payroll & Salaries | Liability | Credit |
| 2030 | Taxes Payable | Liability | Credit |
| 2040 | Patient Advances & Deposits | Liability | Credit |
| 2050 | Payroll Deductions & Withholdings Payable | Liability | Credit |
| 3010 | Owner Equity / Retained Capital | Equity | Credit |
| 3020 | Retained Earnings | Equity | Credit |
| 4010 | Consultation Fee Revenue | Revenue | Credit |
| 4020 | Pharmacy Medicine Sales Revenue | Revenue | Credit |
| 4030 | Laboratory Test Revenue | Revenue | Credit |
| 4040 | Clinical Procedures Revenue | Revenue | Credit |
| 4050 | IPD Room & Bed Revenue | Revenue | Credit |
| 4060 | Operation Theater & Surgical Revenue | Revenue | Credit |
| 5010 | Cost of Goods Sold (Medicines) | Expense | Debit |
| 5020 | Salaries & Staff Benefits | Expense | Debit |
| 5030 | Clinic Rent & Lease | Expense | Debit |
| 5040 | Utilities & Electricity | Expense | Debit |
| 5050 | Depreciation Expense | Expense | Debit |
| 5060 | Repairs & Maintenance | Expense | Debit |
| 5070 | General Administration & Supplies | Expense | Debit |
| 5080 | Inventory Write-Off & Adjustment Expense | Expense | Debit |
| 5090 | Bad Debt Expense | Expense | Debit |

### 2.4 Contra Accounts

The following are contra accounts that carry balances opposite to the normal balance of their account type:

- **1039 Allowance for Doubtful Receivables** — contra-asset; offsets account 1030. Net realizable receivable = 1030 balance minus 1039 balance.
- **1590 Accumulated Depreciation** — contra-asset; offsets accounts 1510 and 1520. Net book value = gross cost minus 1590 balance.

### 2.5 COA Formal Approval Requirement

The Chart of Accounts as listed above is **pending formal accountant approval**. See Decision 1 in the DMS Accountant Decision Register (DMS-ACCT-DEC-2026-012-RC12).

---

## 3. Automated Journal Posting Matrix

### 3.1 Overview

DMS RC12 generates double-entry journal postings automatically for all recognized business events. Each event-triggered posting is atomic, idempotent, and immutable. Manual duplication of these postings is strictly prohibited (see Section 4).

The table below documents every business event, its trigger source within the application, and the corresponding debit and credit accounts.

### 3.2 Posting Matrix

#### 3.2.1 — OPD Invoice Generated

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Record receivable | Accounts Receivable (Patients) | 1030 | **Debit** |
| Consultation fee earned | Consultation Fee Revenue | 4010 | **Credit** |
| Pharmacy item on invoice | Pharmacy Medicine Sales Revenue | 4020 | **Credit** |
| Lab test on invoice | Laboratory Test Revenue | 4030 | **Credit** |
| Clinical procedure on invoice | Clinical Procedures Revenue | 4040 | **Credit** |

> **Note:** Revenue accounts credited depend on which line items are present on the invoice. Each revenue line is credited independently per line item type. The sum of all credits equals the debit to 1030.

---

#### 3.2.2 — IPD Discharge Billing

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Record receivable | Accounts Receivable (Patients) | 1030 | **Debit** |
| Consultation fee earned | Consultation Fee Revenue | 4010 | **Credit** |
| Lab test revenue | Laboratory Test Revenue | 4030 | **Credit** |
| IPD room & bed revenue | IPD Room & Bed Revenue | 4050 | **Credit** |
| Surgical/OT revenue | Operation Theater & Surgical Revenue | 4060 | **Credit** |
| COGS — medicines dispensed | Cost of Goods Sold (Medicines) | 5010 | **Debit** |
| Reduce inventory | Pharmacy Inventory Asset | 1040 | **Credit** |

> **Note:** The COGS entry (Dr 5010 / Cr 1040) is posted simultaneously with the IPD billing event for all medicines dispensed during the IPD stay.

---

#### 3.2.3 — Payment Received (Cash)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Cash received | Cash on Hand | 1010 | **Debit** |
| Clear receivable | Accounts Receivable (Patients) | 1030 | **Credit** |

---

#### 3.2.4 — Payment Received (Bank)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Bank receipt | Bank Account - Operating | 1020 | **Debit** |
| Clear receivable | Accounts Receivable (Patients) | 1030 | **Credit** |

---

#### 3.2.5 — Pharmacy Medicine Dispensed (COGS)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Recognize cost | Cost of Goods Sold (Medicines) | 5010 | **Debit** |
| Reduce inventory | Pharmacy Inventory Asset | 1040 | **Credit** |

> **Note:** This COGS entry is generated on each outpatient pharmacy dispense. FEFO (First Expiry, First Out) batch selection determines the weighted average cost used for the credit to 1040.

---

#### 3.2.6 — Supplier Invoice (GRN — Goods Receipt Note)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Increase inventory | Pharmacy Inventory Asset | 1040 | **Debit** |
| Record payable | Accounts Payable (Suppliers) | 2010 | **Credit** |

---

#### 3.2.7 — Supplier Payment (Cash)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Clear payable | Accounts Payable (Suppliers) | 2010 | **Debit** |
| Reduce cash | Cash on Hand | 1010 | **Credit** |

---

#### 3.2.8 — Supplier Payment (Bank)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Clear payable | Accounts Payable (Suppliers) | 2010 | **Debit** |
| Reduce bank | Bank Account - Operating | 1020 | **Credit** |

---

#### 3.2.9 — Patient Advance Collected (Cash)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Cash received | Cash on Hand | 1010 | **Debit** |
| Record advance liability | Patient Advances & Deposits | 2040 | **Credit** |

---

#### 3.2.10 — Patient Advance Applied to Invoice

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Reduce advance liability | Patient Advances & Deposits | 2040 | **Debit** |
| Clear receivable | Accounts Receivable (Patients) | 1030 | **Credit** |

---

#### 3.2.11 — Patient Advance Refund (Cash)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Reduce advance liability | Patient Advances & Deposits | 2040 | **Debit** |
| Reduce cash | Cash on Hand | 1010 | **Credit** |

---

#### 3.2.12 — Patient Advance Refund (Bank)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Reduce advance liability | Patient Advances & Deposits | 2040 | **Debit** |
| Reduce bank | Bank Account - Operating | 1020 | **Credit** |

---

#### 3.2.13 — Cash to Bank Transfer

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Increase bank | Bank Account - Operating | 1020 | **Debit** |
| Reduce cash | Cash on Hand | 1010 | **Credit** |

---

#### 3.2.14 — Bank to Cash Transfer (Withdrawal)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Increase cash | Cash on Hand | 1010 | **Debit** |
| Reduce bank | Bank Account - Operating | 1020 | **Credit** |

---

#### 3.2.15 — Expense Recorded

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Recognize expense | Clinic Rent & Lease / Utilities & Electricity / Repairs & Maintenance / General Administration & Supplies | 5030 / 5040 / 5060 / 5070 | **Debit** |
| Payment from cash | Cash on Hand | 1010 | **Credit** |
| — OR — Payment from bank | Bank Account - Operating | 1020 | **Credit** |

> **Note:** The specific expense account debited depends on the expense category selected at time of entry.

---

#### 3.2.16 — Payroll Accrual

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Recognize salary expense | Salaries & Staff Benefits | 5020 | **Debit** |
| Record accrued liability | Accrued Payroll & Salaries | 2020 | **Credit** |

---

#### 3.2.17 — Payroll Settlement

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Clear accrued payroll | Accrued Payroll & Salaries | 2020 | **Debit** |
| Bank disbursement | Bank Account - Operating | 1020 | **Credit** |

---

#### 3.2.18 — Asset Purchase

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Record asset | Medical Equipment / Furniture & Fixtures | 1510 / 1520 | **Debit** |
| Payment from bank | Bank Account - Operating | 1020 | **Credit** |
| — OR — On credit (payable) | Accounts Payable (Suppliers) | 2010 | **Credit** |

---

#### 3.2.19 — Depreciation (Period-End Posting)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Recognize depreciation | Depreciation Expense | 5050 | **Debit** |
| Accumulate depreciation | Accumulated Depreciation | 1590 | **Credit** |

---

#### 3.2.20 — Inventory Adjustment / Write-Off

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Recognize write-off expense | Inventory Write-Off & Adjustment Expense | 5080 | **Debit** |
| Reduce inventory | Pharmacy Inventory Asset | 1040 | **Credit** |

---

#### 3.2.21 — Bad Debt Provision

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Recognize bad debt expense | Bad Debt Expense | 5090 | **Debit** |
| Increase allowance | Allowance for Doubtful Receivables | 1039 | **Credit** |

---

#### 3.2.22 — Tax Liability (When Active Tax Applied)

| Step | Account | Code | Dr / Cr |
|------|---------|------|---------|
| Reduce revenue (tax portion) | Revenue Account (applicable 4xxx) | 4010–4060 | **Debit** |
| Record tax payable | Taxes Payable | 2030 | **Credit** |

> **Note:** This entry is posted only when a tax code is active and applied to the invoice. No tax codes are configured by default in RC12. See Decision 3 in the Accountant Decision Register.

---

## 4. Duplicate-Posting Prohibition Policy

### 4.1 Policy Statement

**Manual journal entries that duplicate automatically generated accounting entries are strictly prohibited.**

DMS RC12 uses idempotency keys and unique business-key constraints on all automatically generated journal entries. Each business event (invoice, payment, GRN, payroll accrual, etc.) produces exactly one journal entry. The system will reject any attempt to post a second journal for the same business-key reference.

### 4.2 Enforcement Mechanism

- **Idempotency Keys:** Every automated journal entry is assigned a system-generated idempotency key derived from the business event reference (e.g., `INV-00001`, `GRN-00042`, `PAY-00017`). Duplicate submission of the same key returns `HTTP 409 Conflict`.
- **Unique Business-Key Constraints:** Database-level unique constraints on the `source_reference` column of the `journal_entries` table prevent duplicate rows for the same business event.
- **Manual Journal Restrictions:** Manual journal entries via `PATCH /api/finance/journals` must not reference a `source_reference` already associated with an automated posting. The API validates this and returns `HTTP 422 Unprocessable Entity` if a conflict is detected.

### 4.3 Permitted Manual Journals

Manual journals are permitted exclusively for:
- Opening balance entries (prior to go-live)
- Depreciation period-end postings (when not automated)
- Payroll accrual entries
- Bad debt provision entries
- Period adjustments and corrections via formal reversal

### 4.4 Audit Trail

All journal entries — automated and manual — are captured in the system audit log with user identity, timestamp, IP address, and source event reference. The Finance Manager and Accountant roles can view the full journal audit trail under **Finance → Audit Log**.

---

## 5. Journal Immutability Policy

### 5.1 Policy Statement

**All posted journal entries in DMS RC12 are immutable. They cannot be deleted or modified after posting.**

### 5.2 Delete Prohibition

- `DELETE /api/finance/journals/:id` returns **HTTP 403 Forbidden**.
- No role, including System Administrator, is authorized to delete a posted journal entry.
- Database-level triggers enforce this restriction independently of the application layer.

### 5.3 Reversal Procedure

To correct an erroneously posted journal entry, an authorized Accountant must post a **reversal entry** using:

```
PATCH /api/finance/journals
```

The reversal request must include:
- `reversal_of`: the ID of the original journal entry
- `reversal_reason`: a mandatory free-text explanation
- `reversal_date`: the date of the reversal (must fall within an open financial period)

The system then posts a mirror-image journal (all debits become credits and vice versa) with a system-generated reference of format `REV-{original_id}`. The original journal entry is flagged as `reversed: true` and the reversal entry is flagged as `is_reversal: true`. Both entries remain permanently visible in the GL.

### 5.4 Authorization for Reversals

Journal reversals require the `finance:approve` permission. This permission is assigned to the `Accountant` and `Finance Manager` roles by default. System Administrator does **not** hold `finance:approve` by default.

---

## 6. Financial Period Controls

### 6.1 Overview

DMS RC12 implements financial period controls to ensure that transactions are posted to the correct accounting period and that closed periods cannot be re-opened without authorization.

### 6.2 Period States

| State | Description |
|-------|-------------|
| `OPEN` | Transactions can be posted to this period |
| `CLOSED` | No new transactions; period is locked for reporting |
| `PENDING` | Period defined but not yet opened |

### 6.3 Default State at Installation

No financial periods are created or opened by default. **The accountant must create and open at least one financial period before any business transaction can be posted.**

Attempting to post a transaction (invoice, payment, GRN, journal) without an open financial period will result in `HTTP 422 Unprocessable Entity` with error code `NO_OPEN_PERIOD`.

### 6.4 Period Management API

| Endpoint | Method | Action |
|----------|--------|--------|
| `/api/finance/periods` | `GET` | List all periods |
| `/api/finance/periods` | `POST` | Create a new period |
| `/api/finance/periods/:id` | `PATCH` | Open or close a period |

Period creation and management requires the `Accountant` or `Finance Manager` role with the `finance:manage_periods` permission.

### 6.5 Period Closing Procedure

Before closing a financial period, the accountant should ensure:

1. All invoices for the period are finalized.
2. All GRNs and supplier payments for the period are posted.
3. All payroll accruals for the period are recorded.
4. Depreciation expense for the period has been posted (if applicable).
5. Inventory reconciliation for the period has been reviewed.
6. All bank and cash reconciliations for the period are complete.
7. The Trial Balance for the period balances (total debits = total credits).

Once verified, the accountant closes the period via `PATCH /api/finance/periods/:id` with `{ "status": "CLOSED" }`. Closed periods cannot be re-opened without escalation to the System Administrator and a formal change request.

### 6.6 Period Closing Schedule

The period closing schedule (monthly, quarterly, annual) is a pending accountant decision. See Decision 8 in the DMS Accountant Decision Register (DMS-ACCT-DEC-2026-012-RC12).

---

## 7. Reconciliation Overview

### 7.1 Overview

DMS RC12 includes a reconciliation monitoring module that compares sub-ledger balances against General Ledger control account balances across 11 reconciliation areas. The reconciliation status dashboard is accessible under **Finance → Reconciliation**.

### 7.2 Reconciliation Status at Fresh Installation

In a fresh RC12 installation with zero transactions, all reconciliation areas show `NOT_RECONCILED` because no transactions have been posted and no opening balances have been entered. This is the expected initial state.

**Exception:** Area 4 (General Consumables) shows `NOT_CONFIGURED` because the GL account 1050 exists but no independent consumables sub-ledger has been configured. This requires an accountant decision. See Decision 2 in the Accountant Decision Register.

### 7.3 Reconciliation Areas

| # | Area | GL Control Account | Sub-Ledger | Status (Fresh Install) |
|---|------|--------------------|------------|------------------------|
| 1 | Cash on Hand | 1010 | Cash register log | NOT_RECONCILED |
| 2 | Bank Account | 1020 | Bank statement | NOT_RECONCILED |
| 3 | Accounts Receivable (Patients) | 1030 | Patient ledger | NOT_RECONCILED |
| 4 | General Consumables | 1050 | (No sub-ledger configured) | NOT_CONFIGURED |
| 5 | Pharmacy Inventory | 1040 | Pharmacy stock ledger | NOT_RECONCILED |
| 6 | Accounts Payable (Suppliers) | 2010 | Supplier ledger | NOT_RECONCILED |
| 7 | Patient Advances | 2040 | Advance/deposit register | NOT_RECONCILED |
| 8 | Accrued Payroll | 2020 | Payroll register | NOT_RECONCILED |
| 9 | Taxes Payable | 2030 | Tax computation sheet | NOT_RECONCILED |
| 10 | Fixed Assets (Net) | 1510 + 1520 – 1590 | Asset register | NOT_RECONCILED |
| 11 | Retained Earnings | 3020 | Prior-year financials | NOT_RECONCILED |

### 7.4 Reconciliation Procedure

Reconciliation is performed by the Accountant at period-end. For each area:

1. Export the GL balance for the control account (Finance → GL Report).
2. Export the sub-ledger summary (from the relevant module report).
3. Compare totals. Any variance must be investigated and resolved before the period is closed.
4. Mark the area as reconciled in the reconciliation dashboard.

### 7.5 Area 4 — General Consumables (NOT_CONFIGURED)

Account 1050 General Consumables Asset exists in the COA and can receive manual journal postings. However, no automated sub-ledger tracking exists for general consumables in RC12. The accountant must decide:

- **Option A:** Maintain a manual consumables inventory register and reconcile against 1050 at period-end.
- **Option B:** Determine that general consumables are expensed directly to 5070 (General Administration & Supplies) at time of purchase and that account 1050 should be marked `APPROVED_NOT_APPLICABLE` in the reconciliation configuration.

This decision must be formally recorded as Decision 2 in the Accountant Decision Register.

---

## 8. Pending Accountant Sign-Off

This Financial Accounting Guide (DMS-FIN-ACC-2026-012-RC12) has been prepared by Blank Slate Technology Pvt. Ltd. and is pending formal review and approval by the client's authorized accountant.

By signing below, the accountant confirms:

1. The 31-account Chart of Accounts as listed in Section 2.3 is reviewed and approved for use.
2. The automated journal posting matrix in Section 3 accurately reflects the intended accounting treatment.
3. The duplicate-posting prohibition policy in Section 4 is understood and accepted.
4. The journal immutability policy in Section 5 is understood and accepted.
5. The financial period control requirements in Section 6 are understood, and the accountant will create and open periods before go-live.
6. The reconciliation areas in Section 7 are understood, and the NOT_CONFIGURED status of Area 4 will be resolved via the Accountant Decision Register.
7. All pending accountant decisions in DMS-ACCT-DEC-2026-012-RC12 will be completed before the system goes live.

---

**Authorized Accountant / Finance Manager:**

Name: _________________________________________________

Designation: _________________________________________________

License / Registration No.: _________________________________

Signature: _______________________________________________ Date: ________________

---

**Blank Slate Technology Pvt. Ltd. — Delivery Representative:**

Name: _________________________________________________

Designation: _________________________________________________

Signature: _______________________________________________ Date: ________________

---

**Client Organization:**

Organization Name: _________________________________________________

Branch / Location: _________________________________________________

---

*This document is part of the DMS RC12 handover package. All financial configuration decisions must be completed and signed before the system is put into production use.*

*© 2026 Blank Slate Technology Pvt. Ltd. All rights reserved. Confidential — Client Use Only.*

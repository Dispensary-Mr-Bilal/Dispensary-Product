# Dispensary Management System — Performance Test Report

**Document ID:** DMS-PERF-2026-012-RC12
**Version:** RC12
**Prepared By:** Blank Slate Technology Pvt. Ltd.
**Date:** 2026-11-29
**Status:** TEST PLAN PREPARED — EXECUTION PENDING EXTERNAL RESOURCE

---

## Table of Contents

1. [Status and Scope](#1-status-and-scope)
2. [Test Environment Requirements](#2-test-environment-requirements)
3. [Test Scenarios](#3-test-scenarios)
4. [Acceptance Thresholds](#4-acceptance-thresholds)
5. [Test Results](#5-test-results)
6. [Capacity Recommendation](#6-capacity-recommendation)
7. [Execution Procedure](#7-execution-procedure)

---

## 1. Status and Scope

> **Load testing is PREPARED — PENDING EXTERNAL RESOURCE (authorized isolated staging environment with production-equivalent hardware and synthetic test data).**

No production performance tests have been executed as of RC12 release. This document constitutes a **complete test plan** prepared and ready for execution once the following prerequisites are satisfied:

- An isolated staging server matching production hardware specifications is provisioned
- Synthetic test data (minimum thresholds defined in Section 2) is loaded
- The staging environment is confirmed to have no connectivity to production data or networks

**What this document covers:**
- Complete test scenario definitions for all 13 critical API workflows
- Acceptance thresholds (provisional, pending client workload specification)
- Result tables (all currently PENDING — Not Yet Executed)
- Execution procedure for the testing team

**What has been completed:**
- Application unit tests, lifecycle tests, concurrency tests, and browser tests (see handover checklist for full pass counts)
- Concurrency tests (12/12 PASS) confirm correct database locking behaviour under simultaneous write operations
- These functional tests do not constitute load/performance testing at production scale

---

## 2. Test Environment Requirements

### 2.1 Hardware

| Requirement | Specification | Notes |
|---|---|---|
| CPU | 4 vCPU | Must match provisional production specification |
| RAM | 8 GB | Must match provisional production specification |
| Storage | SSD, minimum 50 GB | Performance-equivalent to production |
| OS | Ubuntu 22.04 LTS | Same as production |
| Node.js | Version matching production | Confirm from `.nvmrc` or `package.json` engines field |
| MySQL | 8.4 LTS | Same version as production |
| PM2 | Same version as production | Cluster mode, same `ecosystem.config.js` |
| Nginx | Same version as production | Same `nginx-dms.conf` configuration |

> **Critical:** The staging server must be **isolated** — no access to production databases, production patient data, or production network segments.

### 2.2 Test Data Requirements

Synthetic data must be loaded prior to test execution. Using production patient data for performance testing is **strictly prohibited**.

| Data Type | Minimum Volume | Purpose |
|---|---|---|
| Patients | 1,000 records | Realistic patient search and registration load |
| Appointments | 5,000 records | Appointment query and filter load |
| Invoices | 10,000 records | Billing query and financial report load |
| Roles | 15 (canonical set) | Authentication and authorization load |
| Accounts (COA) | 31 (canonical set) | Financial operation load |
| Inventory items | 500+ | Pharmacy dispensing load |
| Laboratory orders | 2,000+ | Laboratory result entry load |

### 2.3 Load Test Tooling

| Tool | Recommendation | Notes |
|---|---|---|
| **k6** | Recommended (primary) | JavaScript-based, excellent HTTP/REST support, CI-friendly |
| Artillery | Alternative | YAML-based, good for staged load profiles |
| Apache JMeter | Alternative | GUI-based, suitable if k6/Artillery are unavailable |

Install k6:
```bash
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg \
  --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" \
  | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update && sudo apt-get install k6
```

### 2.4 Network Configuration

- Load generator machine must be on the same LAN as the staging server, or use a VPS in the same data centre
- Do **not** run load tests over the public internet (adds latency variance that obscures server-side performance)
- Disable rate limiting in Nginx for the staging environment during testing (or allowlist the load generator IP)

---

## 3. Test Scenarios

Each scenario is defined with endpoint, method, test type, and acceptance threshold. Results are recorded in Section 5.

### Scenario 1 — Concurrent User Authentication

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/auth/login` |
| **Test Type** | Concurrency / Stress |
| **Concurrent Users** | 10 / 25 / 50 (three progressive runs) |
| **Duration** | 60 seconds per run |
| **Payload** | Valid credentials for a seeded test user account |
| **Success Criteria** | HTTP 200, JWT token returned |
| **Purpose** | Validate session management and bcrypt hashing performance under concurrent login load |

---

### Scenario 2 — Patient Registration Throughput

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/patients` |
| **Test Type** | Throughput (sustained write) |
| **Concurrent Users** | 10 |
| **Duration** | 60 seconds sustained |
| **Payload** | Valid synthetic patient registration payload |
| **Success Criteria** | HTTP 201, patient ID returned, no duplicate key errors |
| **Purpose** | Measure patient registration write throughput and database insert performance |

---

### Scenario 3 — Appointment Search with Filters

| Property | Detail |
|---|---|
| **Endpoint** | `GET /api/appointments?date=YYYY-MM-DD&doctor_id=X&status=Y` |
| **Test Type** | Load (read-heavy) |
| **Concurrent Users** | 25 |
| **Duration** | 120 seconds |
| **Query Parameters** | Various filter combinations (date, doctor, status, branch) |
| **Success Criteria** | HTTP 200, paginated result set returned |
| **Purpose** | Validate query performance on the appointments table with indexes under concurrent read load |

---

### Scenario 4 — OPD Consultation Workflow

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/consultations` |
| **Test Type** | Load (write + nested operations) |
| **Concurrent Users** | 10 |
| **Duration** | 60 seconds |
| **Payload** | Full consultation payload with chief complaint, diagnosis codes, and prescription items |
| **Success Criteria** | HTTP 201, consultation ID and prescription ID returned |
| **Purpose** | Validate the OPD consultation write path including prescriptions sub-transaction |

---

### Scenario 5 — Laboratory Result Entry

| Property | Detail |
|---|---|
| **Endpoint** | `PATCH /api/laboratory/orders/{id}/results` |
| **Test Type** | Load (partial update) |
| **Concurrent Users** | 10 |
| **Duration** | 60 seconds |
| **Payload** | Lab result values for a pre-seeded order |
| **Success Criteria** | HTTP 200, order status updated to `completed` |
| **Purpose** | Validate PATCH performance and concurrent update safety on laboratory orders |

---

### Scenario 6 — Pharmacy Dispensing

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/pharmacy/dispenses` |
| **Test Type** | Load (write + inventory deduction) |
| **Concurrent Users** | 10 |
| **Duration** | 60 seconds |
| **Payload** | Dispense payload referencing a pre-seeded prescription and inventory items |
| **Success Criteria** | HTTP 201, inventory levels decremented correctly, no oversell |
| **Purpose** | Validate atomicity of dispense + inventory deduction under concurrent load |

---

### Scenario 7 — Invoice Generation

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/billing/invoices` |
| **Test Type** | Load (write + financial record creation) |
| **Concurrent Users** | 10 |
| **Duration** | 60 seconds |
| **Payload** | Invoice payload with line items referencing services/drugs |
| **Success Criteria** | HTTP 201, invoice ID returned, accounts receivable entry created |
| **Purpose** | Validate invoice creation performance and double-entry accounting journal integrity |

---

### Scenario 8 — Payment Processing

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/billing/payments` |
| **Test Type** | Load + Concurrency (financial write with locking) |
| **Concurrent Users** | 10 |
| **Duration** | 60 seconds |
| **Payload** | Payment payload referencing a pre-created invoice |
| **Success Criteria** | HTTP 201, invoice status updated to `paid`, correct journal entries created, no double-payment |
| **Purpose** | Validate payment processing atomicity and account balance locking under concurrency |

---

### Scenario 9 — Financial Report Generation

| Property | Detail |
|---|---|
| **Endpoint** | `GET /api/finance/statements?type=income_statement&period=monthly` |
| **Test Type** | Load (read-heavy aggregation) |
| **Concurrent Users** | 5 |
| **Duration** | 60 seconds |
| **Query Parameters** | Various report types and date ranges |
| **Success Criteria** | HTTP 200, complete report data returned, totals balance |
| **Purpose** | Validate performance of financial aggregation queries against the chart of accounts and journal entries |

---

### Scenario 10 — PDF Invoice Generation

| Property | Detail |
|---|---|
| **Endpoint** | `GET /api/billing/invoices/{id}/pdf` |
| **Test Type** | Load (CPU-intensive rendering) |
| **Concurrent Users** | 5 |
| **Duration** | 60 seconds |
| **Input** | Pre-created invoice IDs from Scenario 7 |
| **Success Criteria** | HTTP 200, valid PDF binary returned, Content-Type: application/pdf |
| **Purpose** | Validate PDF generation performance (Puppeteer/PDFKit) under concurrent requests — CPU-bound workload |

---

### Scenario 11 — Large SearchableSelect Dataset Query

| Property | Detail |
|---|---|
| **Endpoint** | `GET /api/patients?search=X` (and similar typeahead endpoints) |
| **Test Type** | Load (typeahead search) |
| **Concurrent Users** | 25 |
| **Duration** | 60 seconds |
| **Dataset Size** | 1,000+ patients loaded |
| **Search Terms** | 3-character partial name fragments (worst-case LIKE query) |
| **Success Criteria** | HTTP 200, results returned, response time within threshold |
| **Purpose** | Validate the 85 SearchableSelect dropdown controls' backend performance with realistic dataset sizes |

---

### Scenario 12 — Concurrent Financial Transactions (Fund Transfers with Locking)

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/finance/transfers` |
| **Test Type** | Concurrency stress (database row locking) |
| **Concurrent Users** | 10 (simultaneous transfers affecting the same accounts) |
| **Duration** | 60 seconds |
| **Payload** | Fund transfer between overlapping account pairs |
| **Success Criteria** | HTTP 201 for all, no deadlocks, final account balances mathematically consistent |
| **Purpose** | Validate SELECT FOR UPDATE locking behaviour under maximum concurrent financial write pressure |

---

### Scenario 13 — Concurrent IPD Admissions

| Property | Detail |
|---|---|
| **Endpoint** | `POST /api/inpatient/admissions` |
| **Test Type** | Concurrency stress (bed allocation locking) |
| **Concurrent Users** | 10 (simultaneous admission attempts including overlapping bed requests) |
| **Duration** | 60 seconds |
| **Payload** | Admission payload with bed/ward assignment |
| **Success Criteria** | HTTP 201 for successful admissions, HTTP 409 (or equivalent) for truly conflicting bed assignments — no double-booking |
| **Purpose** | Validate IPD bed allocation atomicity and locking correctness under concurrent admission pressure |

---

## 4. Acceptance Thresholds

> **Status: PROVISIONAL — Pending Client's Specification of Maximum Concurrent Users and Peak Daily Transaction Volume**

These thresholds are proposed by Blank Slate Technology Pvt. Ltd. based on industry standards for clinical ERP systems. They must be **confirmed with the client** as part of Gate 4 (Security & Infrastructure) acceptance.

| Metric | Threshold | Applies To |
|---|---|---|
| **Average Response Time — GET** | < 500 ms | All GET endpoints (Scenarios 3, 9, 11) |
| **Average Response Time — POST/PATCH/Complex** | < 1,000 ms | All POST/PATCH endpoints (Scenarios 1–8, 12–13) |
| **P95 Response Time** | < 2,000 ms | All scenarios |
| **P99 Response Time** | < 5,000 ms | All scenarios (informational) |
| **Error Rate** | < 0.1% | All scenarios (HTTP 5xx or timeout) |
| **Database Connection Pool Utilization** | < 80% | Under sustained load across all concurrent scenarios |
| **PDF Generation** | < 5,000 ms average | Scenario 10 (CPU-bound exception) |
| **Concurrency Correctness** | Zero data integrity violations | Scenarios 12 and 13 |

---

## 5. Test Results

> **All results are PENDING — Not Yet Executed.**
> This section will be completed when the staging environment is available.

### Summary

| Scenario | Description | Status | Avg Response | P95 | Error Rate | Pass/Fail |
|---|---|---|---|---|---|---|
| 1 | Concurrent Authentication (10u) | PENDING | — | — | — | — |
| 1 | Concurrent Authentication (25u) | PENDING | — | — | — | — |
| 1 | Concurrent Authentication (50u) | PENDING | — | — | — | — |
| 2 | Patient Registration Throughput | PENDING | — | — | — | — |
| 3 | Appointment Search | PENDING | — | — | — | — |
| 4 | OPD Consultation Workflow | PENDING | — | — | — | — |
| 5 | Laboratory Result Entry | PENDING | — | — | — | — |
| 6 | Pharmacy Dispensing | PENDING | — | — | — | — |
| 7 | Invoice Generation | PENDING | — | — | — | — |
| 8 | Payment Processing | PENDING | — | — | — | — |
| 9 | Financial Report Generation | PENDING | — | — | — | — |
| 10 | PDF Invoice Generation | PENDING | — | — | — | — |
| 11 | Large SearchableSelect Query | PENDING | — | — | — | — |
| 12 | Concurrent Financial Transactions | PENDING | — | — | — | — |
| 13 | Concurrent IPD Admissions | PENDING | — | — | — | — |

### Detailed Results Per Scenario

> To be completed upon test execution. Each scenario result to include:
> - Load profile (virtual users over time)
> - Response time distribution (avg, P50, P95, P99)
> - Throughput (requests/second)
> - Error count and types
> - Database CPU and connection pool utilization during test
> - Pass/Fail determination against thresholds in Section 4

---

## 6. Capacity Recommendation

> **Server capacity recommendation is PENDING load test results and the client's specification of maximum concurrent users and peak daily transaction volume.**

Once results are available, this section will document:

- Maximum safe concurrent user count for the provisioned hardware
- Recommended connection pool size (`DB_CONNECTION_POOL_SIZE` in `.env.production`)
- PM2 cluster instance count recommendation
- Whether the provisioned 4 vCPU / 8 GB RAM server is sufficient, or whether a scale-up is required
- Database query optimisation recommendations if any threshold is breached

**To provide workload specifications, the client should answer:**

1. What is the maximum number of concurrent users expected at peak hours?
2. What is the expected peak daily patient volume?
3. What is the expected peak daily invoice/payment volume?
4. Are batch operations (e.g., bulk report generation) expected during business hours?

---

## 7. Execution Procedure

When the staging environment is provisioned, the testing team should follow these steps:

### 7.1 Environment Setup

```bash
# 1. Confirm staging server specs:
nproc && free -h && df -h

# 2. Confirm application version:
git log --oneline -1  # Must show RC12 commit

# 3. Confirm MySQL version:
mysql --version  # Must be 8.4.x

# 4. Load synthetic test data (use the data loader script or SQL fixture):
node scripts/load_test_data.js --patients 1000 --appointments 5000 --invoices 10000

# 5. Verify data loaded:
mysql -u dms_user -p dispensary_erp_staging -e "SELECT COUNT(*) FROM patients;"
```

### 7.2 k6 Test Execution

```bash
# Install k6 (see Section 2.3)
# Run a single scenario:
k6 run tests/performance/scenario_01_auth.js

# Run all scenarios sequentially:
for scenario in tests/performance/scenario_*.js; do
  echo "Running: $scenario"
  k6 run "$scenario" --out json=results/$(basename $scenario .js).json
done
```

### 7.3 Result Collection

After each scenario:
1. Record summary statistics from k6 output
2. Check MySQL slow query log: `/var/log/mysql/slow.log`
3. Record CPU, RAM, and connection pool metrics during the test window
4. Enter results in Section 5 tables

### 7.4 Pass/Fail Determination

Compare each result against the thresholds in Section 4. Any threshold breach is a **FAIL** for that scenario and must be:
- Investigated (query optimisation, index review, connection pool tuning)
- Remediated
- Re-tested before the scenario can be marked PASS

---

## Document Control

| Field | Value |
|---|---|
| **Document ID** | DMS-PERF-2026-012-RC12 |
| **Product** | Dispensary Management System |
| **Version** | RC12 |
| **Developer** | Blank Slate Technology Pvt. Ltd. |
| **Status** | Test Plan Complete — Execution Pending Staging Environment |
| **Date** | 2026-11-29 |

---

*Blank Slate Technology Pvt. Ltd. — Confidential. For authorized personnel only.*

# Dispensary Management System (DMS)
# Application Technical Specification

---

| Field | Value |
|---|---|
| **Document ID** | DMS-TECH-SPEC-2026-012-RC12 |
| **Document Title** | Application Technical Specification |
| **Product** | Dispensary Management System (DMS) |
| **Version** | 1.0.0 Release Candidate 12 |
| **Developer** | Blank Slate Technology Pvt. Ltd. |
| **Document Status** | Authoritative — RC12 Release |
| **Prepared Date** | 2026-11-29 |

---

## Table of Contents

1. [Application Identity](#1-application-identity)
2. [Technology Stack](#2-technology-stack)
3. [Application Architecture](#3-application-architecture)
4. [Technical Inventory — Verified RC12](#4-technical-inventory--verified-rc12)
5. [Database Architecture Overview](#5-database-architecture-overview)
6. [Security Architecture](#6-security-architecture)
7. [API Architecture](#7-api-architecture)
8. [Deployment Requirements](#8-deployment-requirements)
9. [Known Limitations](#9-known-limitations)

---

## 1. Application Identity

| Attribute | Value |
|---|---|
| **Application Name** | Dispensary Management System |
| **Short Name** | DMS |
| **Developer** | Blank Slate Technology Pvt. Ltd. |
| **Version** | 1.0.0 Release Candidate 12 |
| **Authoritative Tag** | `dms-v1.0.0-rc.12` |
| **Application Commit** | `5cc26ffd15ec38886e3ad19ea97547918954a727` |
| **Post-Tag Documentation Commit** | `6b9f627` |
| **Base Currency** | PKR / Rs. |
| **Interface Language** | English |

The DMS is a full-stack, cloud-ready Enterprise Resource Planning (ERP) system tailored to medical dispensary and clinic operations. It covers patient management, clinical workflows, pharmacy dispensing, laboratory orders, inpatient department (IPD) management, procurement, billing, finance/accounting, HR, and asset tracking — all within a unified, role-controlled application.

---

## 2. Technology Stack

### 2.1 Runtime & Framework

| Layer | Technology | Version / Notes |
|---|---|---|
| **Runtime** | Node.js | 22 LTS |
| **Framework** | Next.js | 14 (App Router) |
| **Rendering** | Server-side rendering disabled | All routes use `export const dynamic = 'force-dynamic'` |
| **Package Manager** | npm | Standard |

### 2.2 Frontend

| Technology | Purpose |
|---|---|
| **React** | 18 — UI component library |
| **Tailwind CSS** | Utility-first styling framework |
| **Recharts** | Data visualization (dashboard charts) |
| **jsPDF + jsPDF-AutoTable** | Client/server-side PDF report generation |

### 2.3 Backend

| Technology | Purpose |
|---|---|
| **Next.js API Routes** | REST API layer — stateless endpoint handlers |
| **mysql2/promise** | MySQL driver with connection pooling |
| **jose** | JWT creation and verification |
| **bcrypt** | Password hashing |
| **Nodemailer** | SMTP email delivery |
| **Node.js crypto** | AES-256-GCM backup encryption |

### 2.4 Infrastructure & Operations

| Technology | Purpose |
|---|---|
| **MySQL 8.x** | Relational database (InnoDB engine) |
| **PM2** | Node.js process management in production |
| **Nginx** | Reverse proxy, TLS termination, rate limiting |
| **UFW** | Linux firewall management |

---

## 3. Application Architecture

### 3.1 Routing & Rendering

The DMS uses the Next.js 14 **App Router**. All page and API routes are declared with `export const dynamic = 'force-dynamic'` to disable static/incremental generation and ensure every request is handled server-side at runtime. This design is a deliberate architectural choice appropriate for a multi-user ERP system where data freshness is critical.

### 3.2 API Layer

All backend logic is exposed exclusively through REST API routes under the `/api/` path prefix. Each endpoint:

- Is **stateless** — no server-side session memory; all authentication state is carried in the JWT cookie.
- Accepts and returns **JSON** exclusively.
- Validates authorization via centralized middleware before executing business logic.
- Uses **parameterized SQL queries** exclusively — no ORM, no string concatenation in SQL.

### 3.3 Authentication & Session Management

- **JWT** tokens are issued upon successful login and stored in **HTTP-only cookies** (inaccessible to client-side JavaScript).
- Cookie security flags (`Secure`, `SameSite=Strict`) are enforced in production.
- Session lifetime is configurable via the `SESSION_EXPIRY_SECONDS` environment variable (default: 86,400 seconds / 24 hours).
- Authorization middleware is implemented in `src/lib/auth.js` (token verification) and `src/lib/authorize.js` (RBAC permission checking).

### 3.4 Database Layer

- **MySQL connection pooling** is used per-request via `mysql2/promise`.
- No ORM is used — all queries are raw SQL with parameterized placeholders to prevent SQL injection.
- **Database migrations** are sequential numbered SQL files located in `src/lib/migrations/`. Each migration has a corresponding rollback script.

### 3.5 Module Boundaries

The application is divided into functional modules that map to both the navigation structure and the RBAC permission matrix:

| # | Module | Description |
|---|---|---|
| 1 | Dashboard | Operational overview and KPI charts |
| 2 | Patients | Patient registration, demographics, medical history |
| 3 | Appointments | Scheduling and appointment management |
| 4 | Clinical | Consultations, diagnoses, prescriptions |
| 5 | Laboratory | Lab order management and result entry |
| 6 | Pharmacy | Medicine dispensing and inventory |
| 7 | IPD | Inpatient admissions, beds, theatres |
| 8 | Procurement | Supplier management, POs, GRNs |
| 9 | Billing | Invoicing, payments, advances, refunds |
| 10 | Finance | General ledger, journal entries, expenses, reconciliation |
| 11 | HR | Employees, designations, attendance, payroll |
| 12 | Assets | Asset register and depreciation |
| 13 | Settings | System configuration, roles, users |
| 14 | Audit | Audit trail and system logs |

---

## 4. Technical Inventory — Verified RC12

The following metrics are verified against the RC12 codebase at commit `5cc26ffd15ec38886e3ad19ea97547918954a727`.

### 4.1 API Surface

| Metric | Count |
|---|---|
| **API Route Files** | 69 |
| **Total API Endpoint-Methods** | 167 |
| — GET | 63 |
| — POST | 54 |
| — PATCH | 33 |
| — DELETE | 14 |
| — PUT | 3 |

### 4.2 Frontend

| Metric | Count |
|---|---|
| **Frontend Page Files** (`page.js`) | 24 |
| **Dropdown Controls (total)** | 85 |
| — SearchableSelect (custom) | 54 |
| — Native `<select>` | 31 |

### 4.3 Database

| Metric | Count |
|---|---|
| **Database Tables** | 75 |
| **Foreign Keys** | 83 |
| **Chart of Accounts entries** | 31 |
| **Canonical Roles** | 15 |
| **Permission Records** | 400 |
| **Financial Reconciliation Areas** | 11 |

### 4.4 Migrations & Seed Data

| Metric | Count |
|---|---|
| **Database Migrations** | 4 (each with rollback script) |
| **Essential Configuration Records** | 458 |
| **Empty Tables (clean installation)** | 70 |

---

## 5. Database Architecture Overview

> A comprehensive database architecture document is provided separately: **DMS_DATABASE_ARCHITECTURE_DOCUMENT.md** (Document ID: DMS-DB-ARCH-2026-012-RC12).

The DMS database consists of **75 tables** organized into functional modules. The table below provides the provisional grouping. Exact table names should be verified against `src/lib/migrations/` and the live database schema.

### 5.1 Table Inventory by Module

| Module | Tables |
|---|---|
| **Core** | `users`, `sessions`, `password_reset_tokens`, `roles`, `role_permissions`, `audit_logs`, `branches`, `organization_settings` |
| **Patients** | `patients`, `emergency_contacts`, `allergies`, `chronic_conditions`, `vitals`, `visit_history` |
| **Reception** | `appointments` |
| **Clinical** | `consultations`, `consultation_notes`, `diagnoses`, `prescriptions`, `prescription_items` |
| **Laboratory** | `lab_tests`, `lab_test_catalog`, `lab_test_results`, `lab_orders`, `lab_order_items` |
| **Pharmacy** | `medicines`, `medicine_batches`, `dispenses`, `dispense_items`, `inventory_transactions`, `pharmacy_adjustments`, `pharmacy_adjustment_items` |
| **IPD** | `hospital_rooms`, `hospital_beds`, `admissions`, `admission_transfers`, `operation_theaters`, `operation_bookings` |
| **Procurement** | `suppliers`, `purchase_orders`, `purchase_order_items`, `goods_received_notes`, `grn_items`, `supplier_payments`, `payment_vouchers` |
| **Billing** | `invoices`, `invoice_items`, `payments`, `patient_advances`, `advance_applications`, `refunds`, `credit_notes` |
| **Finance** | `chart_of_accounts`, `journal_entries`, `journal_entry_lines`, `expenses`, `financial_statements`, `financial_periods`, `tax_codes`, `fund_transfers`, `reconciliation_approvals`, `patient_advance_refunds` |
| **HR** | `employees`, `designations`, `departments`, `attendance_records`, `payroll_records` |
| **Assets** | `assets`, `asset_depreciation` |

> **Note:** This is a provisional module grouping for documentation purposes. The authoritative schema is defined in the SQL migration files at `src/lib/migrations/`.

---

## 6. Security Architecture

### 6.1 Authentication

- **JWT tokens** stored in HTTP-only cookies — inaccessible to client-side JavaScript.
- Configurable session expiry (default: 86,400 seconds).
- **bcrypt** password hashing with 10 rounds (minimum; 12 recommended for high-security environments).

### 6.2 Authorization (RBAC)

- **15 canonical roles** with a granular permission matrix.
- Permissions are structured as: `role × module × action` where actions include `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`.
- **400 permission records** seed the clean installation, covering all 15 roles across 14 application modules.
- Enforced server-side via `src/lib/authorize.js` on every API route.

### 6.3 Input Security

- **No SQL injection risk** — all database interactions use parameterized queries exclusively.
- **CSRF mitigated** via `SameSite=Strict` cookie policy and an API-only design (no form-based HTML submissions).

### 6.4 Rate Limiting

- Applied to `/api/auth` (login, password reset) and `/api/setup` endpoints.
- Configured at the Nginx reverse proxy layer.

### 6.5 Encryption

- **Backup encryption:** AES-256-GCM via Node.js `crypto` module (`scripts/backup_encrypted.js`).
- **TLS:** Nginx handles TLS termination; TLS 1.3 is the enforced minimum in production configuration.
- **SMTP:** Mandatory TLS in production (`NODE_ENV=production`). Plaintext SMTP is not permitted.

### 6.6 Audit Logging

- All sensitive operations (authentication events, data modifications, role changes, financial approvals) are recorded in the `audit_logs` table.
- Audit records include user identity, timestamp, action type, and affected resource.

### 6.7 Setup Endpoint Security

- The `/api/setup` endpoint is protected by a `SETUP_SECRET` environment variable.
- It is rate-limited and **permanently locks** after first successful initialization, preventing re-initialization of a live system.

---

## 7. API Architecture

### 7.1 Design Principles

The DMS API follows a resource-based REST design:

- **URLs** are noun-based and resource-oriented (e.g., `/api/patients`, `/api/pharmacy/medicines`).
- **HTTP verbs** map to standard CRUD semantics: `GET` (read), `POST` (create), `PATCH` (partial update), `PUT` (full replace), `DELETE` (remove).
- **Request and response bodies** are JSON exclusively.
- **Authentication** is carried via the HTTP-only JWT cookie on every request — no API keys or bearer tokens in headers.
- **Authorization** is enforced server-side before any business logic executes; unauthorized requests receive `401` or `403` responses.
- **Error responses** include a machine-readable `error` key and a human-readable `message`.

### 7.2 API Modules

| Module | Base Path | Description |
|---|---|---|
| Dashboard | `/api/dashboard` | KPI aggregations and chart data |
| Patients | `/api/patients` | Patient CRUD and medical history |
| Appointments | `/api/appointments` | Appointment scheduling |
| Clinical | `/api/clinical` | Consultations, diagnoses, prescriptions |
| Laboratory | `/api/laboratory` | Lab orders and results |
| Pharmacy | `/api/pharmacy` | Dispensing, inventory, adjustments |
| IPD | `/api/ipd` | Rooms, beds, admissions, theatres |
| Procurement | `/api/procurement` | Suppliers, POs, GRNs, payments |
| Billing | `/api/billing` | Invoices, payments, advances, refunds |
| Finance | `/api/finance` | Ledger, journals, expenses, reconciliation |
| HR | `/api/hr` | Employees, attendance, payroll |
| Assets | `/api/assets` | Asset register and depreciation |
| Settings | `/api/settings` | System configuration and user management |
| Audit | `/api/audit` | Audit trail query |

### 7.3 API Endpoint Count by Module

Total verified endpoints: **167** across **69 route files**.

| Verb | Count |
|---|---|
| GET | 63 |
| POST | 54 |
| PATCH | 33 |
| DELETE | 14 |
| PUT | 3 |
| **Total** | **167** |

---

## 8. Deployment Requirements

### 8.1 Operating System

| Requirement | Specification |
|---|---|
| **OS** | Ubuntu 22.04 LTS or Ubuntu 24.04 LTS |
| **Architecture** | x86_64 (amd64) |

Ubuntu LTS releases are required. Non-LTS, Debian, CentOS/RHEL, and Windows Server are not supported for production deployment at this time.

### 8.2 Software Dependencies

| Component | Version | Notes |
|---|---|---|
| **Node.js** | 22 LTS | Install via nvm recommended |
| **npm** | Bundled with Node.js 22 | |
| **MySQL** | 8.x (8.4 LTS recommended) | InnoDB engine; utf8mb4 charset |
| **Nginx** | Latest stable | Reverse proxy + TLS termination |
| **PM2** | Latest stable | `npm install -g pm2` |
| **Certbot** | Latest | Let's Encrypt TLS certificate management |

### 8.3 Server Sizing (Provisional)

| Resource | Specification |
|---|---|
| **vCPU** | 4 cores (minimum) |
| **RAM** | 8–16 GB |
| **Storage** | 160 GB NVMe SSD |
| **Network** | 1 Gbps |

> These are provisional specifications based on expected load for a single-clinic deployment. Actual requirements should be validated with load testing against production data volumes.

### 8.4 Network Ports

| Port | Service | Exposure |
|---|---|---|
| `3000` | Next.js / Node.js application | Internal only (Nginx proxies to it) |
| `80` | HTTP (Nginx) | Public — redirects to HTTPS |
| `443` | HTTPS (Nginx) | Public |
| `3306` | MySQL | Local only (`127.0.0.1`) — **never expose externally** |
| `22` | SSH | Restricted to known administrator IPs |

### 8.5 Environment Variables (Required)

| Variable | Description |
|---|---|
| `DATABASE_URL` | MySQL connection string |
| `JWT_SECRET` | 64-character hex minimum (`openssl rand -hex 32`) |
| `SETUP_SECRET` | One-time setup token |
| `NEXT_PUBLIC_APP_URL` | Public application URL |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP port (587 or 465) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `DMS_BACKUP_KEY` | AES-256-GCM backup encryption key |
| `SESSION_EXPIRY_SECONDS` | JWT session duration (default: 86400) |
| `NODE_ENV` | Must be `production` in production |
| `ALLOW_DEV_RESET_TOKEN` | Must be `false` in production |

---

## 9. Known Limitations

The following limitations are acknowledged as of RC12. They are tracked for resolution in future minor or major releases.

### 9.1 Framework Version

**Next.js 14** is the current framework version. Upgrading to Next.js 15 or 16 requires:
- Migration to React 19 (breaking changes in concurrent rendering APIs).
- Significant refactoring of route handlers (API route signature changes).
- Full regression testing of all 24 page routes and 69 API route files.

This upgrade is deferred to a post-RC12 release cycle.

### 9.2 PDF Library Version

**jsPDF 2.5.2** is the current PDF generation library. Upgrading to jsPDF 4.x requires:
- Review and update of all PDF report templates.
- Validation of table formatting via jsPDF-AutoTable compatibility.

This upgrade is deferred pending template review.

### 9.3 General Consumables Subledger (Account 1050)

The General Ledger Chart of Accounts includes account **1050 — General Consumables**. An independent operational subledger for consumable inventory has not been implemented at this time. As a result:

- **Financial Reconciliation Area 4** reports status `NOT_CONFIGURED`.
- This configuration gap is pending a decision from the client's accountant on whether a consumables subledger is required or whether consumables will be expensed directly to the GL.

No other reconciliation area is affected.

### 9.4 Load Testing

Formal load testing against a live production environment with realistic data volumes has **not yet been executed**. The provisional server sizing specifications (Section 8.3) should be validated with load testing before the system is exposed to full production traffic volumes.

---

## Document Control

| Field | Value |
|---|---|
| **Document ID** | DMS-TECH-SPEC-2026-012-RC12 |
| **Issuing Organization** | Blank Slate Technology Pvt. Ltd. |
| **Status** | Released — RC12 |
| **Next Review** | Upon RC12 → v1.0.0 Final promotion |

---

*This document is confidential and proprietary to Blank Slate Technology Pvt. Ltd. and the client organization. Unauthorized distribution is prohibited.*

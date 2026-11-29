# DMS — Software Maintenance and Support Responsibilities

**Document ID:** DMS-MNT-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727` (Post-tag docs: `6b9f627`)
**Revision Date:** November 29, 2026

---

## 1. Support Scope
- **Delivered Baseline:** `dms-v1.0.0-rc.12` (frozen application release).
- **In Scope:** Bug fixes for confirmed reproducible RC12 defects, security vulnerability patches, and database schema/migration integrity guidance.
- **Out of Scope:** New feature development, custom third-party integrations not present in RC12, hardware/network procurement, and manual data entry.

---

## 2. Developer Responsibilities (Blank Slate Technology Pvt. Ltd.)
- Deliver complete RC12 source code, clean SQL artifact, deployment templates, and documentation.
- Provide technical guidance during initial authorized production installation.
- Investigate confirmed reproducible RC12 application defects and prepare minimal targeted patches when authorized.
- Disclose and patch confirmed security vulnerabilities in the DMS codebase.

---

## 3. Client IT & Operations Responsibilities
- Provision and maintain production VPS/server hardware, OS updates, and network/firewall rules.
- Configure and renew SSL/TLS certificates (`certbot`) and DNS records.
- Execute and periodically test automated encrypted backups (`scripts/backup_encrypted.js`) and off-site replication.
- Manage user accounts, role assignments, and password hygiene.
- Monitor system health (`/var/log/dms/`, PM2, disk space, DB connections).

---

## 4. Escalation Procedure
- **Level 1 (Client IT / Admin):** Password resets, user provisioning, printer/browser issues, operational data questions.
- **Level 2 (Client Infrastructure / DevOps):** VPS availability, Nginx/PM2 restarts, disk space, SSL renewal, MySQL service health, SMTP relay outages.
- **Level 3 (Blank Slate Technology Pvt. Ltd.):** Confirmed reproducible RC12 application defects, database migration anomalies, or security patches (requires defect report below).

---

## 5. Defect Reporting Template
- **Date & Reporter:** _______________________
- **Environment:** `[ ] Staging` | `[ ] Production`
- **Module & Endpoint/Page:** _______________________
- **Severity:** `[ ] Critical` | `[ ] High` | `[ ] Medium` | `[ ] Low`
- **Steps to Reproduce:** 1. ... 2. ... 3. ...
- **Expected Behavior:** _______________________
- **Actual Behavior:** _______________________
- **Relevant Logs / Screenshots (redact all patient PII & secrets):** _______________________

---

## 6. Patch, Update & Data Retention Policy
- **Patch Deployment:** Application patches are delivered as verified source updates and require Gate 5 re-authorization before production deployment.
- **Data Retention (Client Responsibility — To Be Defined Per Applicable Local Regulations & Client Policy):**
  - Patient clinical & EMR records: retain per applicable healthcare regulations and client policy (`[CLIENT RETENTION POLICY: ____]`).
  - Financial records & general ledger: retain per applicable tax/accounting regulations and client policy (`[CLIENT RETENTION POLICY: ____]`).
  - Security & financial audit logs (`audit_logs`): retain per applicable compliance regulations and client policy (`[CLIENT RETENTION POLICY: ____]`).

---

## 7. Commercial Terms & SLA
> **[TO BE COMPLETED BY AUTHORIZED MANAGEMENT]**
> Commercial maintenance terms, support SLA, guaranteed response times, support hours, warranty period, and maintenance charges are not specified in this technical document and must be agreed separately by authorized representatives of Blank Slate Technology Pvt. Ltd. and the Client.

| Party | Authorized Representative | Signature | Date |
|:------|:--------------------------|:----------|:-----|
| **Blank Slate Technology Pvt. Ltd.** | _______________________ | _______________________ | __________ |
| **Client Organization** | _______________________ | _______________________ | __________ |

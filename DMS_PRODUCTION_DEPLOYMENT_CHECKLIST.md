# PRE-PRODUCTION RUNBOOK — NOT AUTHORIZED FOR EXECUTION

> [!WARNING]
> **PRE-PRODUCTION STAGING REFERENCE ONLY — NOT AUTHORIZED FOR EXECUTION**
> This document is a technical runbook and pre-production staging reference for **Dispensary Management System (DMS)**.
> Execution of production deployment commands against live environments is **STRICTLY PROHIBITED** until formal Client Acceptance Sign-Off has been executed and Gate 5 ("Authorization for Production Deployment") has been officially signed.

---

# DMS — PRODUCTION DEPLOYMENT CHECKLIST & RUNBOOK

**Document ID:** DMS-OPS-DEP-2026-010-RC10
**System Name:** Dispensary Management System
**System Short Name:** DMS
**Applicable Baseline:** `dms-v1.0.0-rc.10` (Preserved RC9: `8db7578c5f0083dc5476505a203be818ebda40f7`)
**Preserved Prior Releases:**
- `dms-v1.0.0-rc.9` (`8db7578c5f0083dc5476505a203be818ebda40f7`)
- `dms-v1.0.0-rc.8` (`9c8aff9724fe53406c6f3df832a39ba5324103f0`)
- `dms-v1.0.0-rc.7` (`454483de2457e6bd6ee0a24b1ec46329b1b08e36`)
- `dms-v1.0.0-rc.6` (`87af043ebe5f5842cf42678f3f921615963cee8b`)
- `dms-v1.0.0-rc.5` (`3f32c37341d1bc22e4c1ea097f485d5459e5aa68`)
- `dms-v1.0.0-rc.4` (`4353959f0266ebf2c47c238bc99018be4474b751`)
- `dms-v1.0.0-rc.3` (`f724f5f7199c31cf80f4735453524cb941e3b716`)
- `dms-v1.0.0-rc.2` (`495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`)
- `dms-v1.0.0-rc.1` (Commit: `ed4e4706eff2309522c7e03d92939466aa44400b`)
- `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)
**Revision Date:** November 27, 2026
**Audience:** DevOps Engineers, Database Administrators, System Architects, Infrastructure Specialists

---

## 1. System Architecture & Host Infrastructure

```mermaid
flowchart TD
    Client["Browser Workstation / Mobile Client"] -->|HTTPS :443 TLS 1.3| Nginx["Nginx Reverse Proxy & TLS Termination"]
    Nginx -->|HTTP :3000| PM2["PM2 Cluster Mode (Next.js Production Server)"]
    PM2 -->|Connection Pool: 10-15 per worker| MySQL[("MySQL 8.4 Server (dms_app_runtime - DML Only)")]
    BackupDaemon["Automated Backup Daemon"] -->|mysqldump via .my.cnf| LocalDump[("/var/backups/dispensary_erp")]
    LocalDump -->|GPG / AES-256 Encrypted Transfer| OffsiteVault[("Encrypted Offsite Storage Vault")]
```

### Verified Runtime Specifications
| Component | Verified Specification | Minimum Supported |
| :--- | :--- | :--- |
| **Operating System** | Ubuntu 22.04 LTS / Debian 12 / Windows Server 2022 | Linux Kernel 5.15+ (Production Recommended) |
| **Runtime Engine** | Node.js `v22.14.0` | Node.js `v20.x LTS` or `v22.x LTS` |
| **Package Manager** | npm `11.7.0` | npm `10.x+` |
| **Database Server** | MySQL Server `8.4.11 LTS` | MySQL Server `8.0` / `8.4 LTS` |
| **Reverse Proxy** | Nginx `1.22+` with OpenSSL 3.0+ | Nginx `1.20+` |
| **Process Manager** | PM2 `5.3+` | PM2 `5.x+` |
| **Base Currency** | Pakistani Rupee (`PKR`, `Rs.`, `en-PK`, 2 decimals) | Configurable via `system_settings` |

---

## 2. Release Integrity Verification Pre-Checks

Before initiating any staging or deployment action, verify that the repository checkout strictly matches the approved release candidate baseline using commit SHA pointers:

```bash
# 1. Verify working directory status
git status --short

# 2. Verify exact commit hash matches RC10 tag
git rev-parse HEAD
git rev-parse "dms-v1.0.0-rc.10^{commit}"

# 3. Verify complete RC10 PKR initialization artifact checksum (73 tables, 79 FKs, 31 COA)
sha256sum backups/dms_clean_client_initialization_pkr_rc10_1795864692757.sql
# Expected: d6869cf2d0fd8b1c0d038933ed571761cc59540a55ba61b2aec45bf87fa1e3eb
```

---

## 3. Fresh Client Database Provisioning

To provision a pristine production database with zero credentials and zero test data:

```bash
# 1. Connect to MySQL as administrative DBA
mysql -u root -p

# 2. Create isolated production database and service user
CREATE DATABASE dms_production CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'dms_app_runtime'@'localhost' IDENTIFIED BY 'STRONG_RANDOM_GENERATED_PASSWORD_HERE';
GRANT SELECT, INSERT, UPDATE, DELETE ON dms_production.* TO 'dms_app_runtime'@'localhost';
FLUSH PRIVILEGES;
EXIT;

# 3. For FRESH installations: restore the complete RC8 59-table PKR initialization artifact
mysql -u root -p dms_production < backups/dms_clean_client_initialization_pkr_rc8_1795805353281.sql

# Note for EXISTING 53-table installations only (do NOT rerun on databases that already have 59 tables):
# 1) Create encrypted pre-migration backup first (scripts/backup_encrypted.js)
# 2) Inspect existing tables & invoices.invoice_type / invoice_items.item_type ENUMs before migrating
# 3) Apply migrations in exact order:
#    mysql -u root -p dms_production < src/lib/migrations/001_inpatient_hospital_operations.sql
#    mysql -u root -p dms_production < src/lib/migrations/002_inpatient_invoice_type.sql
# 4) Verify post-migration schema (59 tables, 66 FKs, 'ipd' in invoices.invoice_type, 'room_charge'/'bed_charge' in invoice_items.item_type)
# 5) Partial migration recovery: MySQL DDL commits implicitly; if 001/002 fails mid-way, restore from the verified encrypted pre-migration backup (or run 001_inpatient_hospital_operations_rollback.sql ONLY on a failed unpopulated 001 run) rather than blindly rerunning.

# 4. Verify baseline record counts & schema integrity
mysql -u root -p dms_production -e "
SELECT COUNT(*) AS tables_cnt FROM information_schema.tables WHERE table_schema='dms_production';
SELECT COUNT(*) AS fks_cnt FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA='dms_production';
SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='dms_production' AND TABLE_NAME='invoices' AND COLUMN_NAME='invoice_type';
SELECT 'role_permissions' AS tbl, COUNT(*) AS cnt FROM role_permissions UNION ALL
SELECT 'roles', COUNT(*) FROM roles UNION ALL
SELECT 'chart_of_accounts', COUNT(*) FROM chart_of_accounts UNION ALL
SELECT 'system_settings', COUNT(*) FROM system_settings UNION ALL
SELECT 'branches', COUNT(*) FROM branches UNION ALL
SELECT 'users', COUNT(*) FROM users;
"
# Expected: 59 tables, 66 FKs, 'ipd' in invoice_type, role_permissions: 400, roles: 15, chart_of_accounts: 22, system_settings: 11, branches: 1, users: 0
```

> [!NOTE]
> **Historical 53-Table Artifact:** `backups/dms_clean_client_initialization_pkr_1795762141688.sql` (SHA-256 `03e96190...`) is retained strictly as historical RC3–RC7 evidence and must NOT be used for fresh RC8 installations.  
> **External Infrastructure Disclaimer:** Linux host provisioning, Nginx TLS 1.3 certificates, firewall rules, authorized SMTP delivery, off-site encrypted backup replication, and live monitoring/alerting are external prerequisites not yet provisioned or verified in live production.

---

## 4. Environment Configuration (`.env.production`)

Create `/opt/dms/current/.env.production` with strict file permissions (`chmod 600`) using the **actual supported environment variables** read by DMS:

```bash
# Core Application Environment
NODE_ENV=production
PORT=3000
APP_URL=https://your-dms-domain.com
NEXT_PUBLIC_APP_NAME="Dispensary Management System"
NEXT_PUBLIC_APP_URL=https://your-dms-domain.com
TRUST_PROXY=true

# Database Connectivity (src/lib/db.js)
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_DATABASE=dms_production
MYSQL_USER=dms_app_runtime
MYSQL_PASSWORD=STRONG_RANDOM_GENERATED_PASSWORD_HERE
MYSQL_SSL=false

# Security Secrets (Must be generated via 'openssl rand -hex 32')
JWT_SECRET=GENERATED_64_CHAR_HEX_STRING_HERE
SETUP_SECRET=GENERATED_64_CHAR_SETUP_TOKEN_HERE
# Optional alias also supported: INITIAL_SETUP_TOKEN
# Optional isolated build dir (next.config.js): DMS_DIST_DIR=.next

# SMTP Email Transport (src/lib/mailer.js — Nodemailer)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=REPLACE_WITH_SMTP_USERNAME
SMTP_PASS=REPLACE_WITH_SMTP_PASSWORD
SMTP_FROM="DMS Clinical Security <no-reply@your-dms-domain.com>"
SMTP_TLS_REJECT_UNAUTHORIZED=true
SMTP_CONNECTION_TIMEOUT_MS=10000
SMTP_SOCKET_TIMEOUT_MS=15000
```

> [!NOTE]
> Currency (`PKR` / `Rs.`) is configured in the MySQL `system_settings` table (seeded by the clean PKR SQL artifact), not via environment variables.  
> **Password Recovery & TLS Security:** NEVER set `ALLOW_DEV_RESET_TOKEN=true` in `.env.production` (the route enforces `NODE_ENV !== 'production'`). `src/lib/mailer.js` enforces TLS certificate validation by default (`SMTP_TLS_REJECT_UNAUTHORIZED !== 'false'`) and uses runtime `APP_URL` for reset links.  
> `/api/setup` and `/api/auth/forgot-password` use shared MySQL `audit_logs` throttling across PM2 workers (with `TRUST_PROXY=true` / `x-real-ip` support) and should be fronted by `deploy/nginx-dms.conf` (`limit_req_zone`).  
> Automated backup, health-check, logrotate, and rollback templates are provided in `deploy/backup-cron.sh`, `deploy/dms-backup.cron`, `deploy/health-check.sh`, `deploy/logrotate-dms`, and `deploy/rollback.sh` (local `backup_encrypted.js self-test` verified; live VPS execution pending Gate 5).

---

## 5. First-Time Secure Administrator Provisioning

1. Start the application under PM2 in cluster mode:
   ```bash
   pm2 start deploy/ecosystem.config.js --env production
   ```
2. Navigate to `https://your-dms-domain.com/setup`.
3. Provide the `SETUP_SECRET` token from `.env.production`.
4. Enter the primary authorized facility owner username and strong password.
5. Submit the form. The system acquires `GET_LOCK('dms_setup_lock_dms_production', 10)`, creates the initial SuperAdmin in an atomic transaction, records the audit trail, and permanently locks `POST /api/setup` (`HTTP 403 Forbidden` on all future setup requests, while `GET /api/setup` reports `{ needsSetup: false, hasSuperAdmin: true }`).

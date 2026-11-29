# Dispensary Management System — Backup and Recovery Guide

**Document ID:** DMS-BKP-REC-2026-012-RC12
**Version:** RC12
**Prepared By:** Blank Slate Technology Pvt. Ltd.
**Date:** 2026-11-29
**Status:** FINAL — Pending Client Approval on Recovery Objectives

---

## Table of Contents

1. [Overview](#1-overview)
2. [Backup Strategy](#2-backup-strategy)
3. [Local Backup Execution](#3-local-backup-execution)
4. [Backup Verification](#4-backup-verification)
5. [Restoration Procedure](#5-restoration-procedure)
6. [Off-Site Replication](#6-off-site-replication)
7. [Rollback Procedure](#7-rollback-procedure)
8. [Disaster Recovery Scenarios](#8-disaster-recovery-scenarios)
9. [Monitoring Backup Health](#9-monitoring-backup-health)
10. [Recovery Objectives](#10-recovery-objectives)

---

## 1. Overview

This document defines the backup strategy, verification procedures, and restoration steps for the **Dispensary Management System (DMS) RC12**, deployed by **Blank Slate Technology Pvt. Ltd.**

All database backups are encrypted using **AES-256-GCM** encryption. Backups are stored locally on the production server and are prepared for off-site replication pending provider selection. No backup should ever be restored to a live production environment without formal **Gate 5 re-authorization** from the authorized client representative.

> **Scope:** This guide covers the MySQL database backup and restoration cycle. Application code rollback is covered separately in Section 7.

---

## 2. Backup Strategy

| Property | Detail |
|---|---|
| **Backup Tool** | `scripts/backup_encrypted.js` |
| **Encryption Algorithm** | AES-256-GCM |
| **Encryption Key Variable** | `DMS_BACKUP_KEY` (64-character hexadecimal) |
| **Key Storage** | Securely outside the codebase — NEVER committed to version control |
| **Schedule** | Nightly at 02:00 (via `deploy/dms-backup.cron`) |
| **Local Storage Path** | `/var/backups/dms/` |
| **Directory Permissions** | `chmod 750` (owner: deploy user; group: dms-admin) |
| **Local Retention Policy** | 30 daily backups (older backups purged automatically) |
| **Off-Site Transfer** | Encrypted transfer — **PENDING provider selection** |
| **Output Format** | `.enc` file (AES-256-GCM encrypted binary) |

### 2.1 Encryption Key Management

The `DMS_BACKUP_KEY` is a 64-character hexadecimal string representing a 256-bit AES key.

**Requirements:**
- Store the key in the server's environment (e.g., `/etc/environment` or the PM2 ecosystem config) — never in the application codebase.
- Maintain a secure offline copy (e.g., printed and stored in a physical safe, or in a secrets manager).
- **Loss of this key means encrypted backups cannot be decrypted.** There is no key recovery mechanism.
- Key rotation requires re-encrypting all retained backups with the new key before retiring the old one.

---

## 3. Local Backup Execution

### 3.1 Manual Backup Run

To trigger an on-demand backup:

```bash
node scripts/backup_encrypted.js
```

The script will:
1. Connect to the MySQL database using credentials from the production `.env`.
2. Dump all tables and data.
3. Encrypt the dump using AES-256-GCM with the key from `DMS_BACKUP_KEY`.
4. Write the output file to `/var/backups/dms/` in the format:

```
dms_backup_YYYY-MM-DD_HHMMSS.enc
```

5. Log the backup file path, size, and a verification hash to stdout.

### 3.2 Output File Format

| Property | Detail |
|---|---|
| **File Extension** | `.enc` |
| **Encryption** | AES-256-GCM (authenticated encryption — tamper-evident) |
| **IV** | Randomly generated per backup, prepended to file |
| **Auth Tag** | Appended; verified on decryption |
| **Minimum Expected Size** | Several MB (zero-byte file indicates failure) |

### 3.3 Automated Nightly Schedule (Cron)

The cron job is defined in `deploy/dms-backup.cron`. Install it on the production server:

```bash
# Install the cron job (as root or deploy user):
crontab deploy/dms-backup.cron
```

The schedule entry fires nightly at 02:00 server local time:

```
0 2 * * * /usr/bin/node /opt/dms/scripts/backup_encrypted.js >> /var/log/dms/backup.log 2>&1
```

> **Important:** Ensure the server timezone is correctly set (confirmed via `timedatectl`) and that the deploy user has read access to the production `.env` file containing `DMS_BACKUP_KEY`.

---

## 4. Backup Verification

Backups must be verified after every execution — both automated and manual. A backup file existing on disk does not confirm integrity; decryption must succeed.

### 4.1 Self-Test Mode

Run the built-in verification:

```bash
node scripts/backup_encrypted.js --verify
```

This mode:
- Locates the most recent `.enc` file in `/var/backups/dms/`
- Attempts AES-256-GCM decryption using `DMS_BACKUP_KEY`
- Reports PASS or FAIL with the authentication tag result
- Does **not** restore to any database

### 4.2 File Existence and Size Check

```bash
# List recent backups with sizes:
ls -lh /var/backups/dms/ | tail -5
```

A healthy backup file will be **several megabytes** in size. A `0`-byte file indicates a backup failure and must trigger an alert (see Section 9).

### 4.3 Test Decryption to Isolated Database

For full-cycle verification (recommended monthly or before any planned maintenance):

1. Create an isolated database:
   ```sql
   CREATE DATABASE dms_iso_recovery_verify_YYYYMMDD;
   ```
2. Decrypt the `.enc` file and pipe into MySQL:
   ```bash
   node scripts/backup_encrypted.js --decrypt \
     --file /var/backups/dms/dms_backup_YYYY-MM-DD_HHMMSS.enc \
     --target dms_iso_recovery_verify_YYYYMMDD
   ```
3. Confirm table count:
   ```sql
   USE dms_iso_recovery_verify_YYYYMMDD;
   SELECT COUNT(*) FROM information_schema.tables
   WHERE table_schema = 'dms_iso_recovery_verify_YYYYMMDD';
   -- Expected: 75 tables
   ```
4. Confirm foreign key count and spot-check critical records.
5. Drop the isolated database after verification:
   ```sql
   DROP DATABASE dms_iso_recovery_verify_YYYYMMDD;
   ```

---

## 5. Restoration Procedure

> **WARNING:** Never restore a backup over a live production database without Gate 5 re-authorization from the authorized client representative. Unauthorized restoration may cause irreversible data loss.

### 5.1 Pre-Restoration Checklist

- [ ] Identify the correct `.enc` backup file to restore (verify timestamp matches intended recovery point)
- [ ] Confirm `DMS_BACKUP_KEY` is available in the environment
- [ ] Obtain formal Gate 5 re-authorization from the client project sponsor
- [ ] Notify all active users that the system will be unavailable
- [ ] Stop the DMS application: `pm2 stop dms`
- [ ] Take a fresh backup of the current production database (even if corrupted — for forensic purposes)

### 5.2 Step-by-Step Restoration

**Step 1 — Identify the backup file**
```bash
ls -lht /var/backups/dms/*.enc | head -10
# Select the appropriate .enc file by timestamp
```

**Step 2 — Create an isolated test database**
```sql
CREATE DATABASE dms_iso_recovery_YYYYMMDD;
```

**Step 3 — Decrypt and restore into the isolated database**
```bash
node scripts/backup_encrypted.js --decrypt \
  --file /var/backups/dms/dms_backup_YYYY-MM-DD_HHMMSS.enc \
  --target dms_iso_recovery_YYYYMMDD
```

**Step 4 — Verify the isolated restoration**
```sql
USE dms_iso_recovery_YYYYMMDD;

-- Check table count (expected: 75)
SELECT COUNT(*) AS table_count
FROM information_schema.tables
WHERE table_schema = 'dms_iso_recovery_YYYYMMDD';

-- Check foreign key count (expected: 83)
SELECT COUNT(*) AS fk_count
FROM information_schema.KEY_COLUMN_USAGE
WHERE REFERENCED_TABLE_NAME IS NOT NULL
  AND TABLE_SCHEMA = 'dms_iso_recovery_YYYYMMDD';

-- Check critical records (adjust per operational state):
SELECT COUNT(*) FROM roles;      -- Expected: 15 canonical roles
SELECT COUNT(*) FROM settings;   -- Expected: at minimum 11 system settings
```

**Step 5 — If verified, proceed with production restoration (with Gate 5 authorization)**

```bash
# Drop or rename the corrupted production database:
# mysqladmin -u root -p drop dispensary_erp_rc12_production  (or rename)

# Restore the verified backup into the production database name:
node scripts/backup_encrypted.js --decrypt \
  --file /var/backups/dms/dms_backup_YYYY-MM-DD_HHMMSS.enc \
  --target dispensary_erp_rc12_production
```

**Step 6 — Restart the application**
```bash
pm2 start dms
pm2 status
```

**Step 7 — Document the recovery**

Record the following in the incident log:
- Date and time restoration was initiated
- Backup file used (filename + SHA-256)
- Authorized approver (Gate 5 sign-off)
- Tables verified, record counts verified
- Total recovery duration (target: within RTO)
- Technician name and signature

---

## 6. Off-Site Replication

> **Status: PREPARED — PENDING EXTERNAL RESOURCE**
> Off-site backup replication is architecturally prepared. Execution is pending selection of an authorized off-site backup provider and provisioning of credentials.

Configuration template: `deploy/offsite-backup.conf.example`

This file contains the structure for configuring:
- Off-site destination host/bucket
- Transfer credentials (to be populated post-provider selection)
- Transfer schedule (recommended: immediately after each nightly local backup)
- Encryption-at-rest confirmation (backups are already encrypted; transfer should additionally use TLS)

**When the off-site provider is confirmed:**
1. Copy `deploy/offsite-backup.conf.example` to `deploy/offsite-backup.conf`
2. Populate credentials (do not commit `offsite-backup.conf` to version control)
3. Test a manual transfer of a recent `.enc` file
4. Verify the file is accessible and decryptable from the off-site location using `DMS_BACKUP_KEY`
5. Enable the off-site transfer step in the nightly cron

---

## 7. Rollback Procedure

### 7.1 Application Code Rollback

The rollback script `deploy/rollback.sh` restores the **application code** to a previous release.

```bash
bash deploy/rollback.sh
```

**What rollback.sh does:**
- Stops the running PM2 process
- Replaces the current application directory with the previous release archive
- Restarts PM2

**What rollback.sh does NOT do:**
- It does **not** roll back the database schema or data
- Database changes made by the rolled-back version remain in place

> **Important:** If a data issue accompanies a code issue, the database must be restored separately using the backup restoration procedure in Section 5. Code rollback alone is insufficient for data recovery.

### 7.2 Combined Application + Database Rollback

If both code and data must be restored to a prior state:
1. Execute Section 5 restoration procedure first (database)
2. Execute `deploy/rollback.sh` after the database is verified
3. Confirm the application version is compatible with the restored database schema

---

## 8. Disaster Recovery Scenarios

### Scenario 1 — Application Server Failure

**Trigger:** The production server becomes unresponsive or is permanently lost.

**Response:**
1. Provision a new VPS (matching production specs per deployment checklist)
2. Run `deploy/install-ubuntu.sh` on the new server
3. Transfer the latest `.enc` backup file to the new server
4. Restore using the procedure in Section 5
5. Update DNS to point to the new server IP
6. Verify HTTPS certificate (reinstall via Let's Encrypt if required)
7. Test all critical workflows before announcing restoration

**Data exposure:** Maximum data loss = time since last nightly backup (RPO: 24 hours provisional).

---

### Scenario 2 — Database Corruption

**Trigger:** MySQL reports corruption, tables are inaccessible, or data is demonstrably incorrect.

**Response:**
1. Immediately stop the DMS application: `pm2 stop dms`
2. Preserve the corrupted database as a forensic snapshot:
   ```bash
   mysqldump -u root -p dispensary_erp_rc12_production > /tmp/corrupted_snapshot_$(date +%Y%m%d%H%M%S).sql
   ```
3. Identify the last clean backup (most recent `.enc` file prior to corruption onset)
4. Create a new MySQL instance or empty the production database (with Gate 5 authorization)
5. Follow Section 5 restoration procedure
6. Verify table and record counts
7. Restart application and confirm functionality

---

### Scenario 3 — Data Breach

**Trigger:** Unauthorized access to patient or financial data is confirmed or suspected.

**Response:**
1. **Immediately isolate the server** — disable external network access (firewall, disable NIC, or snapshot + destroy the VPS as appropriate)
2. Preserve all server logs for forensic analysis: `/var/log/nginx/`, `/var/log/mysql/`, `/var/log/dms/`
3. Notify appropriate authorities as required (data protection regulator, healthcare authority, law enforcement if applicable)
4. Notify affected patients in accordance with applicable data protection obligations
5. Engage a forensic security firm to determine breach scope and entry vector
6. Provision a clean replacement server (do not reuse the breached server until forensic sign-off)
7. Restore from the last **pre-breach** backup (the last clean `.enc` file before the breach window)
8. Conduct a security review before re-opening access
9. Document the incident fully

> **Note:** Data breach response has legal obligations. The client must have a data protection and incident response policy in place prior to go-live (Gate 4 — Security Acceptance).

---

### Scenario 4 — Accidental Data Deletion

**Trigger:** A user, administrator, or automated process has deleted records that should not have been deleted.

**Response:**
1. Stop the DMS application immediately to prevent further changes: `pm2 stop dms`
2. Identify the timestamp of the accidental deletion (from application logs or MySQL binary log)
3. Identify the most recent backup **before** the deletion event
4. Create an isolated database and restore the backup into it (Section 5, Steps 1–4)
5. Extract only the deleted records from the isolated database:
   ```sql
   -- Example: recover deleted patients
   SELECT * FROM dms_iso_recovery_YYYYMMDD.patients
   WHERE id NOT IN (SELECT id FROM dispensary_erp_rc12_production.patients);
   ```
6. Re-insert the recovered records into production with Gate 5 authorization
7. Verify data integrity (foreign keys, referential consistency)
8. Restart the application
9. Document the incident and the records recovered

---

## 9. Monitoring Backup Health

The following alerts must be configured on the production monitoring system before go-live:

| Alert Condition | Threshold | Severity | Action |
|---|---|---|---|
| Most recent backup file age | > 25 hours old | **CRITICAL** | Page on-call technician immediately |
| Backup file size | = 0 bytes | **CRITICAL** | Page on-call technician immediately |
| Decryption verification result | FAIL | **CRITICAL** | Page on-call technician immediately |
| Backup log entry missing | No log entry after 03:00 | **HIGH** | Notify administrator |
| Off-site transfer failure | Transfer error returned | **HIGH** | Notify administrator (once off-site is active) |

**Recommended monitoring implementation:**
- A cron job at 03:00 (one hour after backup) checks the most recent `.enc` file's mtime and size
- Sends an alert via configured SMTP or webhook if any condition fails
- Reference `deploy/health-check.sh` for the baseline health check script

---

## 10. Recovery Objectives

> **Status: PROVISIONAL — Pending Client Approval and Load Testing Verification**

| Objective | Target | Basis |
|---|---|---|
| **RPO** (Recovery Point Objective) | 24 hours | Last nightly backup |
| **RTO** (Recovery Time Objective) | 4 hours | Restore from encrypted backup to verified production |

These are **provisional targets** proposed by Blank Slate Technology Pvt. Ltd. based on the nightly backup schedule and estimated restoration time on recommended hardware. They must be:

1. **Reviewed and formally approved** by the client project sponsor
2. **Validated** by executing a timed restoration drill on the production or staging server
3. **Documented** in the signed Gate 4 (Security & Infrastructure) acceptance

If the client requires a tighter RPO (e.g., 1–4 hours), point-in-time recovery using MySQL binary logs must be configured — this is outside the current RC12 scope and would require a scope change.

---

## Document Control

| Field | Value |
|---|---|
| **Document ID** | DMS-BKP-REC-2026-012-RC12 |
| **Product** | Dispensary Management System |
| **Version** | RC12 |
| **Developer** | Blank Slate Technology Pvt. Ltd. |
| **Status** | Final — Pending Client Approval on Recovery Objectives |
| **Date** | 2026-11-29 |

---

*Blank Slate Technology Pvt. Ltd. — Confidential. For authorized personnel only.*

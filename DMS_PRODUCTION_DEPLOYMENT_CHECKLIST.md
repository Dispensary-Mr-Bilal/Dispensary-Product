# PRE-PRODUCTION RUNBOOK — NOT AUTHORIZED FOR EXECUTION

> [!WARNING]
> **PRE-PRODUCTION STAGING REFERENCE ONLY — NOT AUTHORIZED FOR EXECUTION**  
> This document is a technical runbook and pre-production staging reference for **Dispensary Management System (DMS)**.  
> Execution of production deployment commands against live environments is **STRICTLY PROHIBITED** until formal Client Acceptance Sign-Off has been executed and Gate 5 ("Authorization for Production Deployment") has been officially signed.

---

# DMS — PRODUCTION DEPLOYMENT CHECKLIST & RUNBOOK

**Document ID:** DMS-OPS-DEP-2026-002-RC2  
**System Name:** Dispensary Management System  
**System Short Name:** DMS  
**Applicable Baseline:** `dms-v1.0.0-rc.2`  
**Application Commit:** `495bd0c695d52b0fe7fe7fda1fe846890f4c6f01`  
**Preserved Prior Releases:** `dms-v1.0.0-rc.1` (`ed4e4706eff2309522c7e03d92939466aa44400b`), `dms-rbac-v1.0.0` (`4d265328cebe760aff408759f225f3051ae5e439`)  
**Revision Date:** November 27, 2026  
**Audience:** DevOps Engineers, Database Administrators, System Architects, Infrastructure Specialists  

---

## 1. System Architecture & Host Infrastructure

```mermaid
flowchart TD
    Client["Browser Workstation / Mobile Client"] -->|HTTPS :443 TLS 1.3| Nginx["Nginx Reverse Proxy & TLS Termination"]
    Nginx -->|HTTP :3000| PM2["PM2 Cluster Mode (Next.js Production Server)"]
    PM2 -->|Connection Pool: 15-25 Connections| MySQL[("MySQL 8.4 Server (dms_app_runtime - DML Only)")]
    BackupDaemon["Automated Backup Daemon"] -->|mysqldump via .my.cnf| LocalDump[("/var/backups/dispensary_erp")]
    LocalDump -->|Encrypted TLS Transfer| OffsiteVault[("Encrypted Offsite Storage Vault")]
```

### Verified Runtime Specifications
| Component | Verified Specification | Minimum Supported |
| :--- | :--- | :--- |
| **Operating System** | Windows Server 2022 / Ubuntu 22.04 LTS / Debian 12 | Linux Kernel 5.15+ / Windows 10/11 |
| **Runtime Engine** | Node.js `v22.14.0` | Node.js `v20.x LTS` or `v22.x LTS` |
| **Package Manager** | npm `11.7.0` | npm `10.x+` |
| **Database Server** | MySQL Server `8.4.11 LTS` | MySQL Server `8.0` / `8.4 LTS` |
| **Reverse Proxy** | Nginx `1.22+` with OpenSSL 3.0+ | Nginx `1.20+` |
| **Process Manager** | PM2 `5.3+` | PM2 `5.x+` |

---

## 2. Release Integrity Verification Pre-Checks

Before initiating any staging or deployment action, verify that the local Git repository strictly matches the approved release candidate baseline:

```bash
# 1. Verify working directory is clean
git status

# 2. Verify exact commit hash matches RC2 baseline
git rev-parse HEAD
# Output MUST exactly match: 495bd0c695d52b0fe7fe7fda1fe846890f4c6f01

# 3. Verify annotated release tag
git tag -v dms-v1.0.0-rc.2

# 4. Verify historical release tags remain intact and unchanged
git rev-parse dms-v1.0.0-rc.1^{commit}
# Output MUST match: ed4e4706eff2309522c7e03d92939466aa44400b
git rev-parse dms-rbac-v1.0.0^{commit}
# Output MUST match: 4d265328cebe760aff408759f225f3051ae5e439
```

---

## 3. Environment Configuration (`.env.production`)

Production configuration must be populated with production-specific values and secured with restrictive filesystem permissions (`chmod 600 .env.production` on Linux, or Windows NTFS inheritance disabled with SYSTEM and Application Administrator access only):

```env
# Application Runtime Configuration
NODE_ENV=production
PORT=3000
NEXT_PUBLIC_APP_NAME="Dispensary Management System"
NEXT_PUBLIC_APP_URL="https://<PRODUCTION_DOMAIN>"

# Database Connection Pool (Defined in src/lib/db.js)
MYSQL_HOST="<DB_HOST>"
MYSQL_PORT=3306
MYSQL_USER="dms_app_runtime"
MYSQL_PASSWORD="<STRONG_CRYPTOGRAPHIC_APPLICATION_PASSWORD>"
MYSQL_DATABASE="dispensary_erp"
MYSQL_SSL=false
MYSQL_CONNECTION_LIMIT=20

# JWT Authentication & Session Security (Defined in src/lib/security.js)
JWT_SECRET="<SECURE_RANDOM_64_CHAR_HEXADECIMAL_SECRET>"
JWT_EXPIRY="8h"

# Operational Audit Logging
AUDIT_LOG_ENABLED=true
```

> [!CAUTION]
> Never commit `.env`, `.env.local`, or `.env.production` to version control. These files are strictly excluded via `.gitignore`.

---

## 4. Least-Privilege Database User Identities

To prevent SQL injection escalation and enforce defense-in-depth, database privileges are segmented across five distinct identities:

### 4.1. Schema Provisioning DBA (`dms_schema_dba`)
Used strictly for initial database creation and approved schema migrations. Never used by the application runtime.
```sql
CREATE USER 'dms_schema_dba'@'localhost' IDENTIFIED BY '<STRONG_DBA_PASSWORD>';
GRANT CREATE, ALTER, INDEX, DROP, REFERENCES, SELECT, INSERT, UPDATE, DELETE ON dispensary_erp.* TO 'dms_schema_dba'@'localhost';
FLUSH PRIVILEGES;
```

### 4.2. Runtime Application User (`dms_app_runtime`)
Used exclusively by the Next.js production connection pool for day-to-day operations. Restricted to DML only.
```sql
CREATE USER 'dms_app_runtime'@'localhost' IDENTIFIED BY '<STRONG_APP_PASSWORD>';
-- DML ONLY: Zero DROP, ALTER, CREATE, GRANT, or SUPER privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON dispensary_erp.* TO 'dms_app_runtime'@'localhost';
FLUSH PRIVILEGES;
```

### 4.3. Backup Daemon User (`dms_backup_agent`)
Used by automated backup scripts to perform non-blocking logical dumps.
```sql
CREATE USER 'dms_backup_agent'@'localhost' IDENTIFIED BY '<STRONG_BACKUP_PASSWORD>';
GRANT SELECT, RELOAD, LOCK TABLES, SHOW VIEW, PROCESS, TRIGGER ON *.* TO 'dms_backup_agent'@'localhost';
FLUSH PRIVILEGES;
```

### 4.4. Disaster Recovery User (`dms_restore_agent`)
Used only during authorized disaster recovery procedures. Kept locked during normal operations.
```sql
CREATE USER 'dms_restore_agent'@'localhost' IDENTIFIED BY '<STRONG_RESTORE_PASSWORD>' ACCOUNT LOCK;
-- Unlocked by DBA only during emergency restoration
-- ALTER USER 'dms_restore_agent'@'localhost' ACCOUNT UNLOCK;
GRANT ALL PRIVILEGES ON dispensary_erp.* TO 'dms_restore_agent'@'localhost';
```

### 4.5. Isolated Test Sandbox User (`dms_test_sandbox`)
Used exclusively by automated CI/CD regression test suites on temporary sandbox databases.
```sql
CREATE USER 'dms_test_sandbox'@'localhost' IDENTIFIED BY '<STRONG_SANDBOX_PASSWORD>';
GRANT ALL PRIVILEGES ON `dispensary_erp_test_%`.* TO 'dms_test_sandbox'@'localhost';
FLUSH PRIVILEGES;
```

---

## 5. Step-by-Step Production Build & Deployment Runbook

### Step 1: Clone Repository & Checkout Approved Tag
```bash
git clone <GIT_REMOTE_URL> /opt/dispensary-erp
cd /opt/dispensary-erp
git checkout tags/dms-v1.0.0-rc.2
# Verify commit matches authoritative RC2 baseline:
git rev-parse HEAD
# Must output: 495bd0c695d52b0fe7fe7fda1fe846890f4c6f01
```

### Step 2: Install Dependencies & Verify Code Quality
```bash
# Install complete dependencies (including Tailwind, PostCSS, and build tools)
npm ci

# Execute ESLint verification
npm run lint
# Must report: 0 errors, 0 warnings
```

### Step 3: Compile Production Next.js Build
```bash
npm run build
# Must report: Compiled successfully with 27/27 static/dynamic route segments and zero errors
```

### Step 4: Optional Post-Build Production Pruning
```bash
# If running in a resource-constrained container, devDependencies may now be pruned:
# npm prune --omit=dev
```

### Step 5: Database Schema Initialization (Clean Slate)
```bash
# Option A (Recommended): Initialize database using credential-free clean client initialization artifact
mysql -u dms_schema_dba -p dispensary_erp < backups/dms_clean_client_initialization_rc3_1795724364462.sql

# Verify SHA-256 checksum of backup before restoration:
# SHA-256: 1d8d5071e1e217e61e6d46aa5f0baa118c023a22bf10becd011b4c77d24b977d
# Verified row count: 449 baseline rows across 5 populated tables, 48 empty operational tables.
# Contains: 0 users, 0 sessions, 0 login attempts, 0 audit logs.

# Option B: Initialize using evaluation baseline with retained initial administrator account
# mysql -u dms_schema_dba -p dispensary_erp < backups/dms_v1_0_0_rc1_final_clean_database_1795709697660.sql
# SHA-256: b9160371f948ad72863a416602d9bbc75ab18a700f4d96ef110316d40f4ca7cb
```

> [!CAUTION]
> **DO NOT RUN DEMO SEED SCRIPTS.**  
> Never execute `node scripts/seed_standard_master_catalogs.js` or any other fixture scripts in production. Master data must be created genuinely through the onboarding process.

### Step 6: Start & Daemonize via PM2 Cluster
Create `ecosystem.config.js`:
```javascript
module.exports = {
  apps: [{
    name: 'dispensary-erp',
    script: 'node_modules/next/dist/bin/next',
    args: 'start -p 3000',
    instances: 'max', // or fixed number e.g. 2
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    max_memory_restart: '1G',
    restart_delay: 3000
  }]
};
```
Execute daemon launch:
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## 6. First-Time Administrator Handover & Credential Rotation

1. **Initial Login**: Log into the application via `https://<PRODUCTION_DOMAIN>` using the initial setup administrator account.
2. **Immediate Password Rotation**:
   - Navigate to **Administration** $\rightarrow$ **Users**.
   - Select the SuperAdmin account.
   - Update password to an enterprise-grade cryptographic passphrase (minimum 16 characters including uppercase, lowercase, numbers, and symbols).
3. **Session Revocation**:
   - Rotate the `JWT_SECRET` in `.env.production` if any staging tokens were issued.
   - Restart the PM2 cluster (`pm2 restart dispensary-erp`) to immediately invalidate all pre-existing sessions.
4. **Audit Trail Confirmation**:
   - Navigate to **Administration** $\rightarrow$ **Audit Logs**.
   - Verify that the credential change event was captured with timestamp and originating IP.

---

## 7. Nginx Reverse Proxy with TLS 1.3 Termination

Configure `/etc/nginx/sites-available/dispensary-erp`:
```nginx
server {
    listen 80;
    server_name <PRODUCTION_DOMAIN>;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name <PRODUCTION_DOMAIN>;

    # SSL Certificates (Issued by recognized CA e.g. Let's Encrypt / DigiCert)
    ssl_certificate /etc/letsencrypt/live/<PRODUCTION_DOMAIN>/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/<PRODUCTION_DOMAIN>/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Enterprise Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Static Next.js Cache
    location /_next/static {
        proxy_pass http://127.0.0.1:3000;
        proxy_cache_valid 200 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Dynamic Application Proxy
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_connect_timeout 60s;
    }
}
```

---

## 8. Automated Production Backup Script

Store passwordless backup credentials in `/etc/mysql/backup.cnf` (**chmod 600**):
```ini
[client]
user=dms_backup_agent
password="<STRONG_BACKUP_PASSWORD>"
host=127.0.0.1
```

Create `/usr/local/bin/dms_backup.sh` (**chmod 700**):
```bash
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/var/backups/dispensary_erp"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
TEMP_DUMP="${BACKUP_DIR}/dms_backup_${TIMESTAMP}.sql.gz.tmp"
FINAL_DUMP="${BACKUP_DIR}/dms_backup_${TIMESTAMP}.sql.gz"
CHECKSUM_FILE="${FINAL_DUMP}.sha256"

mkdir -p "${BACKUP_DIR}"

# Step 1: Perform atomic logical dump
mysqldump --defaults-extra-file=/etc/mysql/backup.cnf \
  --single-transaction \
  --routines \
  --triggers \
  --quick \
  dispensary_erp | gzip > "${TEMP_DUMP}"

# Step 2: Validate dump is non-empty
if [ ! -s "${TEMP_DUMP}" ]; then
  echo "ERROR: Backup file is empty. Aborting promotion." >&2
  rm -f "${TEMP_DUMP}"
  exit 1
fi

# Step 3: Atomic promotion
mv "${TEMP_DUMP}" "${FINAL_DUMP}"

# Step 4: Compute SHA-256 Checksum
sha256sum "${FINAL_DUMP}" > "${CHECKSUM_FILE}"

# Step 5: Encrypted Offsite Transfer Placeholder
# Example: aws s3 cp "${FINAL_DUMP}" s3://<BACKUP_BUCKET>/dms/ --sse aws:kms
# Example: az storage blob upload --file "${FINAL_DUMP}" --container-name <BACKUP_CONTAINER>

# Step 6: Retention Rotation (Retain 30 daily copies locally)
find "${BACKUP_DIR}" -type f -name "*.sql.gz" -mtime +30 -delete
find "${BACKUP_DIR}" -type f -name "*.sha256" -mtime +30 -delete

echo "DMS Backup completed successfully: ${FINAL_DUMP}"
```

---

## 9. Comprehensive Rollback Runbook

If a critical issue occurs post-deployment, follow this controlled rollback procedure:

### 9.1. Pre-Rollback Impact Assessment
> [!CAUTION]
> **NEVER BLINDLY OVERWRITE A RUNNING DATABASE WITH AN OLD SNAPSHOT.**  
> If the system has been active, real patient registrations, doctor consultations, or billing transactions may have been recorded. Blindly restoring an older database dump will destroy active clinical and financial transactions.

1. **Assess Transaction Delta**: Check whether any operational records were created:
   ```sql
   SELECT COUNT(*) FROM patients;
   SELECT COUNT(*) FROM consultations;
   SELECT COUNT(*) FROM invoices;
   ```
2. **Mandatory Pre-Rollback Live Backup**: Take a snapshot of the current state before executing any changes:
   ```bash
   /usr/local/bin/dms_backup.sh
   ```

### 9.2. Codebase Rollback Procedure
If the issue is application code related:
```bash
cd /opt/dispensary-erp
# Checkout verified stable tag (e.g. dms-v1.0.0-rc.1)
git checkout tags/dms-v1.0.0-rc.1
npm ci
npm run build
pm2 restart dispensary-erp
```

---

## 10. Post-Deployment Verification & Smoke Tests

Verify deployment using safe, read-only HTTP checks with strict certificate validation (do **NOT** use `-k`):

1. **Verify Root Page Serves Securely**:
   ```bash
   curl -I https://<PRODUCTION_DOMAIN>
   # Expect: HTTP/2 200 or HTTP/1.1 200 OK
   ```

2. **Verify Unauthenticated Security Rejection**:
   ```bash
   curl -I https://<PRODUCTION_DOMAIN>/api/auth/me
   # Expect: HTTP/2 401 Unauthorized
   ```

3. **Verify Static Next.js Bundles**:
   ```bash
   curl -I https://<PRODUCTION_DOMAIN>/_next/static/...
   # Expect: HTTP/2 200 OK with Cache-Control headers
   ```

---

## 11. 12-Stage Onboarding Sequence

```mermaid
flowchart TD
    S1["Stage 1: Infrastructure & Host Provisioning"] --> S2["Stage 2: Database Provisioning & DB Roles"]
    S2 --> S3["Stage 3: Clean Schema Restoration"]
    S3 --> S4["Stage 4: App Build & PM2 Daemonization"]
    S4 --> S5["Stage 5: TLS Termination & Reverse Proxy"]
    S5 --> S6["Stage 6: SuperAdmin Handover & Rotation"]
    S6 --> S7["Stage 7: Facility & Department Setup"]
    S7 --> S8["Stage 8: Canonical Role Staff Provisioning"]
    S8 --> S9["Stage 9: Clinical Master Catalogs (Tariffs & Tests)"]
    S9 --> S10["Stage 10: Formulary & Stock Inward (FEFO)"]
    S10 --> S11["Stage 11: POS Counters & Shift Allocation"]
    S11 --> S12["Stage 12: Dry-Run Pilot & Production Go-Live"]
```

---

## 12. Outstanding Pre-Production Requirements Register

Before production deployment is authorized, the client organization and deployment team must confirm the following prerequisites:

| # | Prerequisite Item | Status | Assigned Owner | Sign-Off Date |
| :-: | :--- | :-: | :--- | :--- |
| 1 | Production Server Infrastructure Provisioned (CPU/RAM/SSD) | `[ ] PENDING` | Client IT Infrastructure | |
| 2 | Static Public IP & DNS Records (`<PRODUCTION_DOMAIN>`) Configured | `[ ] PENDING` | Network Administrator | |
| 3 | Commercial SSL/TLS Certificate Issued & Validated | `[ ] PENDING` | Security Specialist | |
| 4 | Enterprise MySQL 8.4 LTS Server Installed & Hardened | `[ ] PENDING` | Lead DBA | |
| 5 | Automated Daily Offsite Backup Destination Configured | `[ ] PENDING` | DevOps Engineer | |
| 6 | SuperAdmin Initial Credentials Securely Delivered to Client Executive | `[ ] PENDING` | Release Manager | |
| 7 | Client Master Data Templates Populated (Doctors, Staff, Tests, Formulary) | `[ ] PENDING` | Hospital Administrator | |
| 8 | Formal Acceptance Gates 1 through 4 Signed by Authorized Stakeholders | `[ ] PENDING` | Client Project Sponsor | |
| 9 | Gate 5 ("Authorization for Production Deployment") Formally Signed | `[ ] PENDING` | Client Executive Lead | |

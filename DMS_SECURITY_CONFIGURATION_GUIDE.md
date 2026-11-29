# DMS — Production Security Configuration Guide

**Document ID:** DMS-SEC-CFG-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727` (Post-tag docs: `6b9f627`)
**Revision Date:** November 29, 2026

---

## 1. Authentication & Session Security
- **JWT Secret:** Minimum 64-character hex string (`openssl rand -hex 32`) in `.env.production`.
- **Password Hashing:** `bcryptjs` (`^2.4.3`) with `12` salt rounds (`bcrypt.genSalt(12)` in `src/lib/auth.js`).
- **Session Cookies:** `HTTP-only`, `SameSite=Strict`, `Secure` flag enforced in production over HTTPS. Session JWT expiration is `24h` (`setExpirationTime('24h')` in `src/lib/auth.js`).
- **Password Recovery:** `ALLOW_DEV_RESET_TOKEN=false` is enforced in production by `src/app/api/auth/forgot-password/route.js`. Tokens are single-use, time-limited, and invalidate active sessions upon reset.

## 2. First-Time Setup Security (`/setup`)
- Protected by mandatory `SETUP_SECRET` (`INITIAL_SETUP_TOKEN` alias).
- Rate-limited and mutex-protected so concurrent requests cannot create multiple SuperAdmins.
- Atomically creates exactly one initial SuperAdmin, then permanently locks (`HTTP 403`).

## 3. Database Security (MySQL 8.x)
- Bind MySQL strictly to `127.0.0.1` (`bind-address = 127.0.0.1` in `mysqld.cnf`); never expose port `3306` publicly.
- Run DMS using a least-privilege runtime account (`dms_app_runtime`), never `root`:
  ```sql
  CREATE USER 'dms_app_runtime'@'127.0.0.1' IDENTIFIED BY '<STRONG_RANDOM_PASSWORD>';
  GRANT SELECT, INSERT, UPDATE, DELETE ON dms_production.* TO 'dms_app_runtime'@'127.0.0.1';
  FLUSH PRIVILEGES;
  ```
- All SQL queries use parameterized statements via `mysql2/promise`.

## 4. SMTP Security
- In `NODE_ENV=production`, `src/lib/mailer.js` enforces `rejectUnauthorized: true` (mandatory TLS certificate validation). Plaintext fallback and self-signed TLS bypass are prohibited.

## 5. Firewall (UFW) & SSH Hardening
```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp   # Restrict to known admin IPs where possible
ufw allow 80/tcp   # HTTP (redirected to HTTPS by Nginx)
ufw allow 443/tcp  # HTTPS
ufw enable
```
- SSH (`/etc/ssh/sshd_config`): `PermitRootLogin no`, `PasswordAuthentication no` (SSH keys only). Run DMS under a non-root service account.

## 6. Nginx Reverse Proxy & Security Headers
Verified in `deploy/nginx-dms.conf`:
- TLS 1.3 (`TLSv1.2`/`TLSv1.3` modern cipher suite), HTTP-to-HTTPS redirect, HSTS (`max-age=63072000`).
- Security headers: `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, strict `Content-Security-Policy`.
- Rate limiting on `/api/auth` and `/api/setup`; request body cap (`client_max_body_size 2m`).
- Trusted `X-Real-IP` / `X-Forwarded-For` headers (`TRUST_PROXY=true`).

## 7. Environment & Backup Key Security
- Restrict `.env.production` to `chmod 600` owned by the service account. Never commit `.env.production` or secrets to Git.
- Store `DMS_BACKUP_KEY` (64-char hex AES-256-GCM key) separately from backup files in a KMS/vault.

## 8. RBAC & Data Privacy Controls
- 15 canonical roles x 400 permission records enforced server-side.
- `finance:can_approve` required for tax activation and reconciliation N/A approvals.
- Immutable `audit_logs` record sensitive operations with secret redaction.

## 9. Authorized Penetration Testing Scope
**Status:** `PREPARED — PENDING CLIENT AUTHORIZATION` (to be executed in an isolated staging environment prior to go-live):
- Authentication & session-fixation testing; JWT tampering checks.
- RBAC boundary & privilege-escalation testing across all 69 API routes (167 methods).
- SQL injection & input validation fuzzing.
- Rate-limiting verification on `/api/auth/*` and `/api/setup`.
- Cross-branch access restriction verification.

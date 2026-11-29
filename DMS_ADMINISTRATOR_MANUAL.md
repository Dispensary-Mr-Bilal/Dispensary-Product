# DMS — Administrator Manual

**Document ID:** DMS-ADM-2026-012-RC12
**Application:** Dispensary Management System (DMS) v1.0.0-rc.12
**Developer:** Blank Slate Technology Pvt. Ltd.
**Authoritative Commit:** `5cc26ffd15ec38886e3ad19ea97547918954a727` (Post-tag docs: `6b9f627`)
**Revision Date:** November 29, 2026

---

## Part 1 — First-Time Setup (`/setup`)

1. **Prerequisites:**
   - Application installed and running under PM2/Nginx with HTTPS active.
   - `.env.production` configured (`chmod 600`) with a strong `SETUP_SECRET` (64-char hex).
   - Clean RC12 SQL artifact (`backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql`) restored to `dms_production` (0 users).
2. **Initialize Root SuperAdmin:**
   - Navigate to `https://<your-domain>/setup`.
   - Enter the `SETUP_SECRET` token (transferred securely out-of-band by the technical team).
   - Enter the authorized client SuperAdmin's full name, username, email, and strong password.
   - Submit. The creation is atomic and protected by mutex + rate limiting.
3. **Permanent Lockout:**
   - Once the first SuperAdmin exists, `/setup` and `POST /api/setup` permanently lock (`HTTP 403`).

---

## Part 2 — Organization & Branch Configuration

1. Log in as `SuperAdmin` or `Admin`.
2. Navigate to **Settings > Organization**:
   - Configure facility legal name, address, phone, email, and branding.
   - Verify base currency is `PKR / Rs.`.
3. Navigate to **Settings > Branches**:
   - Verify or update the primary structural branch seeded by the RC12 artifact.
   - Add additional branches only if multi-branch operations are authorized.

---

## Part 3 — User Management

1. Navigate to **Settings > Users**.
2. Click **New User**, provide full name, unique username, valid email (required for password recovery), and assign one of the **15 canonical roles**.
3. **Deactivation vs. Deletion:** Never delete users who have created clinical, billing, or financial records. Always use **Deactivate** (`is_active = 0`) to preserve referential integrity and audit history.
4. **Password Reset:** Users can self-reset via `/forgot-password` (delivers single-use time-limited token via production TLS SMTP).

---

## Part 4 — Role & Permission Management

1. Navigate to **Settings > Roles**.
2. DMS enforces **400 permission records** across **15 canonical roles** and **14 modules** (`dashboard`, `patients`, `appointments`, `clinical`, `laboratory`, `pharmacy`, `billing`, `finance`, `hr`, `inventory`, `procurement`, `ipd`, `settings`, `audit`).
3. Each permission has 5 granular flags: `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`.
4. **Strict Separation of Duties:**
   - `finance:can_approve` is reserved for `Accountant` and `SuperAdmin` (required for tax activation and reconciliation N/A approvals).
   - `LabVerifier` (and `SuperAdmin` / `Pathologist`) verify and release lab reports (`laboratory:VCEA`); `LabAdmin` (`laboratory:VCE`) manages catalog, orders, and results but does NOT hold `can_approve`; `LabTechnician` (`laboratory:VCE`) cannot verify/release reports.
   - `Auditor` is strictly read-only across all permitted modules.
5. Modifying role permissions requires `SuperAdmin` access and is logged in `audit_logs`.

---

## Part 5 — System Settings & Audit Logs

1. **System Settings (`Settings > System`):** Manage the 11 neutral configuration settings seeded in RC12.
2. **Audit Logs (`Settings > Audit`):** View immutable audit records covering logins, failed auth attempts, user/role changes, setup completion, tax activation, reconciliation approvals/revocations, and journal reversals.

---

## Part 6 — Routine Administration Tasks

- **Daily:** Review Audit Logs for failed login spikes or unauthorized `403` attempts; confirm automated nightly backup succeeded (`/var/backups/dms/`).
- **Weekly:** Review active user accounts against current staff roster; verify disk space (`df -h`) and PM2 process health (`pm2 status`).
- **Monthly:** Audit role permissions; verify SSL certificate expiry (`certbot certificates`); test backup decryption into an isolated database.

---

## Part 7 — Security Responsibilities

- Never share `SuperAdmin` or `Admin` credentials.
- Deactivate staff accounts immediately upon termination or role transfer.
- Keep `.env.production` restricted to `chmod 600` and never expose `JWT_SECRET`, `SETUP_SECRET`, `MYSQL_PASSWORD`, `SMTP_PASS`, or `DMS_BACKUP_KEY`.
- If `JWT_SECRET` is rotated during an annual security review, restart the PM2 process (`pm2 restart dms`) — all active sessions will be invalidated and users must re-login.

---

## Part 8 — Troubleshooting

| Symptom | Likely Cause | Resolution |
|:--------|:-------------|:-----------|
| `HTTP 502 Bad Gateway` | PM2 app stopped or crashed | Run `pm2 status` and `pm2 logs dms`; restart with `pm2 restart dms` |
| `HTTP 500` on `/api/*` | MySQL service down or wrong DB credentials | Check `sudo systemctl status mysql` and `.env.production` `MYSQL_*` vars |
| Password reset email fails | SMTP credentials/TLS issue | Verify `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and TLS cert (`NODE_ENV=production` requires valid TLS) |
| `/setup` returns `403` | System already initialized | Expected security behavior once 1st user exists; use `/login` |
| Logs location | — | App logs: `pm2 logs dms` & `/var/log/dms/`; Nginx: `/var/log/nginx/` |

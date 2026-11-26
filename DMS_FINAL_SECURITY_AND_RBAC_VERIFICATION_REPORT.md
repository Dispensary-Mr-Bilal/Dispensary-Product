# DMS — FINAL RBAC & APPLICATION SECURITY AUDIT REPORT

**Project Name:** DMS — Dispensary Management System
**Document Code:** DMS-DOC-SECURITY-RBAC-2026-FINAL
**Classification:** `DMS — CLEAN CLIENT-NEUTRAL RELEASE CANDIDATE READY FOR AUTHORIZED CLIENT ONBOARDING`
**Frozen Baseline Commit:** `4d265328cebe760aff408759f225f3051ae5e439` (`dms-rbac-v1.0.0`)
**Canonical Roles:** 15 Approved Roles | Protected Modules: 16 Modules
**Authoritative RBAC Rules:** Exactly 400 Database Permission Records
**Automated RBAC Test Suite:** 81 / 81 Unit/Logic Assertions Passed | 18 / 18 Live HTTP API Assertions Passed

---

## 1. Executive Summary

This report certifies that the server-authoritative Role-Based Access Control (RBAC) architecture of the **DMS — Dispensary Management System** has been fully verified and preserved against the frozen baseline established at commit `4d265328cebe760aff408759f225f3051ae5e439` (`dms-rbac-v1.0.0`).

Least-privilege enforcement, healthcare clinical separation of duties, universal deletion prohibitions, session invalidation, and rate limiting remain intact across all 15 canonical roles and 16 functional modules.

---

## 2. Approved Canonical System Roles (15 Roles)

```
 1. SuperAdmin         - System infrastructure, security audit trails, master configuration
 2. Admin              - Operational administration, staff management, facility catalogs
 3. Accountant         - General ledger, financial vouchers, expense management, fiscal reports
 4. Pharmacist         - Prescription dispensing, pharmacy stock, medicine batches
 5. LabTechnician      - Diagnostic specimen intake, test execution, result entry
 6. LabAdmin           - Laboratory operations, equipment catalog, diagnostic oversight
 7. Doctor             - Clinical consultations, electronic prescriptions, medical notes
 8. Receptionist       - Patient registration, appointment scheduling, queue management
 9. Nurse              - Patient vitals intake, triage, nursing care, clinical observation
10. InventoryManager   - Central stores, stock requisitions, procurement GRN, vendors
11. HRManager          - Employee profiles, designations, departments, payroll, attendance
12. Cashier            - Point-of-sale billing, payment receipts, shift reconciliation
13. MedicalDirector    - Clinical governance, medical compliance, protocol approvals
14. Auditor            - Strict read-only inspection across all modules and audit trails
15. LabVerifier        - Diagnostic test authorization, pathology result verification and release
```

---

## 3. Healthcare Clinical Separation of Duties

In strict adherence to medical information governance standards:
1. **Clinical Prescription & Consultation Signing:**
   SuperAdmin and Admin **cannot** certify clinical consultation notes or issue e-prescriptions. Clinical signing is strictly guarded in `src/lib/authorization.js`:
   ```javascript
   const CLINICAL_ROLES = ['Doctor', 'MedicalDirector'];
   ```
2. **Laboratory Verification & Result Release:**
   SuperAdmin, Admin, and Doctor **cannot** verify or release diagnostic laboratory reports. Diagnostic verification is strictly restricted in `src/lib/authorization.js`:
   ```javascript
   const LAB_VERIFIER_ROLES = ['LabVerifier']; // Pathologist aliases to LabVerifier
   ```
3. **Auditor Read-Only Lockout:**
   The `Auditor` role is strictly restricted to `view` and `read` operations. All mutate attempts (`create`, `edit`, `delete`, `approve`) return HTTP 403 Forbidden.
4. **Universal Deletion Safeguards:**
   Permanent deletion of security audit logs (`audit_logs`), posted financial records (`journal_entries`, `journal_entry_lines`), and signed clinical consultation notes (`consultations`) is prohibited for **all roles**, including SuperAdmin.

---

## 4. Secure First-Time Setup & Session Management

- **Zero-User Detection:** `GET /api/setup` returns `{ "needsSetup": true }` only when zero users exist in `users`.
- **First-Time SuperAdmin Registration:** `POST /api/setup` creates initial SuperAdmin using bcrypt (12 salt rounds) inside a database transaction with `FOR UPDATE` row locking, preventing concurrent duplicate administrator creation.
- **Permanent Lockout:** Once initialized, `GET /api/setup` returns `{ "needsSetup": false }` and all `POST /api/setup` requests return **HTTP 403 Forbidden**.
- **Public Signup Blocked:** No `/api/auth/signup` endpoint exists; `/signup` frontend route redirects to `/login`.
- **Session Revocation:** Password resets invalidate all active session tokens in `user_sessions`.

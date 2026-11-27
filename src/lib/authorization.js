// Enterprise Dispensary ERP Server-Authoritative RBAC Engine
import { query } from './db';
import { getSessionUser } from './auth';
import {
  PRIMARY_ROLES,
  SYSTEM_MODULES,
  ROLE_ALIASES,
  CLINICAL_ROLES,
  LAB_VERIFIER_ROLES,
  EXPORT_PERMITTED_ROLES,
  PRINT_PERMITTED_ROLES,
  normalizeRole,
  isRoleAuthorizedForRoute
} from './permissions-config';

export {
  PRIMARY_ROLES,
  SYSTEM_MODULES,
  ROLE_ALIASES,
  CLINICAL_ROLES,
  LAB_VERIFIER_ROLES,
  EXPORT_PERMITTED_ROLES,
  PRINT_PERMITTED_ROLES,
  normalizeRole,
  isRoleAuthorizedForRoute
};

/**
 * Server-authoritative authorization check for a module and action
 * @param {string} module - Target module (e.g., 'patients', 'billing', 'pharmacy', 'finance')
 * @param {string} action - 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'submit' | 'verify' | 'finalize' | 'sign' | 'release' | 'print' | 'export'
 * @returns {Promise<{ authorized: boolean, user: object | null, status: number, reason?: string }>}
 */
export async function authorize(module, action) {
  const user = await getSessionUser();
  if (!user) {
    return { authorized: false, user: null, status: 401, reason: 'Unauthenticated session. Please sign in.' };
  }

  const actionKey = String(action || '').toLowerCase().trim();
  const normRole = normalizeRole(user.role);

  // 1. Separate Operation-Level Export Authorization (Section 18 - Decoupled from can_view)
  if (actionKey === 'export') {
    const allowedExportRoles = EXPORT_PERMITTED_ROLES[module];
    if (!allowedExportRoles || !allowedExportRoles.includes(normRole)) {
      return {
        authorized: false,
        user,
        status: 403,
        reason: `Unauthorized: Role '${user.role}' lacks explicit export authorization on module '${module}'`
      };
    }
  }

  // 2. Separate Operation-Level Print Authorization (Section 18 - Decoupled from can_view)
  if (actionKey === 'print') {
    const allowedPrintRoles = PRINT_PERMITTED_ROLES[module];
    if (!allowedPrintRoles || !allowedPrintRoles.includes(normRole)) {
      return {
        authorized: false,
        user,
        status: 403,
        reason: `Unauthorized: Role '${user.role}' lacks explicit print authorization on module '${module}'`
      };
    }
  }

  // 3. Universal Deletion Protections (applies to ALL roles including SuperAdmin)
  if (actionKey === 'delete') {
    if (module === 'audit' || module === 'audit_logs') {
      return {
        authorized: false,
        user,
        status: 403,
        reason: 'Unauthorized: Permanent deletion of audit logs is strictly prohibited.'
      };
    }
    if (module === 'finance') {
      return {
        authorized: false,
        user,
        status: 403,
        reason: 'Unauthorized: Permanent deletion of posted financial records and journals is strictly prohibited.'
      };
    }
    if (module === 'consultations') {
      return {
        authorized: false,
        user,
        status: 403,
        reason: 'Unauthorized: Permanent deletion of signed clinical consultation records is strictly prohibited.'
      };
    }
  }

  // 4. Clinical Signing & Consultation Finalization Guard
  // Prescription signing & finalization strictly requires licensed physician credentials (Doctor or MedicalDirector)
  const isClinicalSignAction = ['sign', 'clinical_sign', 'finalize'].includes(actionKey);
  if (module === 'consultations' && isClinicalSignAction) {
    if (!CLINICAL_ROLES.includes(normRole)) {
      return {
        authorized: false,
        user,
        status: 403,
        reason: `Unauthorized: Clinical signing requires licensed physician credentials (Doctor or MedicalDirector). Role '${user.role}' cannot sign prescriptions or finalize clinical encounters.`
      };
    }
  }

  // 5. Laboratory Result Verification & Release Guard
  // Only authorized Pathologists / LabVerifiers can verify lab results or release diagnostic reports
  const isLabVerifyAction = ['verify', 'release', 'lab_verify', 'lab_release'].includes(actionKey);
  if (module === 'laboratory' && isLabVerifyAction) {
    if (!LAB_VERIFIER_ROLES.includes(normRole)) {
      return {
        authorized: false,
        user,
        status: 403,
        reason: `Unauthorized: Laboratory result verification and report release requires authorized LabVerifier credentials. Role '${user.role}' is not authorized.`
      };
    }
  }

  // 6. SuperAdmin Global Administrative Authority
  // After clinical privilege and universal deletion checks, SuperAdmin retains complete administrative authority
  if (normRole === 'SuperAdmin') {
    return { authorized: true, user, status: 200 };
  }

  // 7. Auditor Strict Read-Only Lockout
  if (normRole === 'Auditor') {
    if (actionKey !== 'view' && actionKey !== 'read') {
      return {
        authorized: false,
        user,
        status: 403,
        reason: `Unauthorized: Auditor role is strictly read-only and cannot perform '${action}' operations.`
      };
    }
  }

  // 8. Column Mapper for Database Permission Lookup
  const columnMap = {
    view: 'can_view',
    read: 'can_view',
    print: 'can_view',
    export: 'can_view',
    create: 'can_create',
    submit: 'can_create',
    edit: 'can_edit',
    update: 'can_edit',
    delete: 'can_delete',
    approve: 'can_approve',
    reject: 'can_approve',
    verify: 'can_approve',
    finalize: 'can_approve',
    release: 'can_approve',
    manage: 'can_edit',
  };

  const col = columnMap[actionKey];

  if (!col) {
    return {
      authorized: false,
      user,
      status: 403,
      reason: `Unauthorized: Invalid or unsupported authorization action '${action}'. Permitted actions: view, create, edit, delete, approve, submit, verify, finalize, print, export`
    };
  }

  try {
    const rows = await query(
      `SELECT ${col} as allowed
       FROM role_permissions
       WHERE (role = ? OR role = ?) AND module = ?
       LIMIT 1`,
      [user.role, normRole, module]
    );

    if (rows && rows.length > 0 && rows[0].allowed === 1) {
      return { authorized: true, user, status: 200 };
    }

    return {
      authorized: false,
      user,
      status: 403,
      reason: `Unauthorized: Role '${user.role}' lacks '${action}' permission on module '${module}'`
    };
  } catch (err) {
    console.error('Authorization query error:', err);
    return { authorized: false, user, status: 500, reason: 'Server authorization check failure' };
  }
}

/**
 * Get all effective module permissions for a given role from MySQL
 */
export async function getRolePermissions(role) {
  const normRole = normalizeRole(role);
  if (normRole === 'SuperAdmin') {
    return SYSTEM_MODULES.map(m => ({
      module: m,
      can_view: 1,
      can_create: 1,
      can_edit: 1,
      can_delete: 1,
      can_approve: 1,
    }));
  }

  const rows = await query(
    `SELECT module,
            MAX(can_view) as can_view,
            MAX(can_create) as can_create,
            MAX(can_edit) as can_edit,
            MAX(can_delete) as can_delete,
            MAX(can_approve) as can_approve
     FROM role_permissions
     WHERE role = ? OR role = ?
     GROUP BY module
     ORDER BY module ASC`,
    [role, normRole]
  );

  return rows || [];
}

// Enterprise Dispensary ERP Server-Authoritative RBAC Engine
import { query } from './db';
import { getSessionUser } from './auth';

export const PRIMARY_ROLES = [
  'SuperAdmin',
  'Admin',
  'Accountant',
  'Pharmacist',
  'Laboratory',
  'Doctor',
  'Receptionist',
  'Cashier',
  'StoreOfficer',
  'LabTechnician',
  'Pathologist'
];

export const SYSTEM_MODULES = [
  'administration', 'appointments', 'assets', 'billing',
  'consultations', 'crm', 'doctors', 'finance',
  'hr', 'laboratory', 'operations', 'patients',
  'pharmacy', 'procurement', 'reception', 'reports'
];

/**
 * Server-authoritative authorization check for a module and action
 * @param {string} module - Target module (e.g., 'patients', 'billing', 'pharmacy', 'finance')
 * @param {string} action - 'view' | 'create' | 'edit' | 'delete' | 'approve'
 * @returns {Promise<{ authorized: boolean, user: object | null, reason?: string }>}
 */
export async function authorize(module, action) {
  const user = await getSessionUser();
  if (!user) {
    return { authorized: false, user: null, status: 401, reason: 'Unauthenticated session. Please sign in.' };
  }

  const columnMap = {
    view: 'can_view',
    create: 'can_create',
    edit: 'can_edit',
    delete: 'can_delete',
    approve: 'can_approve',
  };

  if (!action || !columnMap[action]) {
    return {
      authorized: false,
      user,
      status: 403,
      reason: `Unauthorized: Invalid or missing authorization action '${action}'. Permitted actions: view, create, edit, delete, approve`
    };
  }

  // SuperAdmin has full wildcard administrative authority across all modules
  if (user.role === 'SuperAdmin') {
    return { authorized: true, user, status: 200 };
  }

  const col = columnMap[action];

  try {
    const rows = await query(
      `SELECT ${col} as allowed
       FROM role_permissions
       WHERE role = ? AND module = ?
       LIMIT 1`,
      [user.role, module]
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
  if (role === 'SuperAdmin') {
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
    `SELECT module, can_view, can_create, can_edit, can_delete, can_approve
     FROM role_permissions
     WHERE role = ?
     ORDER BY module ASC`,
    [role]
  );

  return rows || [];
}

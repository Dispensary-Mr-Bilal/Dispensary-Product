// Administration Roles & Permissions Matrix API Route Handler
import { query } from '@/lib/db';
import { authorize, SYSTEM_MODULES, PRIMARY_ROLES, normalizeRole } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const rolesRows = await query(`SELECT * FROM roles ORDER BY id ASC`);

    // Authoritative canonical primary roles from database `roles` table (15 canonical roles)
    const allRoles = rolesRows && rolesRows.length > 0 ? rolesRows.map((r) => r.name) : PRIMARY_ROLES;

    const permissions = await query(
      `SELECT id, role, module, can_view, can_create, can_edit, can_delete, can_approve
       FROM role_permissions
       ORDER BY role ASC, module ASC`
    );

    return apiSuccess({
      roles: allRoles,
      roleDetails: rolesRows,
      modules: SYSTEM_MODULES,
      permissions,
    });
  } catch (err) {
    console.error('Role permissions GET error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  // Security rule: Only SuperAdmin can customize the RBAC permission matrix
  if (normalizeRole(user.role) !== 'SuperAdmin') {
    return apiError('Only an authorized SuperAdmin can modify the role permission matrix', 403);
  }

  try {
    const body = await request.json();
    const { role, module, can_view, can_create, can_edit, can_delete, can_approve } = body;

    if (!role || !module) {
      return apiError('Role and module are required', 400);
    }

    // SuperAdmin always retains full wildcard access
    if (role === 'SuperAdmin') {
      return apiError('SuperAdmin permissions cannot be restricted', 400);
    }

    const rolesToSync = Array.from(new Set([role, normalizeRole(role)].filter(Boolean)));
    for (const rName of rolesToSync) {
      await query(
        `INSERT INTO role_permissions (role, module, can_view, can_create, can_edit, can_delete, can_approve)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           can_view = VALUES(can_view),
           can_create = VALUES(can_create),
           can_edit = VALUES(can_edit),
           can_delete = VALUES(can_delete),
           can_approve = VALUES(can_approve)`,
        [
          rName,
          module,
          can_view ? 1 : 0,
          can_create ? 1 : 0,
          can_edit ? 1 : 0,
          can_delete ? 1 : 0,
          can_approve ? 1 : 0,
        ]
      );
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PERMISSION_MATRIX_UPDATED',
      module: 'administration',
      recordId: null,
      details: { role, module, can_view, can_create, can_edit, can_delete, can_approve },
    });

    return apiSuccess(null, 'Permissions updated successfully');
  } catch (err) {
    console.error('Role permissions PATCH error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('administration', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  if (normalizeRole(user.role) !== 'SuperAdmin') {
    return apiError('Only an authorized SuperAdmin can remove role permissions', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const role = (searchParams.get('role') || '').trim();
    const targetModule = (searchParams.get('module') || '').trim();

    if (!role || !targetModule) {
      return apiError('Role and module are required', 400);
    }
    if (normalizeRole(role) === 'SuperAdmin') {
      return apiError('SuperAdmin permissions cannot be removed', 400);
    }

    const rolesToClear = Array.from(new Set([role, normalizeRole(role)].filter(Boolean)));
    for (const rName of rolesToClear) {
      await query(
        `UPDATE role_permissions
         SET can_view = 0, can_create = 0, can_edit = 0, can_delete = 0, can_approve = 0
         WHERE role = ? AND module = ?`,
        [rName, targetModule]
      );
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'PERMISSION_MATRIX_REMOVED',
      module: 'administration',
      details: { role, module: targetModule },
    });

    return apiSuccess(null, `Permissions cleared for ${role} on ${targetModule}`);
  } catch (err) {
    return apiError(err.message, err.status || 500);
  }
}

// Administration Users Management API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole, ROLE_ALIASES } from '@/lib/permissions-config';
import { hashPassword } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const role = searchParams.get('role');
  const status = searchParams.get('status');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (role) {
      whereClause += ` AND u.role = ?`;
      params.push(role);
    }
    if (status) {
      whereClause += ` AND u.status = ?`;
      params.push(status);
    }
    if (search) {
      whereClause += ` AND (u.username LIKE ? OR u.email LIKE ? OR u.full_name LIKE ? OR u.phone LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    let total = null;
    if (isPaginated) {
      const [countRows] = await query(
        `SELECT COUNT(*) as total FROM users u ${whereClause}`,
        params
      );
      total = countRows?.total || 0;
    }

    let sql = `
      SELECT u.id, u.username, u.email, u.full_name, u.role, u.phone, u.status,
             u.employee_id, u.designation_id, u.department_id, u.branch_id,
             u.last_login, u.created_at, u.failed_logins, u.locked_until,
             d.name as designation_name,
             dept.name as department_name,
             b.name as branch_name
      FROM users u
      LEFT JOIN designations d ON u.designation_id = d.id
      LEFT JOIN departments dept ON u.department_id = dept.id
      LEFT JOIN branches b ON u.branch_id = b.id
      ${whereClause}
      ORDER BY u.id ASC
    `;

    const dataParams = [...params];
    if (isPaginated) {
      sql += ` LIMIT ? OFFSET ?`;
      dataParams.push(limit, offset);
    }

    const users = await query(sql, dataParams);
    return apiSuccess(users, 'Success', 200, isPaginated ? buildMeta(total) : null);
  } catch (err) {
    console.error('Users GET error:', err);
    return apiError(err.message, err.status || 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'create');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const {
      username, email, password, full_name, role, phone,
      employee_id, designation_id, department_id, branch_id, status
    } = body;

    const cleanUsername = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanFullName = (full_name || '').trim();

    if (!cleanUsername || !cleanEmail || !password || !cleanFullName || !role) {
      return apiError('Full Name, Username, Email, Role and Password are required', 400);
    }

    const isValidRole = Boolean(ROLE_ALIASES[role] || ROLE_ALIASES[String(role).toUpperCase()]);
    if (!isValidRole) {
      return apiError(`Invalid role "${role}". Please select a valid ERP system role.`, 400);
    }

    if (password.length < 8) {
      return apiError('Password must be at least 8 characters long', 400);
    }

    // Role protection rule: Only SuperAdmin can assign the SuperAdmin role
    if (normalizeRole(role) === 'SuperAdmin' && normalizeRole(user.role) !== 'SuperAdmin') {
      return apiError('Only an authorized SuperAdmin can create another SuperAdmin account', 403);
    }

    // Section 14: HR Manager cannot assign privileged roles (Admin or SuperAdmin)
    if (normalizeRole(user.role) === 'HRManager' && ['SuperAdmin', 'Admin'].includes(normalizeRole(role))) {
      return apiError('Access forbidden: HR Managers cannot assign privileged Admin or SuperAdmin roles', 403);
    }

    // Check unique username and email
    const existing = await query(
      `SELECT id FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1`,
      [cleanUsername, cleanEmail]
    );
    if (existing && existing.length > 0) {
      return apiError('A user with that username or email already exists', 400);
    }

    if (employee_id) {
      const empExisting = await query(
        `SELECT id FROM users WHERE employee_id = ? LIMIT 1`,
        [employee_id.trim()]
      );
      if (empExisting && empExisting.length > 0) {
        return apiError('Employee ID already assigned to another staff member', 400);
      }
    }

    const passwordHash = await hashPassword(password);

    const result = await query(
      `INSERT INTO users (
        username, email, password_hash, full_name, role, phone,
        employee_id, designation_id, department_id, branch_id, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        cleanUsername,
        cleanEmail,
        passwordHash,
        cleanFullName,
        role,
        phone ? phone.trim() : null,
        employee_id ? employee_id.trim() : null,
        designation_id ? parseInt(designation_id, 10) : null,
        department_id ? parseInt(department_id, 10) : null,
        branch_id ? parseInt(branch_id, 10) : null,
        status || 'active',
      ]
    );

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'USER_CREATED',
      module: 'administration',
      recordId: result.insertId,
      details: { username: cleanUsername, role, full_name: cleanFullName },
    });

    return apiSuccess({ id: result.insertId }, 'User account created successfully', 201);
  } catch (err) {
    console.error('User create error:', err);
    return apiError(err.message, err.status || 400);
  }
}

export async function PATCH(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const body = await request.json();
    const {
      id, full_name, email, role, status, phone, password,
      employee_id, designation_id, department_id, branch_id
    } = body;

    if (!id) {
      return apiError('User ID is required', 400);
    }

    const targetUser = await query(`SELECT id, username, role, status FROM users WHERE id = ?`, [id]);
    if (!targetUser || targetUser.length === 0) {
      return apiError('User not found', 404);
    }

    // Role validation if changing role
    if (role !== undefined) {
      const isValidRole = Boolean(ROLE_ALIASES[role] || ROLE_ALIASES[String(role).toUpperCase()]);
      if (!isValidRole) {
        return apiError(`Invalid role "${role}". Cannot assign an unknown role.`, 400);
      }
    }

    // Role protection rule: Only SuperAdmin can modify SuperAdmin or promote to SuperAdmin
    if ((normalizeRole(role) === 'SuperAdmin' || normalizeRole(targetUser[0].role) === 'SuperAdmin') && normalizeRole(user.role) !== 'SuperAdmin') {
      return apiError('Only an authorized SuperAdmin can modify SuperAdmin roles or accounts', 403);
    }

    // Section 14: HR Manager cannot modify privileged administrative accounts or promote users to Admin
    if (normalizeRole(user.role) === 'HRManager' && (['SuperAdmin', 'Admin'].includes(normalizeRole(role)) || ['SuperAdmin', 'Admin'].includes(normalizeRole(targetUser[0].role)))) {
      return apiError('Access forbidden: HR Managers cannot modify or promote users to privileged administrative roles', 403);
    }

    const updates = [];
    const params = [];

    if (full_name !== undefined) { updates.push('full_name = ?'); params.push(full_name.trim()); }
    if (email !== undefined) {
      // Check email uniqueness
      const checkEmail = await query(`SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?`, [email.trim(), id]);
      if (checkEmail && checkEmail.length > 0) return apiError('Email already in use by another account', 400);
      updates.push('email = ?');
      params.push(email.trim().toLowerCase());
    }
    if (role !== undefined) { updates.push('role = ?'); params.push(role); }
    if (status !== undefined) { updates.push('status = ?'); params.push(status); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(phone ? phone.trim() : null); }
    if (employee_id !== undefined) { updates.push('employee_id = ?'); params.push(employee_id ? employee_id.trim() : null); }
    if (designation_id !== undefined) { updates.push('designation_id = ?'); params.push(designation_id ? parseInt(designation_id, 10) : null); }
    if (department_id !== undefined) { updates.push('department_id = ?'); params.push(department_id ? parseInt(department_id, 10) : null); }
    if (branch_id !== undefined) { updates.push('branch_id = ?'); params.push(branch_id ? parseInt(branch_id, 10) : null); }

    let passwordHash = null;
    if (password) {
      if (password.length < 8) {
        return apiError('Password must be at least 8 characters long', 400);
      }
      passwordHash = await hashPassword(password);
      updates.push('password_hash = ?');
      params.push(passwordHash);
      updates.push('last_password_change = NOW()');
      updates.push('failed_logins = 0');
      updates.push('locked_until = NULL');
    }

    if (updates.length > 0) {
      await withTransaction(async (conn) => {
        const [lockedTargetRows] = await conn.query(
          `SELECT id, role, status FROM users WHERE id = ? FOR UPDATE`,
          [id]
        );
        const lockedTarget = lockedTargetRows[0];
        if (!lockedTarget) throw Object.assign(new Error('User not found'), { statusCode: 404 });

        const targetWasActiveSuperAdmin =
          normalizeRole(lockedTarget.role) === 'SuperAdmin' && lockedTarget.status === 'active';
        const effectiveNewRole = role !== undefined ? normalizeRole(role) : normalizeRole(lockedTarget.role);
        const effectiveNewStatus = status !== undefined ? status : lockedTarget.status;

        if (targetWasActiveSuperAdmin && (effectiveNewRole !== 'SuperAdmin' || effectiveNewStatus !== 'active')) {
          const [activeSuperAdmins] = await conn.query(
            `SELECT id FROM users WHERE LOWER(role) = 'superadmin' AND status = 'active' FOR UPDATE`
          );
          if (activeSuperAdmins.length <= 1) {
            throw Object.assign(
              new Error('Access forbidden: The last active SuperAdministrator account cannot be deactivated or demoted.'),
              { statusCode: 403 }
            );
          }
        }

        if (passwordHash) {
          await conn.query(`DELETE FROM user_sessions WHERE user_id = ?`, [id]);
        }

        const txParams = [...params, id];
        await conn.query(`UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ?`, txParams);
      });
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'USER_UPDATED',
      module: 'administration',
      recordId: id,
      details: { updatedFields: updates },
    });

    return apiSuccess(null, 'User updated successfully');
  } catch (err) {
    console.error('User update error:', err);
    return apiError(err.message, err.statusCode || 400);
  }
}

export async function DELETE(request) {
  const { authorized, user } = await authorize('administration', 'delete');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return apiError('User ID is required', 400);
    const userIdNum = parseInt(id, 10);
    if (!userIdNum) return apiError('Invalid User ID', 400);
    if (userIdNum === user.id) return apiError('You cannot delete your own account', 400);

    const targetInfo = await withTransaction(async (conn) => {
      const [lockedRows] = await conn.query(
        `SELECT id, username, role, status FROM users WHERE id = ? FOR UPDATE`,
        [userIdNum]
      );
      if (!lockedRows || lockedRows.length === 0) {
        throw Object.assign(new Error('User not found'), { statusCode: 404 });
      }
      const target = lockedRows[0];

      const isSuperAdmin = normalizeRole(target.role) === 'SuperAdmin';
      if (isSuperAdmin) {
        const [activeAdmins] = await conn.query(
          `SELECT id FROM users WHERE LOWER(role) = 'superadmin' AND status = 'active' FOR UPDATE`
        );
        if (activeAdmins.length <= 1) {
          throw Object.assign(
            new Error('Access forbidden: The primary or last active SuperAdministrator account cannot be deleted to preserve system accessibility.'),
            { statusCode: 403 }
          );
        }
      }

      // Check foreign key and operational dependencies
      const depChecks = [
        { name: 'Linked Doctor Profile', sql: `SELECT COUNT(*) as cnt FROM doctors WHERE user_id = ?` },
        { name: 'Audit Logs', sql: `SELECT COUNT(*) as cnt FROM audit_logs WHERE user_id = ?` },
      ];

      const conflicts = [];
      for (const c of depChecks) {
        const [res] = await conn.query(c.sql, [userIdNum]);
        const cnt = Number(res[0]?.cnt || 0);
        if (cnt > 0) conflicts.push(`${c.name} (${cnt})`);
      }

      if (conflicts.length > 0) {
        throw Object.assign(
          new Error(
            `Cannot permanently delete user "${target.username}". Linked operational records exist: ${conflicts.join(', ')}. ` +
            `To retain audit and accountability trails, please deactivate this user account instead.`
          ),
          { statusCode: 409 }
        );
      }

      await conn.query(`DELETE FROM user_sessions WHERE user_id = ?`, [userIdNum]);
      const [delRes] = await conn.query(`DELETE FROM users WHERE id = ?`, [userIdNum]);
      if (delRes.affectedRows === 0) {
        throw Object.assign(new Error('User record could not be deleted'), { statusCode: 404 });
      }
      return target;
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'USER_DELETE_PERMANENT',
      module: 'administration',
      recordId: userIdNum,
      details: { deletedUsername: targetInfo.username },
    });

    return apiSuccess({ id: userIdNum, username: targetInfo.username }, `User account "${targetInfo.username}" permanently deleted successfully.`);
  } catch (err) {
    console.error('User delete error:', err);
    if (err?.code === 'ER_ROW_IS_REFERENCED_2' || err?.errno === 1451) {
      return apiError('Cannot permanently delete user because linked operational records exist. Deactivate the account instead.', 409);
    }
    return apiError(err.message, err.statusCode || 500);
  }
}

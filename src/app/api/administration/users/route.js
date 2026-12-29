// Administration Users Management API Route Handler
import { query, withTransaction } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { normalizeRole, ROLE_ALIASES } from '@/lib/permissions-config';
import { hashPassword, generateSecureToken, hashToken } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { parsePaginationParams } from '@/lib/pagination';
import { getUserBranchScope } from '@/lib/branch';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim();
  const role = searchParams.get('role');
  const status = searchParams.get('status');
  const branchIdParam = searchParams.get('branchId');
  const { isPaginated, page, limit, offset, buildMeta } = parsePaginationParams(searchParams, 25);

  try {
    const scope = await getUserBranchScope(user);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (!scope.isCentral && scope.allowedBranchIds.length > 0) {
      whereClause += ` AND (u.branch_id IN (${scope.allowedBranchIds.map(() => '?').join(',')}) OR EXISTS (SELECT 1 FROM user_branch_access uba WHERE uba.user_id = u.id AND uba.branch_id IN (${scope.allowedBranchIds.map(() => '?').join(',')})))`;
      params.push(...scope.allowedBranchIds, ...scope.allowedBranchIds);
    }

    if (branchIdParam && branchIdParam !== 'ALL' && /^\d+$/.test(branchIdParam)) {
      const bid = Number(branchIdParam);
      if (!scope.isCentral && !scope.allowedBranchIds.includes(bid)) {
        return apiError('Access forbidden: you are not authorized to filter users for this branch.', 403);
      }
      whereClause += ` AND (u.branch_id = ? OR EXISTS (SELECT 1 FROM user_branch_access uba WHERE uba.user_id = u.id AND uba.branch_id = ?))`;
      params.push(bid, bid);
    }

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
             b.name as branch_name,
             (SELECT COUNT(*) FROM user_sessions us WHERE us.user_id = u.id AND us.expires_at > NOW()) AS active_sessions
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
    if (users.length > 0) {
      try {
        const uIds = users.map((u) => u.id);
        const accessRows = await query(
          `SELECT uba.user_id, uba.branch_id, uba.is_default, br.name AS branch_name, br.code AS branch_code
           FROM user_branch_access uba
           JOIN branches br ON uba.branch_id = br.id
           WHERE uba.user_id IN (${uIds.map(() => '?').join(',')})`,
          uIds
        );
        const byUser = new Map();
        for (const r of accessRows) {
          if (!byUser.has(r.user_id)) byUser.set(r.user_id, []);
          byUser.get(r.user_id).push(r);
        }
        for (const u of users) {
          u.branch_access = byUser.get(u.id) || [];
        }
      } catch {
        for (const u of users) u.branch_access = [];
      }
    }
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
      employee_id, designation_id, department_id, branch_id, branch_ids, status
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

    const actorRole = normalizeRole(user.role);
    const targetRoleNorm = normalizeRole(role);

    // Role protection rule: Only SuperAdmin can create SuperAdmin or Admin accounts
    if (['SuperAdmin', 'Admin'].includes(targetRoleNorm) && actorRole !== 'SuperAdmin') {
      return apiError(`Access forbidden: Only an authorized SuperAdmin can create '${targetRoleNorm}' accounts.`, 403);
    }

    // Delegated branch scope enforcement for non-central Admins
    const scope = await getUserBranchScope(user);
    const primaryBranchId = branch_id ? parseInt(branch_id, 10) : null;
    const requestedBranchIds = Array.isArray(branch_ids)
      ? branch_ids.map((x) => parseInt(x, 10)).filter((x) => Number.isInteger(x) && x > 0)
      : (primaryBranchId ? [primaryBranchId] : []);

    if (!scope.isCentral) {
      const effectiveTargetBranches = requestedBranchIds.length > 0 ? requestedBranchIds : (primaryBranchId ? [primaryBranchId] : []);
      if (effectiveTargetBranches.length === 0) {
        return apiError('Branch assignment is required when creating a user under delegated administration.', 400);
      }
      for (const bid of effectiveTargetBranches) {
        if (!scope.allowedBranchIds.includes(bid)) {
          return apiError('Access forbidden: you cannot create or assign users to an unauthorized dispensary branch.', 403);
        }
      }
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

    const newUserId = await withTransaction(async (conn) => {
      const [ins] = await conn.query(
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
          primaryBranchId,
          status || 'active',
        ]
      );
      const uid = ins.insertId;
      for (const bid of requestedBranchIds) {
        await conn.query(
          `INSERT IGNORE INTO user_branch_access (user_id, branch_id, is_default) VALUES (?, ?, ?)`,
          [uid, bid, primaryBranchId === bid ? 1 : 0]
        );
      }
      return uid;
    });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'USER_CREATED',
      module: 'administration',
      recordId: newUserId,
      details: { actorRole, username: cleanUsername, role: targetRoleNorm, primaryBranchId, branchIds: requestedBranchIds, full_name: cleanFullName },
    });

    return apiSuccess({ id: newUserId }, 'User account created successfully', 201);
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
      action, id, full_name, email, role, status, phone, password,
      employee_id, designation_id, department_id, branch_id, branch_ids
    } = body;

    if (!id) {
      return apiError('User ID is required', 400);
    }

    const targetUser = await query(`SELECT id, username, email, role, status, branch_id FROM users WHERE id = ?`, [id]);
    if (!targetUser || targetUser.length === 0) {
      return apiError('User not found', 404);
    }

    const actorRole = normalizeRole(user.role);
    const currentTargetRole = normalizeRole(targetUser[0].role);
    const scope = await getUserBranchScope(user);

    // Hierarchy & branch protection on existing user
    if (['SuperAdmin', 'Admin'].includes(currentTargetRole) && actorRole !== 'SuperAdmin' && Number(id) !== Number(user.id)) {
      return apiError(`Access forbidden: Only an authorized SuperAdmin can modify '${currentTargetRole}' accounts.`, 403);
    }
    if (!scope.isCentral && targetUser[0].branch_id && !scope.allowedBranchIds.includes(Number(targetUser[0].branch_id))) {
      return apiError('Access forbidden: you cannot manage users belonging to another dispensary branch.', 403);
    }

    if (action === 'revoke_sessions') {
      const delRes = await query(`DELETE FROM user_sessions WHERE user_id = ?`, [id]);
      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'USER_SESSIONS_REVOKED',
        module: 'administration',
        recordId: id,
        details: { actorRole, targetUsername: targetUser[0].username, revokedCount: delRes.affectedRows || 0 },
      });
      return apiSuccess({ revokedCount: delRes.affectedRows || 0 }, `Revoked all active sessions for ${targetUser[0].username}`);
    }

    if (action === 'initiate_password_reset') {
      const rawToken = generateSecureToken(32);
      const tokenHash = hashToken(rawToken);
      await withTransaction(async (conn) => {
        await conn.query(`DELETE FROM password_reset_tokens WHERE user_id = ?`, [id]);
        await conn.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
          [id, tokenHash]
        );
        await conn.query(`DELETE FROM user_sessions WHERE user_id = ?`, [id]);
      });
      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'PASSWORD_RESET_INITIATED',
        module: 'administration',
        recordId: id,
        details: { actorRole, targetUsername: targetUser[0].username, expiresInHours: 24 },
      });
      return apiSuccess(
        { userId: Number(id), resetPath: `/reset-password?token=${rawToken}` },
        `Secure password reset link generated for ${targetUser[0].username} (expires in 24 hours; existing sessions revoked).`
      );
    }

    // Role validation if changing role
    if (role !== undefined) {
      const isValidRole = Boolean(ROLE_ALIASES[role] || ROLE_ALIASES[String(role).toUpperCase()]);
      if (!isValidRole) {
        return apiError(`Invalid role "${role}". Cannot assign an unknown role.`, 400);
      }
      const nextRoleNorm = normalizeRole(role);
      if (['SuperAdmin', 'Admin'].includes(nextRoleNorm) && actorRole !== 'SuperAdmin') {
        return apiError(`Access forbidden: Only an authorized SuperAdmin can assign '${nextRoleNorm}' role.`, 403);
      }
    }

    // Validate delegated branch assignment changes
    const nextBranchIds = Array.isArray(branch_ids)
      ? branch_ids.map((x) => parseInt(x, 10)).filter((x) => Number.isInteger(x) && x > 0)
      : null;
    if (!scope.isCentral) {
      if (branch_id && !scope.allowedBranchIds.includes(parseInt(branch_id, 10))) {
        return apiError('Access forbidden: cannot assign user to an unauthorized branch.', 403);
      }
      if (nextBranchIds && nextBranchIds.some((bid) => !scope.allowedBranchIds.includes(bid))) {
        return apiError('Access forbidden: cannot grant multi-branch access outside your authorized scope.', 403);
      }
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

        if (passwordHash || effectiveNewStatus !== 'active' || role !== undefined || branch_id !== undefined || nextBranchIds !== null) {
          await conn.query(`DELETE FROM user_sessions WHERE user_id = ?`, [id]);
        }

        const txParams = [...params, id];
        await conn.query(`UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ?`, txParams);

        if (nextBranchIds !== null) {
          await conn.query(`DELETE FROM user_branch_access WHERE user_id = ?`, [id]);
          const primaryId = branch_id !== undefined ? (branch_id ? parseInt(branch_id, 10) : null) : targetUser[0].branch_id;
          for (const bid of nextBranchIds) {
            await conn.query(
              `INSERT IGNORE INTO user_branch_access (user_id, branch_id, is_default) VALUES (?, ?, ?)`,
              [id, bid, Number(primaryId) === bid ? 1 : 0]
            );
          }
        }
      });
    } else if (nextBranchIds !== null) {
      await withTransaction(async (conn) => {
        await conn.query(`DELETE FROM user_sessions WHERE user_id = ?`, [id]);
        await conn.query(`DELETE FROM user_branch_access WHERE user_id = ?`, [id]);
        for (const bid of nextBranchIds) {
          await conn.query(
            `INSERT IGNORE INTO user_branch_access (user_id, branch_id, is_default) VALUES (?, ?, ?)`,
            [id, bid, Number(targetUser[0].branch_id) === bid ? 1 : 0]
          );
        }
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
        const remainingActive = activeAdmins.filter((a) => Number(a.id) !== userIdNum);
        if (remainingActive.length === 0) {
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

// User Account Settings & Password Change Route Handler
import { query } from '@/lib/db';
import { getSessionUser, verifyPassword, hashPassword } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return apiError('Unauthorized', 401);

  try {
    const rows = await query(
      `SELECT u.id, u.username, u.email, u.full_name, u.phone, u.role, u.status,
              u.employee_id, u.last_login, u.last_password_change, u.created_at,
              d.name as designation_name, dept.name as department_name, b.name as branch_name
       FROM users u
       LEFT JOIN designations d ON u.designation_id = d.id
       LEFT JOIN departments dept ON u.department_id = dept.id
       LEFT JOIN branches b ON u.branch_id = b.id
       WHERE u.id = ? LIMIT 1`,
      [sessionUser.id]
    );

    if (!rows || rows.length === 0) return apiError('User not found', 404);

    return apiSuccess({ user: rows[0] });
  } catch (err) {
    console.error('Account settings GET error:', err);
    return apiError(err.message, 500);
  }
}

export async function PATCH(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return apiError('Unauthorized', 401);

  try {
    const body = await request.json();
    const { fullName, phone, currentPassword, newPassword, confirmPassword } = body;

    const userRows = await query(`SELECT id, password_hash, username FROM users WHERE id = ?`, [sessionUser.id]);
    if (!userRows || userRows.length === 0) return apiError('User not found', 404);
    const dbUser = userRows[0];

    // Password change request
    if (newPassword) {
      if (!currentPassword) {
        return apiError('Current password is required to set a new password', 400);
      }
      const isMatch = await verifyPassword(currentPassword, dbUser.password_hash);
      if (!isMatch) {
        return apiError('The current password you entered is incorrect', 400);
      }
      if (newPassword.length < 8) {
        return apiError('New password must be at least 8 characters long', 400);
      }
      if (newPassword !== confirmPassword) {
        return apiError('New password and confirmation do not match', 400);
      }

      const newHash = await hashPassword(newPassword);
      await query(
        `UPDATE users SET password_hash = ?, last_password_change = NOW() WHERE id = ?`,
        [newHash, sessionUser.id]
      );

      await logAudit({
        userId: sessionUser.id,
        userName: dbUser.username,
        action: 'PASSWORD_CHANGED_BY_USER',
        module: 'administration',
        recordId: sessionUser.id,
        details: { action: 'Self password update' },
      });
    }

    // Profile details update
    if (fullName !== undefined || phone !== undefined) {
      const updates = [];
      const params = [];
      if (fullName) { updates.push('full_name = ?'); params.push(fullName.trim()); }
      if (phone !== undefined) { updates.push('phone = ?'); params.push(phone.trim() || null); }

      if (updates.length > 0) {
        params.push(sessionUser.id);
        await query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
      }
    }

    return apiSuccess(null, 'Account profile updated successfully');
  } catch (err) {
    console.error('Account settings PATCH error:', err);
    return apiError('Failed to update account: ' + err.message, 500);
  }
}

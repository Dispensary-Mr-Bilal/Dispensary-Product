// Account Settings API Route Handler
import { query } from '@/lib/db';
import { apiSuccess, apiError } from '@/lib/security';
import { getSessionUser, verifyPassword, hashPassword, hashToken, COOKIE_NAME } from '@/lib/auth';
import { getRolePermissions } from '@/lib/authorization';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  try {
    const session = await getSessionUser();
    if (!session || !session.id) {
      return apiError('Unauthorized', 401);
    }

    const [user] = await query(
      `SELECT u.id, u.username, u.email, u.full_name, u.role, u.phone, u.status, u.employee_id, u.last_login, u.last_password_change, u.created_at, u.updated_at,
              d.name as designation_name, dept.name as department_name, b.name as branch_name
       FROM users u 
       LEFT JOIN designations d ON u.designation_id = d.id
       LEFT JOIN departments dept ON u.department_id = dept.id
       LEFT JOIN branches b ON u.branch_id = b.id
       WHERE u.id = ? LIMIT 1`,
      [session.id]
    );

    if (!user) {
      return apiError('User not found', 404);
    }

    const permissions = await getRolePermissions(user.role);
    const activeSessions = await query(
      `SELECT id, ip_address, user_agent, created_at, expires_at
       FROM user_sessions
       WHERE user_id = ? AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [session.id]
    ).catch(() => []);

    // Client session metadata
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '127.0.0.1';
    const userAgent = request.headers.get('user-agent') || 'Browser Session';

    return apiSuccess({
      user,
      session: {
        active: true,
        ip,
        userAgent,
        loginTime: user.last_login || new Date().toISOString(),
      },
      sessions: activeSessions,
      permissions,
      preferences: {
        language: 'en',
        theme: 'system',
        emailNotifications: true,
        smsNotifications: false,
        systemNotifications: true,
      }
    });
  } catch (err) {
    console.error('Account GET error:', err);
    return apiError('Failed to fetch account information: ' + err.message, err.status || 500);
  }
}

export async function PATCH(request) {
  try {
    const session = await getSessionUser();
    if (!session || !session.id) {
      return apiError('Unauthorized', 401);
    }

    const body = await request.json();
    const { action } = body;
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || '127.0.0.1';

    // Support legacy /api/account/settings payloads when action is omitted
    if (!action) {
      const { fullName, phone, currentPassword, newPassword, confirmPassword } = body;
      let updatedProfile = false;
      let updatedPassword = false;

      if (fullName !== undefined || phone !== undefined) {
        if (!fullName || !String(fullName).trim()) {
          return apiError('Full name is required', 400);
        }
        await query(
          'UPDATE users SET full_name = ?, phone = ?, updated_at = NOW() WHERE id = ?',
          [String(fullName).trim(), phone ? String(phone).trim() : null, session.id]
        );
        updatedProfile = true;
      }

      if (currentPassword || newPassword) {
        if (!currentPassword || !newPassword) {
          return apiError('Both current and new password are required', 400);
        }
        if (String(newPassword).length < 8) {
          return apiError('New password must be at least 8 characters long', 400);
        }
        if (confirmPassword !== undefined && newPassword !== confirmPassword) {
          return apiError('New passwords do not match', 400);
        }
        const [currentUser] = await query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [session.id]);
        if (!currentUser) {
          return apiError('User not found', 404);
        }
        const isMatch = await verifyPassword(currentPassword, currentUser.password_hash);
        if (!isMatch) {
          return apiError('Incorrect current password', 400);
        }
        const newHash = await hashPassword(newPassword);
        await query(
          'UPDATE users SET password_hash = ?, last_password_change = NOW(), updated_at = NOW() WHERE id = ?',
          [newHash, session.id]
        );
        updatedPassword = true;
      }

      if (!updatedProfile && !updatedPassword) {
        return apiError('No profile or password update payload provided', 400);
      }

      try {
        await query(
          `INSERT INTO audit_logs (user_id, user_name, action, module, record_id, details, ip_address, created_at)
           VALUES (?, ?, ?, 'account', ?, ?, ?, NOW())`,
          [
            session.id,
            session.username,
            updatedPassword ? 'CHANGE_PASSWORD' : 'UPDATE_PROFILE',
            session.id,
            JSON.stringify({ updatedProfile, updatedPassword }),
            ip,
          ]
        );
      } catch (auditErr) {
        console.warn('Audit log write error:', auditErr.message);
      }

      return apiSuccess({ message: 'Account settings updated successfully' });
    }

    // 1. Profile Information Update
    if (action === 'update_profile') {
      const { full_name, email, phone } = body;
      if (!full_name || !email) {
        return apiError('Full name and email are required', 400);
      }

      // Check email uniqueness
      const existing = await query(
        'SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1',
        [email, session.id]
      );
      if (existing.length > 0) {
        return apiError('Email address is already in use by another account', 400);
      }

      await query(
        'UPDATE users SET full_name = ?, email = ?, phone = ?, updated_at = NOW() WHERE id = ?',
        [full_name, email, phone || null, session.id]
      );

      // Log audit
      try {
        await query(
          `INSERT INTO audit_logs (user_id, user_name, action, module, record_id, details, ip_address, created_at)
           VALUES (?, ?, 'UPDATE_PROFILE', 'account', ?, ?, ?, NOW())`,
          [session.id, session.username, session.id, JSON.stringify({ full_name, email, phone }), ip]
        );
      } catch (auditErr) {
        console.warn('Audit log write error:', auditErr.message);
      }

      return apiSuccess({ message: 'Profile updated successfully' });
    }

    // 2. Password Change
    if (action === 'change_password') {
      const { current_password, new_password, confirm_password } = body;

      if (!current_password || !new_password) {
        return apiError('Current password and new password are required', 400);
      }

      if (new_password.length < 8) {
        return apiError('New password must be at least 8 characters long', 400);
      }

      if (new_password !== confirm_password) {
        return apiError('New passwords do not match', 400);
      }

      const [currentUser] = await query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [session.id]);
      if (!currentUser) {
        return apiError('User not found', 404);
      }

      const isMatch = await verifyPassword(current_password, currentUser.password_hash);
      if (!isMatch) {
        return apiError('Incorrect current password', 400);
      }

      const newHash = await hashPassword(new_password);
      await query('UPDATE users SET password_hash = ?, last_password_change = NOW(), updated_at = NOW() WHERE id = ?', [newHash, session.id]);
      const curToken = request.cookies?.get?.(COOKIE_NAME)?.value;
      if (curToken) {
        await query('DELETE FROM user_sessions WHERE user_id = ? AND token_hash != ?', [session.id, hashToken(curToken)]).catch(() => {});
      }

      // Log audit
      try {
        await query(
          `INSERT INTO audit_logs (user_id, user_name, action, module, record_id, details, ip_address, created_at)
           VALUES (?, ?, 'CHANGE_PASSWORD', 'account', ?, 'User updated password', ?, NOW())`,
          [session.id, session.username, session.id, ip]
        );
      } catch (auditErr) {
        console.warn('Audit log write error:', auditErr.message);
      }

      return apiSuccess({ message: 'Password changed successfully' });
    }

    // 3. Revoke own session(s)
    if (action === 'revoke_session' && body.session_id) {
      await query('DELETE FROM user_sessions WHERE id = ? AND user_id = ?', [parseInt(body.session_id, 10), session.id]);
      return apiSuccess({ message: 'Session revoked successfully' });
    }
    if (action === 'revoke_other_sessions') {
      const curToken = request.cookies?.get?.(COOKIE_NAME)?.value;
      if (curToken) {
        await query('DELETE FROM user_sessions WHERE user_id = ? AND token_hash != ?', [session.id, hashToken(curToken)]);
      }
      return apiSuccess({ message: 'All other active sessions revoked' });
    }

    // 4. Update Preferences
    if (action === 'update_preferences') {
      // Preferences saved to client / session
      return apiSuccess({ message: 'Preferences updated successfully', preferences: body.preferences });
    }

    return apiError('Invalid action specified', 400);
  } catch (err) {
    console.error('Account PATCH error:', err);
    return apiError('Failed to update account: ' + err.message, err.status || 500);
  }
}

// Password Reset Execution Route Handler
import { query, pool } from '@/lib/db';
import { hashPassword, hashToken } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request) {
  let connection = null;
  try {
    const { token, newPassword, confirmPassword } = await request.json();

    const cleanToken = (token || '').trim();
    if (!cleanToken || !newPassword) {
      return apiError('Token and new password are required', 400);
    }

    if (newPassword.length < 8) {
      return apiError('New password must be at least 8 characters long', 400);
    }

    if (newPassword !== confirmPassword) {
      return apiError('New password and confirmation password do not match', 400);
    }

    const tokenHash = hashToken(cleanToken);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Look up and row-lock active token inside transaction to prevent concurrent double redemption
    const [tokenRows] = await connection.query(
      `SELECT id, user_id, expires_at, is_used
       FROM password_reset_tokens
       WHERE token_hash = ? AND is_used = 0 AND expires_at > NOW()
       LIMIT 1 FOR UPDATE`,
      [tokenHash]
    );

    if (!tokenRows || tokenRows.length === 0) {
      await connection.rollback();
      return apiError('Password reset link is invalid or has expired. Please request a new one.', 400);
    }

    const resetRecord = tokenRows[0];
    const passwordHash = await hashPassword(newPassword);

    // 1. Update user password and clear any lockout
    await connection.query(
      `UPDATE users
       SET password_hash = ?, last_password_change = NOW(), failed_logins = 0, locked_until = NULL
       WHERE id = ?`,
      [passwordHash, resetRecord.user_id]
    );

    // 2. Mark reset token as used
    await connection.query(
      `UPDATE password_reset_tokens SET is_used = 1 WHERE id = ?`,
      [resetRecord.id]
    );

    // 3. Invalidate all existing sessions for this user across all workstations
    await connection.query(
      `DELETE FROM user_sessions WHERE user_id = ?`,
      [resetRecord.user_id]
    );

    await connection.commit();

    await logAudit({
      userId: resetRecord.user_id,
      userName: 'user#' + resetRecord.user_id,
      action: 'PASSWORD_RESET_COMPLETED',
      module: 'administration',
      recordId: resetRecord.user_id,
      details: { resetTokenId: resetRecord.id },
    });

    return apiSuccess(null, 'Password has been successfully reset! You may now log in with your new password.');
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch {}
    }
    console.error('Reset password error:', err);
    return apiError('Password reset failed: ' + err.message, err.status || 500);
  } finally {
    if (connection) connection.release();
  }
}

// Forgot Password Token Generation Route Handler
import { query } from '@/lib/db';
import { generateSecureToken, hashToken } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request) {
  try {
    const body = await request.json();
    const cleanId = (body.identifier || body.email || body.username || '').trim();

    if (!cleanId) {
      return apiError('Please enter your username or registered email', 400);
    }

    // Lookup user without leaking existence
    const users = await query(
      `SELECT id, username, email, status FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1`,
      [cleanId, cleanId]
    );

    let resetToken = null;

    if (users && users.length > 0 && users[0].status === 'active') {
      const user = users[0];
      const rawToken = generateSecureToken(32);
      const tokenHash = hashToken(rawToken);

      // Invalidate any prior unused tokens for this user
      await query(`UPDATE password_reset_tokens SET is_used = 1 WHERE user_id = ?`, [user.id]);

      // Insert new token valid for 1 hour
      await query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))`,
        [user.id, tokenHash]
      );

      resetToken = rawToken;

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'PASSWORD_RESET_REQUESTED',
        module: 'administration',
        recordId: user.id,
        details: { email: user.email },
      });
    }

    // Always return safe generic success message without exposing tokens in production
    const responsePayload = {
      message: 'If an active account matching those details exists, reset instructions have been generated.',
    };
    if (process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_RESET_TOKEN === 'true' && resetToken) {
      responsePayload.resetToken = resetToken;
    }
    return apiSuccess(responsePayload);
  } catch (err) {
    console.error('Forgot password error:', err);
    return apiError('Unable to process password reset request', 500);
  }
}

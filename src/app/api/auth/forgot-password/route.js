// Forgot Password Token Generation & SMTP Dispatch Route Handler
import { query } from '@/lib/db';
import { generateSecureToken, hashToken } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { isSmtpConfigured, sendPasswordResetEmail } from '@/lib/mailer';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

function resolveClientIp(request) {
  const rawRealIp = request.headers.get('x-real-ip')?.trim();
  const rawFwd = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (process.env.TRUST_PROXY === 'true' ? (rawRealIp || rawFwd) : (rawRealIp || rawFwd)) || '127.0.0.1';
}

function resolveBaseUrl(request) {
  const configured = (process.env.APP_URL || process.env['NEXT_PUBLIC_APP_URL'] || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = request.headers.get('x-forwarded-proto') || 'http';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (host) return `${proto}://${host}`;
  return 'http://localhost:3000';
}

export async function POST(request) {
  try {
    const body = await request.json();
    const cleanId = (body.identifier || body.email || body.username || '').trim();

    if (!cleanId) {
      return apiError('Please enter your username or registered email', 400);
    }

    // Rate limiting: max 5 password recovery requests per 15 minutes per client IP
    const ip = resolveClientIp(request);
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const store = (globalThis.__dmsForgotPwdAttempts = globalThis.__dmsForgotPwdAttempts || new Map());
    const recentMem = (store.get(ip) || []).filter((t) => now - t < windowMs);
    let recentDbCount = 0;
    try {
      const dbRows = await query(
        `SELECT COUNT(*) AS cnt FROM audit_logs WHERE action IN ('PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_THROTTLED') AND module = 'administration' AND ip_address = ? AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
        [ip]
      );
      recentDbCount = Number(dbRows[0]?.cnt || 0);
    } catch {
      // Fallback to in-memory counter if audit lookup fails
    }
    if (Math.max(recentMem.length, recentDbCount) >= 5) {
      return apiError('Too many password reset requests. Please wait 15 minutes before retrying.', 429);
    }
    store.set(ip, [...recentMem, now]);

    // Lookup user without leaking existence
    const users = await query(
      `SELECT id, username, full_name, email, status FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1`,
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
        details: { emailConfigured: Boolean(user.email) },
        ipAddress: ip,
      });

      if (user.email && isSmtpConfigured()) {
        try {
          await sendPasswordResetEmail({
            to: user.email,
            fullName: user.full_name,
            username: user.username,
            resetToken: rawToken,
            baseUrl: resolveBaseUrl(request),
          });
        } catch (mailErr) {
          // Log safe failure metadata only; never expose SMTP credentials or reset tokens
          console.error('Password reset email delivery failed:', mailErr?.code || 'SMTP_ERROR', mailErr?.message || '');
          await logAudit({
            userId: user.id,
            userName: user.username,
            action: 'PASSWORD_RESET_EMAIL_FAILED',
            module: 'administration',
            recordId: user.id,
            details: { errorCode: mailErr?.code || 'SMTP_ERROR' },
            ipAddress: ip,
          });
        }
      }
    }

    // Always return safe generic success message without exposing tokens in production
    const responsePayload = {
      message: 'If an active account matching those details exists, reset instructions have been sent.',
    };
    if (process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_RESET_TOKEN === 'true' && resetToken) {
      responsePayload.resetToken = resetToken;
    }
    return apiSuccess(responsePayload);
  } catch (err) {
    console.error('Forgot password error:', err?.message || err);
    return apiError('Unable to process password reset request', 500);
  }
}

// Centralized Server-Side SMTP Email Service (Nodemailer)
import nodemailer from 'nodemailer';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSmtpConfigured() {
  return Boolean((process.env.SMTP_HOST || '').trim());
}

function createSmtpTransport() {
  const host = (process.env.SMTP_HOST || '').trim();
  if (!host) {
    throw new Error('SMTP_HOST is not configured');
  }

  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secureEnv = (process.env.SMTP_SECURE || '').trim().toLowerCase();
  const secure = secureEnv ? secureEnv === 'true' : port === 465;

  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const connectionTimeout = parseInt(process.env.SMTP_CONNECTION_TIMEOUT_MS || '10000', 10);
  const socketTimeout = parseInt(process.env.SMTP_SOCKET_TIMEOUT_MS || '15000', 10);

  const isProd = process.env.NODE_ENV === 'production';
  const transportConfig = {
    host,
    port,
    secure,
    connectionTimeout,
    greetingTimeout: connectionTimeout,
    socketTimeout,
    ...( !secure && isProd ? { requireTLS: true } : {} ),
    tls: {
      rejectUnauthorized: isProd ? true : process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== 'false',
    },
  };

  if (user) {
    transportConfig.auth = { user, pass };
  }

  return nodemailer.createTransport(transportConfig);
}

export function buildPasswordResetEmail({ fullName, username, resetUrl, expiresMinutes = 60 }) {
  const displayName = escapeHtml(fullName || username || 'User');
  const safeUrl = escapeHtml(resetUrl);
  const appName = escapeHtml(process.env.NEXT_PUBLIC_APP_NAME || 'Dispensary Management System (DMS)');

  const subject = `${process.env.NEXT_PUBLIC_APP_NAME || 'DMS'} — Password Reset Request`;

  const text = [
    `${process.env.NEXT_PUBLIC_APP_NAME || 'Dispensary Management System (DMS)'}`,
    '',
    `Hello ${fullName || username || 'User'},`,
    '',
    'We received a request to reset your DMS account password.',
    `Use the link below within ${expiresMinutes} minutes to set a new password:`,
    '',
    resetUrl,
    '',
    'If you did not request a password reset, you may safely ignore this email. Your existing password will remain unchanged.',
    '',
    'This is an automated security message from DMS Clinical Security.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="background:#102746;padding:22px 28px;color:#ffffff;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">${appName}</div>
        <div style="font-size:11px;font-weight:600;color:#2dd4bf;text-transform:uppercase;letter-spacing:0.08em;margin-top:4px;">Clinical Security &amp; Access</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 14px;font-size:15px;font-weight:600;color:#102746;">Hello ${displayName},</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
          We received a request to reset the password for your DMS account. This single-use link expires in <strong>${expiresMinutes} minutes</strong>.
        </p>
        <div style="margin:24px 0;">
          <a href="${safeUrl}" style="display:inline-block;background:#087F8C;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
            Reset Password
          </a>
        </div>
        <p style="margin:0 0 10px;font-size:12px;color:#64748b;">Or copy and paste this URL into your browser:</p>
        <p style="margin:0 0 18px;font-size:12px;word-break:break-all;background:#f8fafc;padding:10px 12px;border-radius:6px;border:1px solid #e2e8f0;color:#0f172a;">${safeUrl}</p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
          If you did not request this reset, you can safely ignore this email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export async function sendMail({ to, subject, text, html }) {
  const from = (process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@dispensaryerp.local').trim();
  const transporter = createSmtpTransport();
  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
  return {
    messageId: info.messageId,
    accepted: info.accepted || [],
    rejected: info.rejected || [],
  };
}

export async function sendPasswordResetEmail({ to, fullName, username, resetToken, baseUrl }) {
  const cleanBase = String(baseUrl || process.env.APP_URL || process.env['NEXT_PUBLIC_APP_URL'] || 'http://localhost:3000').replace(/\/+$/, '');
  const resetUrl = `${cleanBase}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const { subject, text, html } = buildPasswordResetEmail({
    fullName,
    username,
    resetUrl,
    expiresMinutes: 60,
  });
  return await sendMail({ to, subject, text, html });
}

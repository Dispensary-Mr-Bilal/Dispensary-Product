// Enterprise Authentication and Session Management using jose, bcryptjs, and MySQL
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { query } from './db';

const SECRET_KEY = process.env.JWT_SECRET || 'f4a7c8d9e2b1456a89c0123456789abcdef0123456789abcdef0123456789abcdef0';
const key = new TextEncoder().encode(SECRET_KEY);
export const COOKIE_NAME = 'dispensary_session';

/**
 * Hash password securely with bcrypt
 */
export async function hashPassword(password) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password, hash) {
  if (!password || !hash) return false;
  return bcrypt.compare(password, hash);
}

/**
 * Generate SHA-256 hash for tokens (sessions, resets)
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate cryptographically secure random token string
 */
export function generateSecureToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Create a signed JWT token
 */
export async function createSessionToken(payload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(key);
}

/**
 * Verify JWT token
 */
export async function verifySessionToken(token) {
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['HS256'],
    });
    return payload;
  } catch (error) {
    return null;
  }
}

/**
 * Check Login Rate Limiting (Brute Force Protection)
 */
export async function checkRateLimit(ipAddress, username) {
  try {
    const windowMinutes = 15;
    const maxAttempts = 5;

    const rows = await query(
      `SELECT COUNT(*) as failedCount
       FROM login_attempts
       WHERE (ip_address = ? OR username = ?)
         AND success = 0
         AND attempted_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [ipAddress || '127.0.0.1', username || '', windowMinutes]
    );

    const failedCount = rows[0]?.failedCount || 0;
    if (failedCount >= maxAttempts) {
      return {
        allowed: false,
        failedCount,
        message: `Too many failed login attempts. Workstation temporarily throttled. Please try again in 15 minutes.`
      };
    }

    return { allowed: true, failedCount };
  } catch (err) {
    console.error('Rate limit check error:', err);
    return { allowed: true, failedCount: 0 };
  }
}

/**
 * Record a login attempt in MySQL
 */
export async function recordLoginAttempt(ipAddress, username, success) {
  try {
    await query(
      `INSERT INTO login_attempts (ip_address, username, success, attempted_at)
       VALUES (?, ?, ?, NOW())`,
      [ipAddress || '127.0.0.1', username || 'unknown', success ? 1 : 0]
    );
  } catch (err) {
    console.error('Failed to log login attempt:', err);
  }
}

/**
 * Set HTTP-Only Session Cookie and persist session record in MySQL
 */
export async function setSessionCookie(payload, reqDetails = {}) {
  const token = await createSessionToken(payload);
  const tokenHash = hashToken(token);
  const cookieStore = await cookies();
  const isHttps = (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https');

  // Persist session record in database
  try {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await query(
      `INSERT INTO user_sessions (user_id, session_token_hash, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        payload.id,
        tokenHash,
        reqDetails.ip || '127.0.0.1',
        reqDetails.userAgent || 'Browser',
        expiresAt
      ]
    );
  } catch (err) {
    console.error('Error persisting session to DB:', err);
  }

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24, // 24 hours
  });

  return token;
}

/**
 * Remove Session Cookie and invalidate database session
 */
export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (token) {
    try {
      const tokenHash = hashToken(token);
      await query(`DELETE FROM user_sessions WHERE session_token_hash = ?`, [tokenHash]);
    } catch (err) {
      console.error('Error invalidating session in DB:', err);
    }
  }

  const isHttps = (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https');
  cookieStore.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Get current session user from cookie & verify status in MySQL
 */
export async function getSessionUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload || !payload.id) return null;

    // Verify active session exists in MySQL (enforces logout & password-reset session invalidation)
    const tokenHash = hashToken(token);
    const activeSessions = await query(
      `SELECT id FROM user_sessions WHERE user_id = ? AND session_token_hash = ? AND expires_at > NOW() LIMIT 1`,
      [payload.id, tokenHash]
    );
    if (!activeSessions || activeSessions.length === 0) return null;

    // Verify user still exists and account is active in MySQL
    const users = await query(
      `SELECT u.id, u.username, u.email, u.full_name, u.role, u.status, u.employee_id,
              u.designation_id, u.department_id, u.branch_id,
              d.name as designation_name, dept.name as department_name, b.name as branch_name
       FROM users u
       LEFT JOIN designations d ON u.designation_id = d.id
       LEFT JOIN departments dept ON u.department_id = dept.id
       LEFT JOIN branches b ON u.branch_id = b.id
       WHERE u.id = ? LIMIT 1`,
      [payload.id]
    );

    if (!users || users.length === 0) return null;
    const user = users[0];

    // Reject inactive, suspended, or locked accounts
    if (user.status !== 'active') return null;

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      status: user.status,
      employeeId: user.employee_id,
      designationId: user.designation_id,
      designationName: user.designation_name,
      departmentId: user.department_id,
      departmentName: user.department_name,
      branchId: user.branch_id,
      branchName: user.branch_name,
    };
  } catch (err) {
    if (err?.digest === 'DYNAMIC_SERVER_USAGE' || err?.message?.includes('Dynamic server usage')) {
      throw err;
    }
    console.error('getSessionUser error:', err);
    return null;
  }
}

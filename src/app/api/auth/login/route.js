// Professional Authentication Login Route Handler
import { query } from '@/lib/db';
import { verifyPassword, setSessionCookie, checkRateLimit, recordLoginAttempt } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request) {
  try {
    const body = await request.json();
    const username = (body.username || '').trim();
    const password = body.password || '';

    // Extract client IP and User Agent
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
               request.headers.get('x-real-ip') ||
               '127.0.0.1';
    const userAgent = request.headers.get('user-agent') || 'Browser';

    if (!username || !password) {
      return apiError('Please enter both username and password', 400);
    }

    // 1. Rate Limiting Check
    const rateCheck = await checkRateLimit(ip, username);
    if (!rateCheck.allowed) {
      return apiError(rateCheck.message, 429);
    }

    // 2. Fetch User Record from MySQL
    const rows = await query(
      `SELECT u.id, u.username, u.email, u.password_hash, u.full_name, u.role, u.status,
              u.failed_logins, u.locked_until, u.designation_id, u.department_id, u.branch_id,
              d.name as designation_name, dept.name as department_name, b.name as branch_name
       FROM users u
       LEFT JOIN designations d ON u.designation_id = d.id
       LEFT JOIN departments dept ON u.department_id = dept.id
       LEFT JOIN branches b ON u.branch_id = b.id
       WHERE LOWER(u.username) = LOWER(?) OR LOWER(u.email) = LOWER(?)
       LIMIT 1`,
      [username, username]
    );

    if (!rows || rows.length === 0) {
      await recordLoginAttempt(ip, username, false);
      return apiError('Invalid username or password', 401);
    }

    const user = rows[0];

    // 3. Check Account Lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const waitMins = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return apiError(
        `This account is temporarily locked due to repeated failed login attempts. Please try again in ${waitMins} minute(s) or contact your SuperAdmin.`,
        403
      );
    }

    // 4. Check Account Status (active, inactive, suspended, locked)
    if (user.status !== 'active') {
      await recordLoginAttempt(ip, username, false);
      const statusMsgs = {
        suspended: 'This user account has been suspended by administration. Access denied.',
        inactive: 'This user account is inactive. Please contact administration.',
        locked: 'This account has been locked. Please contact your SuperAdmin for recovery.'
      };
      return apiError(statusMsgs[user.status] || 'Account access restricted.', 403);
    }

    // 5. Verify Password
    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      const newFailed = (user.failed_logins || 0) + 1;
      let lockSql = `UPDATE users SET failed_logins = ? WHERE id = ?`;
      let lockParams = [newFailed, user.id];

      if (newFailed >= 5) {
        lockSql = `UPDATE users SET failed_logins = ?, locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?`;
      }

      await query(lockSql, lockParams);
      await recordLoginAttempt(ip, username, false);

      await logAudit({
        userId: user.id,
        userName: user.username,
        action: 'FAILED_LOGIN',
        module: 'administration',
        recordId: user.id,
        details: { ip, userAgent, failedAttempts: newFailed },
      });

      return apiError('Invalid username or password', 401);
    }

    // 6. Successful Login: Reset failed attempts, update last_login
    await query(
      `UPDATE users SET failed_logins = 0, locked_until = NULL, last_login = NOW() WHERE id = ?`,
      [user.id]
    );
    await recordLoginAttempt(ip, username, true);

    const sessionPayload = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      designationName: user.designation_name,
      departmentName: user.department_name,
      branchName: user.branch_name,
    };

    await setSessionCookie(sessionPayload, { ip, userAgent });

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'USER_LOGIN',
      module: 'administration',
      recordId: user.id,
      details: { ip, userAgent, role: user.role },
    });

    return apiSuccess({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        designation: user.designation_name,
        department: user.department_name,
        branch: user.branch_name,
      }
    }, 'Signed in successfully');
  } catch (err) {
    console.error('Login error:', err);
    return apiError('Authentication processing failure: Service temporarily unavailable. Please check system status.', 500);
  }
}

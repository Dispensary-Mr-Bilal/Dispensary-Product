// First-Time SuperAdmin Setup Route Handler
import { query, pool } from '@/lib/db';
import { hashPassword, setSessionCookie } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';
import { timingSafeEqual } from 'crypto';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const rows = await query(`SELECT COUNT(*) as adminCount FROM users WHERE (LOWER(role) = 'superadmin' OR role = 'SuperAdmin') AND (status = 'active' OR status IS NULL)`);
    const totalUsers = await query(`SELECT COUNT(*) as userCount FROM users`);
    const adminCount = Number(rows[0]?.adminCount || 0);
    const userCount = Number(totalUsers[0]?.userCount || 0);

    const hasActiveSuperAdmin = adminCount > 0;
    const hasUsers = userCount > 0;
    const requiredSetupSecret = (process.env.SETUP_SECRET || process.env.INITIAL_SETUP_TOKEN || '').trim();
    const isConfigured = requiredSetupSecret.length > 0;

    // Distinguish States:
    // State A: INITIALIZED - Active SuperAdmin exists
    // State B: UNINITIALIZED - 0 users exist, setup configured
    // State C: RECOVERY_REQUIRED - users exist, but no active SuperAdmin
    // State E: SETUP_CONFIGURATION_REQUIRED - 0 users, but no SETUP_SECRET configured
    const recoveryRequired = hasUsers && !hasActiveSuperAdmin;
    const needsSetup = !hasUsers && !hasActiveSuperAdmin;

    return apiSuccess({
      needsSetup: needsSetup && isConfigured,
      hasSuperAdmin: hasActiveSuperAdmin || hasUsers,
      hasActiveSuperAdmin,
      recoveryRequired,
      tokenRequired: true,
      setupConfigured: isConfigured,
      userCount,
    });
  } catch (err) {
    console.error('Setup status check error:', err);
    return apiError('Database service is initializing or unreachable. Please check server logs.', 503);
  }
}

export async function POST(request) {
  let connection = null;
  let lockAcquired = false;
  let lockName = 'dms_setup_lock';

  try {
    const body = await request.json();
    const fullName = (body.fullName || body.full_name || '').trim();
    const username = (body.username || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const confirmPassword = body.confirmPassword || body.confirm_password || '';
    const phone = (body.phone || '').trim();
    const clinicName = (body.clinicName || body.clinic_name || '').trim();
    const setupToken = (body.setupToken || body.setup_token || request.headers.get('x-setup-token') || '').trim();

    // 0. Authorization check (FAIL-CLOSED): setup is refused unless SETUP_SECRET / INITIAL_SETUP_TOKEN
    // is configured in the server environment AND the submitted token matches it.
    // Multi-process rate limiting: shared via MySQL audit_logs across workers, with in-memory fallback.
    // Prefer X-Real-IP (set by trusted Nginx reverse proxy) when TRUST_PROXY=true, else x-forwarded-for / loopback.
    const rawRealIp = request.headers.get('x-real-ip')?.trim();
    const rawFwd = request.headers.get('x-forwarded-for')?.split(',')[0].trim();
    const ip = (process.env.TRUST_PROXY === 'true' ? (rawRealIp || rawFwd) : (rawRealIp || rawFwd)) || '127.0.0.1';
    const now = Date.now();
    const attempts = (globalThis.__dmsSetupFailures = globalThis.__dmsSetupFailures || new Map());
    const recentMem = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
    let recentDbCount = 0;
    try {
      const dbFailRows = await query(
        `SELECT COUNT(*) AS cnt FROM audit_logs WHERE action = 'SETUP_AUTH_FAILURE' AND module = 'setup' AND ip_address = ? AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
        [ip]
      );
      recentDbCount = Number(dbFailRows[0]?.cnt || 0);
    } catch {
      // Fallback to in-memory counter if DB is unavailable
    }
    if (Math.max(recentMem.length, recentDbCount) >= 10) {
      return apiError('Too many failed setup attempts. Please wait 15 minutes before retrying.', 429);
    }
    const recordFailure = async () => {
      attempts.set(ip, [...recentMem, now]);
      await logAudit({
        userId: null,
        userName: 'Anonymous',
        action: 'SETUP_AUTH_FAILURE',
        module: 'setup',
        recordId: null,
        details: { reason: 'Invalid or missing setup token' },
        ipAddress: ip,
      });
    };

    const requiredSetupSecret = (process.env.SETUP_SECRET || process.env.INITIAL_SETUP_TOKEN || '').trim();
    if (requiredSetupSecret.length === 0) {
      return apiError('Setup is not enabled on this server: SETUP_SECRET (or INITIAL_SETUP_TOKEN) is not configured. The server administrator must configure it before the first SuperAdmin can be created.', 401);
    }
    const expectedBuf = Buffer.from(requiredSetupSecret);
    const givenBuf = Buffer.from(setupToken);
    if (!setupToken || givenBuf.length !== expectedBuf.length || !timingSafeEqual(givenBuf, expectedBuf)) {
      await recordFailure();
      return apiError('Unauthorized setup request: Invalid or missing setup authorization token. First-time provisioning requires an authorized initialization token.', 401);
    }

    // 1. Validation
    if (!fullName || !username || !email || !password) {
      return apiError('Full Name, Username, Email, and Password are required', 400);
    }

    if (username.length < 3) {
      return apiError('Username must be at least 3 characters long', 400);
    }

    if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
      return apiError('Username may only contain letters, numbers, dots, and underscores', 400);
    }

    if (!email.includes('@') || !email.includes('.')) {
      return apiError('Please provide a valid email address', 400);
    }

    if (password.length < 8) {
      return apiError('Password must be at least 8 characters long for clinical ERP security', 400);
    }

    if (password !== confirmPassword) {
      return apiError('Password and confirmation password do not match', 400);
    }

    // 2. Strict Check: If ANY SuperAdmin or user already exists, permanently reject!
    const existingAdmin = await query(`SELECT id FROM users WHERE LOWER(role) = 'superadmin' OR role = 'SuperAdmin' LIMIT 1`);
    const existingUser = await query(`SELECT id FROM users LIMIT 1`);
    if ((existingAdmin && existingAdmin.length > 0) || (existingUser && existingUser.length > 0)) {
      return apiError('Initial system setup is already completed. Public registration of SuperAdmin is permanently locked.', 403);
    }

    // Check unique email and username
    const duplicates = await query(
      `SELECT username, email FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1`,
      [username, email]
    );
    if (duplicates && duplicates.length > 0) {
      return apiError('Username or email is already registered in the system', 400);
    }

    // 3. Hash password
    const passwordHash = await hashPassword(password);

    // 4. Database Transaction with Scoped Mutex Lock
    connection = await pool.getConnection();

    // Dynamically scope lock name to active database name to prevent conflict across separate databases on the same MySQL server
    const [dbResult] = await connection.query(`SELECT DATABASE() as currentDb`);
    const dbName = dbResult[0]?.currentDb || 'dispensary_erp';
    lockName = `dms_setup_lock_${dbName}`;

    // Acquire named lock with 10 second timeout on dedicated connection
    const [lockRows] = await connection.query(`SELECT GET_LOCK(?, 10) as lockAcquired`, [lockName]);
    const acquired = lockRows && lockRows[0] && lockRows[0].lockAcquired === 1;
    if (!acquired) {
      return apiError('Setup operation is currently locked by another process or timed out. Please retry.', 429);
    }
    lockAcquired = true;

    await connection.beginTransaction();

    // Double check inside transaction with row lock
    const [txCheck] = await connection.query(`SELECT id FROM users LIMIT 1 FOR UPDATE`);
    if (txCheck && txCheck.length > 0) {
      await connection.rollback();
      return apiError('Setup already completed. Concurrency lock prevented duplicate SuperAdmin creation.', 403);
    }

    const [insertResult] = await connection.query(
      `INSERT INTO users (username, email, password_hash, full_name, phone, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'SuperAdmin', 'active', NOW(), NOW())`,
      [username, email, passwordHash, fullName, phone || null]
    );

    if (clinicName) {
      await connection.query(
        `UPDATE system_settings SET setting_value = ? WHERE setting_key = 'clinic_name'`,
        [clinicName]
      );
    }

    await connection.commit();

    const userAgent = request.headers.get('user-agent') || 'Browser Session';

    const sessionPayload = {
      id: insertResult.insertId,
      username,
      email,
      fullName,
      role: 'SuperAdmin',
      designationName: null,
      departmentName: null,
      branchName: null,
    };

    await setSessionCookie(sessionPayload, { ip, userAgent });

    await logAudit({
      userId: insertResult.insertId,
      userName: username,
      action: 'INITIAL_SUPERADMIN_SETUP',
      module: 'administration',
      recordId: insertResult.insertId,
      details: { username, email, fullName, role: 'SuperAdmin' },
    });

    return apiSuccess(
      { user: sessionPayload },
      'SuperAdmin account created and authenticated successfully! Redirecting to Dashboard...',
      201
    );
  } catch (err) {
    if (connection) {
      try { await connection.rollback(); } catch {}
    }
    console.error('SuperAdmin setup error:', err);
    return apiError('Initial setup failed: ' + err.message, 500);
  } finally {
    if (connection) {
      if (lockAcquired) {
        try { await connection.query(`SELECT RELEASE_LOCK(?)`, [lockName]); } catch {}
      }
      connection.release();
    }
  }
}

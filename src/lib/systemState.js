import { query } from './db.js';

/**
 * Single Authoritative System Initialization State Resolver
 * Resolves the system state according to:
 * - INITIALIZED: Active SuperAdmin exists in database
 * - UNINITIALIZED: 0 users exist and SETUP_SECRET is configured
 * - SETUP_CONFIGURATION_REQUIRED: 0 users exist but SETUP_SECRET is not configured
 * - RECOVERY_REQUIRED: Users exist in database but no active SuperAdmin exists
 * - DATABASE_UNAVAILABLE: Database connection or query failure
 */
export async function getSystemInitState() {
  try {
    const requiredSetupSecret = (process.env.SETUP_SECRET || process.env.INITIAL_SETUP_TOKEN || '').trim();
    const isConfigured = requiredSetupSecret.length > 0;

    const [adminRows, totalUsers] = await Promise.all([
      query(`SELECT COUNT(*) as adminCount FROM users WHERE (LOWER(role) = 'superadmin' OR role = 'SuperAdmin') AND (status = 'active' OR status IS NULL)`),
      query(`SELECT COUNT(*) as userCount FROM users`),
    ]);

    const adminCount = Number(adminRows[0]?.adminCount || 0);
    const userCount = Number(totalUsers[0]?.userCount || 0);

    const hasActiveSuperAdmin = adminCount > 0;
    const hasUsers = userCount > 0;

    if (hasActiveSuperAdmin) {
      return {
        status: 'INITIALIZED',
        hasActiveSuperAdmin: true,
        hasUsers,
        userCount,
        adminCount,
        needsSetup: false,
        setupConfigured: isConfigured,
      };
    }

    if (hasUsers && !hasActiveSuperAdmin) {
      return {
        status: 'RECOVERY_REQUIRED',
        hasActiveSuperAdmin: false,
        hasUsers: true,
        userCount,
        adminCount: 0,
        needsSetup: false,
        setupConfigured: isConfigured,
      };
    }

    if (!isConfigured) {
      return {
        status: 'SETUP_CONFIGURATION_REQUIRED',
        hasActiveSuperAdmin: false,
        hasUsers: false,
        userCount: 0,
        adminCount: 0,
        needsSetup: false,
        setupConfigured: false,
      };
    }

    return {
      status: 'UNINITIALIZED',
      hasActiveSuperAdmin: false,
      hasUsers: false,
      userCount: 0,
      adminCount: 0,
      needsSetup: true,
      setupConfigured: true,
    };
  } catch (err) {
    return {
      status: 'DATABASE_UNAVAILABLE',
      error: err.message,
      hasActiveSuperAdmin: false,
      hasUsers: false,
      userCount: 0,
      adminCount: 0,
      needsSetup: false,
      setupConfigured: false,
    };
  }
}

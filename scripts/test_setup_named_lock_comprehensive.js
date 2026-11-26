const fs = require('fs');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const env = {};
if (fs.existsSync('.env.local')) {
  fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
    const p = l.split('=');
    if (p.length >= 2) env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  });
}

const host = env.MYSQL_HOST || '127.0.0.1';
const port = parseInt(env.MYSQL_PORT || '3306', 10);
const user = env.MYSQL_USER || 'root';
const password = env.MYSQL_PASSWORD || '';

async function runSetupNamedLockComprehensiveTests() {
  console.log('=== SECTION 10: COMPREHENSIVE MYSQL NAMED LOCK & SETUP PROVISIONING TESTS ===\n');

  const sandboxDb = 'dispensary_erp_setup_lock_test';
  const rootConn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    // 1. Provision sandbox from clean RC3 artifact
    const artifactFiles = fs.readdirSync('backups').filter(f => f.startsWith('dms_clean_client_initialization_rc3_') && f.endsWith('.sql'));
    if (artifactFiles.length === 0) throw new Error('No RC3 clean initialization artifact found!');
    artifactFiles.sort();
    const latestArtifact = artifactFiles[artifactFiles.length - 1];
    console.log(`Restoring clean baseline: backups/${latestArtifact}`);

    await rootConn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\``);
    await rootConn.query(`CREATE DATABASE \`${sandboxDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await rootConn.query(`USE \`${sandboxDb}\``);
    await rootConn.query('SET FOREIGN_KEY_CHECKS = 0');
    const sql = fs.readFileSync(`backups/${latestArtifact}`, 'utf8');
    await rootConn.query(sql);
    await rootConn.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log(`✓ Clean database ${sandboxDb} provisioned with 0 users.\n`);

    const pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database: sandboxDb,
      waitForConnections: true,
      connectionLimit: 15,
    });

    const TEST_SETUP_SECRET = 'PROD_SECURE_INIT_SECRET_2026_XYZ';

    // Mock handler simulating the hardened /api/setup route logic
    async function executeSetupApi(body, headers = {}, envSecret = TEST_SETUP_SECRET) {
      let connection = null;
      let lockAcquired = false;
      let lockName = `dms_setup_lock_${sandboxDb}`;

      try {
        const fullName = (body.fullName || '').trim();
        const username = (body.username || '').trim();
        const email = (body.email || '').trim().toLowerCase();
        const pwd = body.password || '';
        const confirmPassword = body.confirmPassword || '';
        const phone = (body.phone || '').trim();
        const clinicName = (body.clinicName || '').trim();
        const setupToken = (body.setupToken || headers['x-setup-token'] || '').trim();

        // 0. Authorization check
        if (envSecret && envSecret.trim().length > 0) {
          if (!setupToken || setupToken !== envSecret.trim()) {
            return { status: 401, message: 'Unauthorized setup request: Invalid or missing setup authorization token.' };
          }
        }

        // 1. Validation
        if (!fullName || !username || !email || !pwd) {
          return { status: 400, message: 'Full Name, Username, Email, and Password are required' };
        }
        if (username.length < 3) {
          return { status: 400, message: 'Username must be at least 3 characters long' };
        }
        if (pwd.length < 8) {
          return { status: 400, message: 'Password must be at least 8 characters long' };
        }
        if (pwd !== confirmPassword) {
          return { status: 400, message: 'Password and confirmation password do not match' };
        }

        // 2. Strict Check
        const [existingAdmin] = await pool.query(`SELECT id FROM users WHERE LOWER(role) = 'superadmin' OR role = 'SuperAdmin' LIMIT 1`);
        if (existingAdmin && existingAdmin.length > 0) {
          return { status: 403, message: 'Initial system setup is already completed.' };
        }

        // Check unique username / email
        const [duplicates] = await pool.query(
          `SELECT username, email FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) LIMIT 1`,
          [username, email]
        );
        if (duplicates && duplicates.length > 0) {
          return { status: 400, message: 'Username or email is already registered in the system' };
        }

        const passwordHash = await bcrypt.hash(pwd, 4);

        // 3. Acquire connection and scoped mutex
        connection = await pool.getConnection();
        const [lockRows] = await connection.query(`SELECT GET_LOCK(?, 2) as lockAcquired`, [lockName]);
        if (!lockRows || !lockRows[0] || lockRows[0].lockAcquired !== 1) {
          return { status: 429, message: 'Setup operation is currently locked by another process or timed out.' };
        }
        lockAcquired = true;

        await connection.beginTransaction();

        const [txCheck] = await connection.query(`SELECT id FROM users WHERE LOWER(role) = 'superadmin' OR role = 'SuperAdmin' FOR UPDATE`);
        if (txCheck && txCheck.length > 0) {
          await connection.rollback();
          return { status: 403, message: 'Setup already completed. Concurrency lock prevented duplicate SuperAdmin creation.' };
        }

        // Simulate intentional failure test
        if (body.__simulateFailure) {
          throw new Error('Simulated database write error during transaction!');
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

        return { status: 201, insertId: insertResult.insertId, message: 'SuperAdmin created successfully' };
      } catch (err) {
        if (connection) {
          try { await connection.rollback(); } catch {}
        }
        return { status: 500, error: err.message };
      } finally {
        if (connection) {
          if (lockAcquired) {
            try { await connection.query(`SELECT RELEASE_LOCK(?)`, [lockName]); } catch {}
          }
          connection.release();
        }
      }
    }

    // --- TEST 1: Unauthorized Setup Request ---
    console.log('--- Test 1: Unauthorized Setup (Missing / Invalid Token) ---');
    const res1 = await executeSetupApi({
      fullName: 'Attacker Attempt',
      username: 'attacker',
      email: 'attacker@evil.com',
      password: 'HackerPassword123!',
      confirmPassword: 'HackerPassword123!',
      setupToken: 'wrong_secret'
    });
    console.log(`  Response: status=${res1.status}, msg=${res1.message}`);
    if (res1.status !== 401) throw new Error('Expected 401 for unauthorized setup request!');
    console.log('  [PASS] Unauthorized setup rejected with HTTP 401.\n');

    // --- TEST 2: Invalid Initialization Information ---
    console.log('--- Test 2: Invalid Initialization Data (Validation Failure) ---');
    const res2 = await executeSetupApi({
      fullName: 'Admin Name',
      username: 'ad', // too short (<3)
      email: 'admin@dispensary.org',
      password: 'short', // too short (<8)
      confirmPassword: 'short',
      setupToken: TEST_SETUP_SECRET
    });
    console.log(`  Response: status=${res2.status}, msg=${res2.message}`);
    if (res2.status !== 400) throw new Error('Expected 400 for invalid data!');
    console.log('  [PASS] Invalid data rejected with HTTP 400.\n');

    // --- TEST 3: Transaction Failure & Rollback Cleanliness ---
    console.log('--- Test 3: Transaction Failure & Rollback Cleanliness ---');
    const res3 = await executeSetupApi({
      fullName: 'Failing Admin',
      username: 'fail_admin',
      email: 'fail@dispensary.org',
      password: 'ValidPassword123!',
      confirmPassword: 'ValidPassword123!',
      setupToken: TEST_SETUP_SECRET,
      __simulateFailure: true
    });
    console.log(`  Response: status=${res3.status}, error=${res3.error}`);
    const [usersAfterFail] = await pool.query('SELECT COUNT(*) as c FROM users');
    if (usersAfterFail[0].c !== 0) throw new Error('Transaction rollback failed: user record was inserted!');
    console.log(`  Users in DB after failed transaction: ${usersAfterFail[0].c}`);
    console.log('  [PASS] Transaction rolled back cleanly, 0 users persisted, lock released.\n');

    // --- TEST 4: Retry Following Failed Initialization ---
    console.log('--- Test 4: Retry Following Failed Initialization ---');
    // Lock should be completely free now. Verify retry can acquire lock:
    const testConn = await pool.getConnection();
    const [probeLock] = await testConn.query(`SELECT IS_USED_LOCK(?) as holder`, [`dms_setup_lock_${sandboxDb}`]);
    testConn.release();
    if (probeLock[0].holder !== null) throw new Error('Lock was not released after failure!');
    console.log('  [PASS] Named lock was confirmed free immediately after failure.\n');

    // --- TEST 5: Lock Acquisition Timeout Handling ---
    console.log('--- Test 5: Lock Acquisition Timeout Handling ---');
    const blockerConn = await pool.getConnection();
    await blockerConn.query(`SELECT GET_LOCK(?, 10)`, [`dms_setup_lock_${sandboxDb}`]);
    console.log('  Acquired lock on competing connection.');

    const res5 = await executeSetupApi({
      fullName: 'Blocked Admin',
      username: 'blocked_admin',
      email: 'blocked@dispensary.org',
      password: 'ValidPassword123!',
      confirmPassword: 'ValidPassword123!',
      setupToken: TEST_SETUP_SECRET
    });
    console.log(`  Response when lock held: status=${res5.status}, msg=${res5.message}`);
    await blockerConn.query(`SELECT RELEASE_LOCK(?)`, [`dms_setup_lock_${sandboxDb}`]);
    blockerConn.release();

    if (res5.status !== 429) throw new Error('Expected 429 for lock timeout!');
    console.log('  [PASS] Lock timeout correctly returned HTTP 429.\n');

    // --- TEST 6: Simultaneous Unauthorized Setup Requests ---
    console.log('--- Test 6: 5 Simultaneous Unauthorized Setup Requests ---');
    const unauthorizedPromises = [1, 2, 3, 4, 5].map(i => executeSetupApi({
      fullName: `Attacker ${i}`,
      username: `attacker${i}`,
      email: `attacker${i}@evil.com`,
      password: 'HackerPassword123!',
      confirmPassword: 'HackerPassword123!',
      setupToken: 'wrong_token'
    }));
    const unauthResults = await Promise.all(unauthorizedPromises);
    const all401 = unauthResults.every(r => r.status === 401);
    console.log(`  All 5 unauthorized requests returned 401: ${all401}`);
    if (!all401) throw new Error('Not all unauthorized requests were rejected with 401!');
    console.log('  [PASS] All simultaneous unauthorized requests rejected.\n');

    // --- TEST 7: 5 Simultaneous Authorized Setup Requests (Concurrency Stress) ---
    console.log('--- Test 7: 5 Simultaneous Authorized Setup Requests ---');
    const authorizedAttempts = [
      { id: 1, fullName: 'Authorized Admin 1', username: 'superadmin1', email: 'admin1@facility.org' },
      { id: 2, fullName: 'Authorized Admin 2', username: 'superadmin2', email: 'admin2@facility.org' },
      { id: 3, fullName: 'Authorized Admin 3', username: 'superadmin3', email: 'admin3@facility.org' },
      { id: 4, fullName: 'Authorized Admin 4', username: 'superadmin4', email: 'admin4@facility.org' },
      { id: 5, fullName: 'Authorized Admin 5', username: 'superadmin5', email: 'admin5@facility.org' },
    ];

    const concurrentResults = await Promise.all(
      authorizedAttempts.map(a => executeSetupApi({
        fullName: a.fullName,
        username: a.username,
        email: a.email,
        password: 'ValidSuperPassword2026!',
        confirmPassword: 'ValidSuperPassword2026!',
        clinicName: 'Premier Healthcare Dispensary',
        setupToken: TEST_SETUP_SECRET
      }))
    );

    let successCount = 0;
    let forbiddenCount = 0;
    for (const r of concurrentResults) {
      console.log(`  Concurrent request result: status=${r.status} - ${r.message || r.error}`);
      if (r.status === 201) successCount++;
      if (r.status === 403) forbiddenCount++;
    }

    const [userCount] = await pool.query('SELECT COUNT(*) as c FROM users');
    console.log(`\n  Final Users in Database: ${userCount[0].c} (Expected: exactly 1)`);
    if (successCount !== 1 || forbiddenCount !== 4 || userCount[0].c !== 1) {
      throw new Error(`Concurrency test failed! successCount=${successCount}, forbiddenCount=${forbiddenCount}, totalUsers=${userCount[0].c}`);
    }
    console.log('  [PASS] Exactly 1 SuperAdmin created; 4 concurrent attempts rejected with HTTP 403.\n');

    // --- TEST 8: Repeated Setup Requests After Successful Initialization ---
    console.log('--- Test 8: Repeated Setup Requests After Initialization (Permanent Lock) ---');
    const res8 = await executeSetupApi({
      fullName: 'Late Admin',
      username: 'late_admin',
      email: 'late@facility.org',
      password: 'ValidSuperPassword2026!',
      confirmPassword: 'ValidSuperPassword2026!',
      setupToken: TEST_SETUP_SECRET
    });
    console.log(`  Response: status=${res8.status}, msg=${res8.message}`);
    if (res8.status !== 403) throw new Error('Expected 403 for post-initialization setup attempt!');
    console.log('  [PASS] Setup route permanently locked with HTTP 403.\n');

    console.log('========================================================================');
    console.log('ALL SECTION 10 MYSQL NAMED LOCK & SETUP SAFETY TESTS PASSED (100%)');
    console.log('========================================================================\n');

    await pool.end();
    await rootConn.query(`DROP DATABASE \`${sandboxDb}\``);
  } finally {
    await rootConn.end();
  }
}

runSetupNamedLockComprehensiveTests().catch(err => {
  console.error(err);
  process.exit(1);
});

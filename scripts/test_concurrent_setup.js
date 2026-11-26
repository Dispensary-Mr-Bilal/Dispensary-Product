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

async function runConcurrentSetupTest() {
  console.log('=== TESTING CONCURRENT SETUP IN ISOLATED SANDBOX ===\n');

  const sandboxDb = 'dispensary_erp_concurrent_setup_test';
  const rootConn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    // 1. Provision sandbox from clean RC3 artifact
    const artifactFiles = fs.readdirSync('backups').filter(f => f.startsWith('dms_clean_client_initialization_rc3_') && f.endsWith('.sql'));
    if (artifactFiles.length === 0) throw new Error('No RC3 clean initialization artifact found!');
    artifactFiles.sort();
    const latestArtifact = artifactFiles[artifactFiles.length - 1];
    console.log(`Using initialization artifact: backups/${latestArtifact}`);

    await rootConn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\``);
    await rootConn.query(`CREATE DATABASE \`${sandboxDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await rootConn.query(`USE \`${sandboxDb}\``);
    await rootConn.query('SET FOREIGN_KEY_CHECKS = 0');
    const sql = fs.readFileSync(`backups/${latestArtifact}`, 'utf8');
    await rootConn.query(sql);
    await rootConn.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log(`✓ Sandbox database ${sandboxDb} provisioned with 0 users.\n`);

    // Create a pool pointing to this sandbox DB
    const sandboxPool = mysql.createPool({
      host,
      port,
      user,
      password,
      database: sandboxDb,
      waitForConnections: true,
      connectionLimit: 10,
    });

    // We simulate the setup handler logic with 5 concurrent requests:
    // To ensure rock-solid concurrency safety, let's see how the handler behaves:
    async function simulateSetupRequest(reqId, adminPayload) {
      let conn = null;
      try {
        // Step 1: Pre-check
        const [existing] = await sandboxPool.query(`SELECT id FROM users WHERE LOWER(role) = 'superadmin' OR role = 'SuperAdmin' LIMIT 1`);
        if (existing && existing.length > 0) {
          return { reqId, status: 403, message: 'Initial system setup is already completed.' };
        }

        // Step 2: Named lock or transaction lock
        conn = await sandboxPool.getConnection();
        
        // Use GET_LOCK to ensure single-flight execution across concurrent setup attempts
        const [lockRes] = await conn.query(`SELECT GET_LOCK('dms_setup_lock', 5) as lockAcquired`);
        if (!lockRes[0]?.lockAcquired) {
          return { reqId, status: 429, message: 'Concurrent setup in progress.' };
        }

        try {
          await conn.beginTransaction();

          const [txCheck] = await conn.query(`SELECT id FROM users WHERE LOWER(role) = 'superadmin' OR role = 'SuperAdmin' FOR UPDATE`);
          if (txCheck && txCheck.length > 0) {
            await conn.rollback();
            return { reqId, status: 403, message: 'Setup already completed. Concurrency lock prevented duplicate SuperAdmin creation.' };
          }

          const passwordHash = await bcrypt.hash(adminPayload.password, 4); // fast rounds for test
          const [insertRes] = await conn.query(
            `INSERT INTO users (username, email, password_hash, full_name, phone, role, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'SuperAdmin', 'active', NOW(), NOW())`,
            [adminPayload.username, adminPayload.email, passwordHash, adminPayload.fullName, adminPayload.phone]
          );

          await conn.commit();
          return { reqId, status: 201, insertId: insertRes.insertId, message: 'SuperAdmin created' };
        } finally {
          await conn.query(`SELECT RELEASE_LOCK('dms_setup_lock')`);
        }
      } catch (err) {
        if (conn) {
          try { await conn.rollback(); } catch {}
        }
        return { reqId, status: 500, error: err.message };
      } finally {
        if (conn) conn.release();
      }
    }

    const concurrentAttempts = [
      { id: 1, payload: { fullName: 'Admin One', username: 'admin1', email: 'admin1@dispensary.org', password: 'Password1!', phone: '111' } },
      { id: 2, payload: { fullName: 'Admin Two', username: 'admin2', email: 'admin2@dispensary.org', password: 'Password2!', phone: '222' } },
      { id: 3, payload: { fullName: 'Admin Three', username: 'admin3', email: 'admin3@dispensary.org', password: 'Password3!', phone: '333' } },
      { id: 4, payload: { fullName: 'Admin Four', username: 'admin4', email: 'admin4@dispensary.org', password: 'Password4!', phone: '444' } },
      { id: 5, payload: { fullName: 'Admin Five', username: 'admin5', email: 'admin5@dispensary.org', password: 'Password5!', phone: '555' } },
    ];

    console.log('Firing 5 simultaneous concurrent setup requests...');
    const results = await Promise.all(
      concurrentAttempts.map(a => simulateSetupRequest(a.id, a.payload))
    );

    console.log('\nConcurrent Setup Results:');
    let successCount = 0;
    let forbiddenCount = 0;
    for (const r of results) {
      console.log(`  Req #${r.reqId}: Status ${r.status} - ${r.message || r.error}`);
      if (r.status === 201) successCount++;
      if (r.status === 403) forbiddenCount++;
    }

    const [userRows] = await sandboxPool.query(`SELECT id, username, email, role FROM users`);
    console.log(`\nFinal Users in Database: ${userRows.length} (Expected: exactly 1)`);
    console.log('Registered User:', userRows);

    if (successCount === 1 && forbiddenCount === 4 && userRows.length === 1) {
      console.log('\n[PASS] Concurrency lock successfully permitted exactly 1 SuperAdmin creation and rejected 4 duplicate attempts with HTTP 403.');
    } else {
      throw new Error(`Concurrency test failed! successCount=${successCount}, forbiddenCount=${forbiddenCount}, totalUsers=${userRows.length}`);
    }

    await sandboxPool.end();
    await rootConn.query(`DROP DATABASE \`${sandboxDb}\``);
  } finally {
    await rootConn.end();
  }
}

runConcurrentSetupTest().catch(err => {
  console.error(err);
  process.exit(1);
});

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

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

async function main() {
  console.log('=== GENERATING CLEAN CREDENTIAL-FREE CLIENT INITIALIZATION ARTIFACT ===\n');

  const sourceBackupPath = path.join(__dirname, '..', 'backups', 'dms_v1_0_0_rc1_final_clean_database_1795709697660.sql');
  if (!fs.existsSync(sourceBackupPath)) {
    throw new Error(`Source backup not found at ${sourceBackupPath}`);
  }

  const rawSql = fs.readFileSync(sourceBackupPath, 'utf8');

  // Remove any INSERT INTO `users` or INSERT INTO users statements
  // Also ensure header comments reflect DMS RC3 Clean Client Initialization
  const lines = rawSql.split(/\r?\n/);
  const filteredLines = [];
  let skippingUsersInsert = false;

  for (let line of lines) {
    if (/^INSERT\s+INTO\s+[`]?users[`]?/i.test(line)) {
      skippingUsersInsert = true;
      continue;
    }
    if (skippingUsersInsert) {
      if (line.endsWith(';') || /^UNLOCK\s+TABLES;/i.test(line) || /^--/i.test(line) || /^DROP\s+TABLE/i.test(line) || /^CREATE\s+TABLE/i.test(line)) {
        skippingUsersInsert = false;
        if (!line.endsWith(';') || /^UNLOCK\s+TABLES;/i.test(line) || /^--/i.test(line) || /^DROP/i.test(line) || /^CREATE/i.test(line)) {
          filteredLines.push(line);
        }
      }
      continue;
    }
    filteredLines.push(line);
  }

  const timestamp = Date.now();
  const artifactFilename = `dms_clean_client_initialization_rc3_${timestamp}.sql`;
  const artifactPath = path.join(__dirname, '..', 'backups', artifactFilename);

  const header = `-- ====================================================================
-- DMS — Dispensary Management System
-- Clean Client Initialization Schema & Master Baseline Seed
-- Release: dms-v1.0.0-rc.3 (Pre-Production Preparation)
-- Generated: ${new Date().toISOString()}
-- Baseline Rows: 449 across 5 populated tables (0 users, 0 operational records)
-- Tables: 53 schema tables (48 empty tables ready for client setup)
-- ====================================================================\n\n`;

  const finalSql = header + filteredLines.join('\n');
  fs.writeFileSync(artifactPath, finalSql, 'utf8');

  const stats = fs.statSync(artifactPath);
  const fileBuffer = fs.readFileSync(artifactPath);
  const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  console.log(`Artifact generated: backups/${artifactFilename}`);
  console.log(`Byte Size: ${stats.size} bytes`);
  console.log(`SHA-256 Checksum: ${sha256}\n`);

  // Verify by restoring into an isolated sandbox
  console.log('--- Verifying Isolated Sandbox Restoration ---');
  const sandboxDb = `dispensary_erp_clean_init_test_${timestamp}`;
  const conn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    await conn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\``);
    await conn.query(`CREATE DATABASE \`${sandboxDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${sandboxDb}\``);
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query(finalSql);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    const [tables] = await conn.query('SHOW TABLES');
    const tableNames = tables.map(r => Object.values(r)[0]);
    console.log(`Total Tables Restored: ${tableNames.length} (Expected: 53)`);
    if (tableNames.length !== 53) {
      throw new Error(`Expected 53 tables, found ${tableNames.length}`);
    }

    let populatedCount = 0;
    let emptyCount = 0;
    let totalRows = 0;
    const populatedDetails = {};

    for (const t of tableNames) {
      const [cntRes] = await conn.query(`SELECT COUNT(*) as c FROM \`${t}\``);
      const c = cntRes[0].c;
      totalRows += c;
      if (c > 0) {
        populatedCount++;
        populatedDetails[t] = c;
      } else {
        emptyCount++;
      }
    }

    console.log(`Populated Tables: ${populatedCount} (Expected: 5)`);
    console.log(`Empty Tables: ${emptyCount} (Expected: 48)`);
    console.log(`Total Baseline Rows: ${totalRows} (Expected: 449)`);
    console.log('Populated Table Breakdown:', JSON.stringify(populatedDetails, null, 2));

    const expectedBreakdown = {
      role_permissions: 400,
      roles: 15,
      chart_of_accounts: 22,
      system_settings: 11,
      branches: 1
    };

    let match = true;
    for (const [tbl, exp] of Object.entries(expectedBreakdown)) {
      if (populatedDetails[tbl] !== exp) {
        console.error(`Mismatch on ${tbl}: expected ${exp}, got ${populatedDetails[tbl]}`);
        match = false;
      }
    }

    if (!match || populatedCount !== 5 || emptyCount !== 48 || totalRows !== 449) {
      throw new Error('Baseline verification failed against 449 rows / 5 populated / 48 empty tables specification.');
    }

    // Verify 0 users, 0 sessions, 0 login attempts, 0 audit logs
    const [userRows] = await conn.query('SELECT COUNT(*) as c FROM users');
    const [sessionRows] = await conn.query('SELECT COUNT(*) as c FROM user_sessions');
    const [loginAttemptRows] = await conn.query('SELECT COUNT(*) as c FROM login_attempts');
    const [auditRows] = await conn.query('SELECT COUNT(*) as c FROM audit_logs');

    console.log(`\nZero-Credential Verification:`);
    console.log(`  users: ${userRows[0].c}`);
    console.log(`  user_sessions: ${sessionRows[0].c}`);
    console.log(`  login_attempts: ${loginAttemptRows[0].c}`);
    console.log(`  audit_logs: ${auditRows[0].c}`);

    if (userRows[0].c !== 0 || sessionRows[0].c !== 0 || loginAttemptRows[0].c !== 0 || auditRows[0].c !== 0) {
      throw new Error('Operational tables are not completely empty!');
    }

    console.log('\n[SUCCESS] Clean Client Initialization Artifact perfectly verified.');

    // Save metadata file alongside artifact
    const metaPath = path.join(__dirname, '..', 'backups', `dms_clean_client_initialization_rc3_${timestamp}.meta.json`);
    const meta = {
      filename: artifactFilename,
      timestamp: new Date().toISOString(),
      sizeBytes: stats.size,
      sha256: sha256,
      tableCount: tableNames.length,
      populatedTableCount: populatedCount,
      emptyTableCount: emptyCount,
      totalRows: totalRows,
      tableBreakdown: populatedDetails
    };
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
    console.log(`Metadata saved: backups/dms_clean_client_initialization_rc3_${timestamp}.meta.json`);

    await conn.query(`DROP DATABASE \`${sandboxDb}\``);
  } finally {
    await conn.end();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

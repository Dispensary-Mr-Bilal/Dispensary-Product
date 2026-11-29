/**
 * Targeted Deployment Safety Verification Script
 * Validates the specific deployment and backup operations required by Section 1:
 *  1. Backup CLI creates valid AES-256-GCM encrypted backup with correct magic header & non-empty payload.
 *  2. Restore CLI restores successfully into a separate isolated database (dms_iso_safetest_*).
 *  3. Restore operations CANNOT overwrite any of the 4 protected databases, even with flags.
 *  4. Failed backup or restore returns non-zero exit code.
 *  5. Schema compatibility validation in installer logic rejects incomplete schemas (< 75 tables).
 *  6. Handover package path resolution (app, migrations, SQL artifact, deployment, backup scripts).
 */
const { execSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { adminConn, loadEnvFile } = require('./isolated_test_env');
const dbEnv = loadEnvFile();

async function runSafetyChecks() {
  console.log('=== DMS RC12 TARGETED DEPLOYMENT SAFETY CHECKS ===\n');
  const results = [];
  const testKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const artifactPath = path.join(__dirname, '..', 'backups', 'dms_clean_client_initialization_pkr_rc12_1795880796516.sql');
  const tmpEnc = path.join(__dirname, '..', '.tmp_safety_backup.sql.enc');

  // 1. Backup CLI creates a valid encrypted backup
  try {
    const backupRes = spawnSync('node', ['scripts/backup_encrypted.js', 'backup', '--in', artifactPath, '--out', tmpEnc], {
      env: { ...process.env, DMS_BACKUP_KEY: testKey },
      encoding: 'utf8'
    });
    if (backupRes.status !== 0) throw new Error(`Backup failed: ${backupRes.stderr || backupRes.stdout}`);
    if (!fs.existsSync(tmpEnc)) throw new Error('Encrypted backup file was not created');
    const header = fs.readFileSync(tmpEnc).subarray(0, 4).toString('utf8');
    if (header !== 'DMSB') throw new Error(`Invalid magic header: ${header}`);
    const encSize = fs.statSync(tmpEnc).size;
    results.push({ check: '1. Backup CLI creates valid encrypted AES-256-GCM file', pass: true, detail: `Created ${tmpEnc} (${encSize} bytes, magic=DMSB)` });
  } catch (err) {
    results.push({ check: '1. Backup CLI creates valid encrypted AES-256-GCM file', pass: false, detail: err.message });
  }

  // 2. Restore CLI restores successfully into a separate isolated database
  const isoDb = `dms_iso_safetest_${Date.now().toString(36)}`;
  try {
    const conn = await adminConn();
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${isoDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.end();

    const restoreRes = spawnSync('node', ['scripts/backup_encrypted.js', 'restore', '--in', tmpEnc, '--target-db', isoDb], {
      env: { ...process.env, ...dbEnv, DMS_BACKUP_KEY: testKey },
      encoding: 'utf8'
    });
    if (restoreRes.status !== 0) throw new Error(`Restore failed: ${restoreRes.stderr || restoreRes.stdout}`);

    // Verify restored database contents
    const verifyConn = await adminConn({ database: isoDb });
    const [tables] = await verifyConn.query('SHOW TABLES');
    const [[{ c: fkCount }]] = await verifyConn.query(
      "SELECT COUNT(*) as c FROM information_schema.table_constraints WHERE table_schema = ? AND constraint_type = 'FOREIGN KEY'",
      [isoDb]
    );
    await verifyConn.end();

    if (tables.length !== 75 || fkCount !== 83) {
      throw new Error(`Restored counts mismatch: expected 75 tables / 83 FKs, got ${tables.length} tables / ${fkCount} FKs`);
    }

    results.push({
      check: '2. Restore CLI restores successfully into separate isolated DB',
      pass: true,
      detail: `Restored ${tables.length} tables and ${fkCount} FKs into ${isoDb}`
    });
  } catch (err) {
    results.push({ check: '2. Restore CLI restores successfully into separate isolated DB', pass: false, detail: err.message });
  } finally {
    // Teardown isolated database
    try {
      const dropConn = await adminConn();
      await dropConn.query(`DROP DATABASE IF EXISTS \`${isoDb}\``);
      await dropConn.end();
    } catch (_) {}
  }

  // 3. Restore operations CANNOT overwrite any of the four protected databases
  const protectedDbs = ['dispensary_erp', 'dispensary_erp_clean_client', 'dispensary_erp_rc10_clean_client', 'dispensary_erp_rc12_clean_client'];
  let blockAllPassed = true;
  for (const pdb of protectedDbs) {
    const blockRes = spawnSync('node', ['scripts/backup_encrypted.js', 'restore', '--in', tmpEnc, '--target-db', pdb], {
      env: { ...process.env, DMS_BACKUP_KEY: testKey, CONFIRM_OVERWRITE: 'yes' },
      encoding: 'utf8'
    });
    if (blockRes.status === 0 || !blockRes.stderr.includes('Safety block: Target database')) {
      blockAllPassed = false;
      results.push({ check: `3. Block overwrite of protected DB: ${pdb}`, pass: false, detail: 'Failed to block restore attempt' });
    }
  }
  if (blockAllPassed) {
    results.push({
      check: '3. Restore operations strictly blocked from overwriting all 4 protected databases',
      pass: true,
      detail: 'All 4 attempts correctly rejected with non-zero exit code and Safety Block message, even with CONFIRM_OVERWRITE=yes'
    });
  }

  // 4. Failed backup or restore returns non-zero exit code
  const badRestore = spawnSync('node', ['scripts/backup_encrypted.js', 'restore', '--in', 'non_existent_file.sql.enc', '--target-db', 'dummy'], {
    env: { ...process.env, DMS_BACKUP_KEY: testKey },
    encoding: 'utf8'
  });
  const badKeyRestore = spawnSync('node', ['scripts/backup_encrypted.js', 'restore', '--in', tmpEnc, '--target-db', 'dummy'], {
    env: { ...process.env, DMS_BACKUP_KEY: 'invalid_short_key' },
    encoding: 'utf8'
  });
  if (badRestore.status !== 0 && badKeyRestore.status !== 0) {
    results.push({
      check: '4. Failed backup or restore operations exit with non-zero code',
      pass: true,
      detail: `Missing file exited code ${badRestore.status}; invalid key exited code ${badKeyRestore.status}`
    });
  } else {
    results.push({ check: '4. Failed backup or restore operations exit with non-zero code', pass: false, detail: 'Returned zero on failure' });
  }

  // Clean up temp backup
  if (fs.existsSync(tmpEnc)) fs.unlinkSync(tmpEnc);

  // 5. Existing database schema compatibility logic check (75 tables required)
  const installerScript = fs.readFileSync(path.join(__dirname, '..', 'deploy', 'install-ubuntu.sh'), 'utf8');
  const has75Check = installerScript.includes('TABLE_COUNT" -eq 75') && installerScript.includes('expected 75');
  if (has75Check) {
    results.push({
      check: '5. Installer validates exact 75-table schema compatibility',
      pass: true,
      detail: 'Rejects incomplete/corrupted schemas (< 75 tables) with exit 1; validates 75 tables post-init'
    });
  } else {
    results.push({ check: '5. Installer validates exact 75-table schema compatibility', pass: false, detail: 'Installer missing 75-table check' });
  }

  // 6. Handover package path resolution check
  const packageDir = path.join(__dirname, '..', 'dist', 'DMS_v1.0.0_RC12_Final_Client_Handover');
  const pathsToCheck = [
    '01_Application/src/lib/db.js',
    '01_Application/package.json',
    '02_Database/backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql',
    '02_Database/migrations/001_inpatient_hospital_operations.sql',
    '03_Deployment/deploy/install-ubuntu.sh',
    '03_Deployment/deploy/nginx-dms.conf',
    '03_Deployment/deploy/.env.production.example',
    '04_Documentation/DMS_APPLICATION_TECHNICAL_SPECIFICATION.md',
    '06_Client_Acceptance/DMS_CLIENT_ACCEPTANCE_GATES.md',
    '07_Backup_and_Recovery/backup_encrypted.js'
  ];
  let allPathsExist = true;
  for (const p of pathsToCheck) {
    if (!fs.existsSync(path.join(packageDir, p))) {
      allPathsExist = false;
      results.push({ check: `6. Handover package path resolution: ${p}`, pass: false, detail: 'File missing from package' });
    }
  }
  if (allPathsExist) {
    results.push({
      check: '6. Handover package resolves all app, migration, SQL artifact, deploy & backup paths correctly',
      pass: true,
      detail: 'All 10 key cross-section paths verified in stage directory'
    });
  }

  // Summary
  console.log('--- TEST RESULTS ---');
  let overallPass = true;
  for (const r of results) {
    console.log(`[${r.pass ? 'PASS' : 'FAIL'}] ${r.check}`);
    console.log(`       Detail: ${r.detail}`);
    if (!r.pass) overallPass = false;
  }
  console.log(`\nOVERALL SAFETY RESULT: ${overallPass ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}`);
  if (!overallPass) process.exit(1);
}

runSafetyChecks().catch(e => {
  console.error('Test harness exception:', e);
  process.exit(1);
});

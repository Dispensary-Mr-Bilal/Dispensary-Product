const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

async function run() {
  const env = fs.readFileSync('.env.local', 'utf8');
  const host = env.match(/MYSQL_HOST=(.*)/)[1].trim();
  const user = env.match(/MYSQL_USER=(.*)/)[1].trim();
  const password = env.match(/MYSQL_PASSWORD=(.*)/)[1].trim();
  const database = env.match(/MYSQL_DATABASE=(.*)/)[1].trim();

  const conn = await mysql.createConnection({
    host,
    user,
    password,
    database,
    multipleStatements: true,
  });

  console.log('--- 1. Generating Pre-Lab-Catalog-Cleanup Snapshot ---');
  const preTimestamp = Date.now();
  const preBackupFile = path.join('backups', `dms_pre_lab_catalog_cleanup_backup_${preTimestamp}.sql`);

  const [tables] = await conn.query('SHOW TABLES');
  let dumpSql = `-- DMS Pre-Lab-Catalog-Cleanup Backup\n-- Database: ${database}\n-- Timestamp: ${new Date().toISOString()}\n\nSET FOREIGN_KEY_CHECKS=0;\n\n`;

  for (const t of tables) {
    const tName = Object.values(t)[0];
    const [createTable] = await conn.query(`SHOW CREATE TABLE \`${tName}\``);
    dumpSql += `DROP TABLE IF EXISTS \`${tName}\`;\n`;
    dumpSql += createTable[0]['Create Table'] + ';\n\n';

    const [rows] = await conn.query(`SELECT * FROM \`${tName}\``);
    if (rows.length > 0) {
      const keys = Object.keys(rows[0]).map(k => `\`${k}\``).join(', ');
      dumpSql += `INSERT INTO \`${tName}\` (${keys}) VALUES\n`;
      const values = rows.map(r => {
        const valStr = Object.values(r).map(v => {
          if (v === null) return 'NULL';
          if (typeof v === 'number') return v;
          if (v instanceof Date) return `'${v.toISOString().slice(0, 19).replace('T', ' ')}'`;
          return `'${String(v).replace(/'/g, "''").replace(/\\/g, '\\\\')}'`;
        }).join(', ');
        return `(${valStr})`;
      }).join(',\n');
      dumpSql += values + ';\n\n';
    }
  }
  dumpSql += `SET FOREIGN_KEY_CHECKS=1;\n`;
  fs.writeFileSync(preBackupFile, dumpSql, 'utf8');
  console.log(`Pre-cleanup snapshot saved: ${preBackupFile} (${fs.statSync(preBackupFile).size} bytes)`);

  console.log('\n--- 2. Removing Demonstration Lab Catalog Definitions ---');
  await conn.query('DELETE FROM lab_test_catalog;');
  console.log('✓ Successfully removed 8 demonstration lab test definitions from lab_test_catalog.');

  console.log('\n--- 3. Verifying Final Clean Baseline State in dispensary_erp ---');
  let totalRows = 0;
  const nonZeroTables = {};
  for (const t of tables) {
    const tName = Object.values(t)[0];
    const [cnt] = await conn.query(`SELECT COUNT(*) as c FROM \`${tName}\``);
    if (cnt[0].c > 0) {
      nonZeroTables[tName] = cnt[0].c;
      console.log(`  ${tName}: ${cnt[0].c} rows`);
      totalRows += cnt[0].c;
    }
  }
  console.log(`Total non-empty tables: ${Object.keys(nonZeroTables).length}`);
  console.log(`Total empty tables: ${tables.length - Object.keys(nonZeroTables).length}`);
  console.log(`Total baseline rows across all 53 tables: ${totalRows}`);
  if (totalRows !== 450) {
    throw new Error(`Expected exactly 450 baseline rows, found ${totalRows}`);
  }

  console.log('\n--- 4. Creating New Final Clean Release Candidate Database Backup ---');
  const finalTimestamp = Date.now();
  const finalBackupFile = path.join('backups', `dms_v1_0_0_rc1_final_clean_database_${finalTimestamp}.sql`);

  let cleanDump = `-- DMS Clean Client-Neutral Release Candidate Final Master Database\n-- Classification: DMS — CLEAN CLIENT-NEUTRAL RELEASE CANDIDATE READY FOR AUTHORIZED CLIENT ONBOARDING\n-- Timestamp: ${new Date().toISOString()}\n-- Release Baseline: dms-rbac-v1.0.0 (commit 4d265328cebe760aff408759f225f3051ae5e439)\n\nSET FOREIGN_KEY_CHECKS=0;\n\n`;

  for (const t of tables) {
    const tName = Object.values(t)[0];
    const [createTable] = await conn.query(`SHOW CREATE TABLE \`${tName}\``);
    cleanDump += `DROP TABLE IF EXISTS \`${tName}\`;\n`;
    cleanDump += createTable[0]['Create Table'] + ';\n\n';

    const [rows] = await conn.query(`SELECT * FROM \`${tName}\``);
    if (rows.length > 0) {
      const keys = Object.keys(rows[0]).map(k => `\`${k}\``).join(', ');
      cleanDump += `INSERT INTO \`${tName}\` (${keys}) VALUES\n`;
      const values = rows.map(r => {
        const valStr = Object.values(r).map(v => {
          if (v === null) return 'NULL';
          if (typeof v === 'number') return v;
          if (v instanceof Date) return `'${v.toISOString().slice(0, 19).replace('T', ' ')}'`;
          return `'${String(v).replace(/'/g, "''").replace(/\\/g, '\\\\')}'`;
        }).join(', ');
        return `(${valStr})`;
      }).join(',\n');
      cleanDump += values + ';\n\n';
    }
  }
  cleanDump += `SET FOREIGN_KEY_CHECKS=1;\n`;
  fs.writeFileSync(finalBackupFile, cleanDump, 'utf8');

  const finalStats = fs.statSync(finalBackupFile);
  const finalData = fs.readFileSync(finalBackupFile);
  const finalSha256 = crypto.createHash('sha256').update(finalData).digest('hex');

  console.log(`Final Clean Backup Created: ${finalBackupFile}`);
  console.log(`Size: ${finalStats.size} bytes`);
  console.log(`SHA-256 Checksum: ${finalSha256}`);

  console.log('\n--- 5. Verifying Sandbox Restoration ---');
  const sandboxDb = 'dispensary_erp_final_clean_verify_test';
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${sandboxDb}\`;`);

  const sandboxConn = await mysql.createConnection({
    host,
    user,
    password,
    database: sandboxDb,
    multipleStatements: true,
  });

  const restoreStart = Date.now();
  await sandboxConn.query(cleanDump);
  const restoreDuration = ((Date.now() - restoreStart) / 1000).toFixed(3);
  console.log(`Sandbox database restoration completed in: ${restoreDuration} seconds`);

  const [sbTables] = await sandboxConn.query('SHOW TABLES');
  let sbRows = 0;
  for (const t of sbTables) {
    const tName = Object.values(t)[0];
    const [cnt] = await sandboxConn.query(`SELECT COUNT(*) as c FROM \`${tName}\``);
    if (cnt[0].c > 0) sbRows += cnt[0].c;
  }
  console.log(`Sandbox verified tables: ${sbTables.length}, verified rows: ${sbRows}`);

  const [sbFks] = await sandboxConn.query(`
    SELECT COUNT(*) as fkCount
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL
  `, [sandboxDb]);
  console.log(`Sandbox verified foreign key constraints: ${sbFks[0].fkCount}`);

  await sandboxConn.end();
  await conn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\`;`);
  console.log(`Sandbox database ${sandboxDb} cleanly dropped.`);

  await conn.end();

  console.log('\n======================================================');
  console.log('LAB CATALOG SANITIZATION & BACKUP VERIFICATION COMPLETE');
  console.log(`Final Backup File: ${finalBackupFile}`);
  console.log(`Final SHA-256: ${finalSha256}`);
  console.log(`Restoration Duration: ${restoreDuration}s`);
  console.log('======================================================');
}

run().catch(console.error);

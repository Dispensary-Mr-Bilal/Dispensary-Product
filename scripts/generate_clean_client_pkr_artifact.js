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

async function generateCleanPkrArtifact() {
  console.log('=== GENERATING CLEAN CLIENT INITIALIZATION ARTIFACT WITH PKR (Rs.) DEFAULTS ===\n');

  // Read the historical RC3 artifact
  const rc3Path = path.join(__dirname, '..', 'backups', 'dms_clean_client_initialization_rc3_1795724364462.sql');
  if (!fs.existsSync(rc3Path)) throw new Error('Historical RC3 artifact not found!');
  
  const rc3Content = fs.readFileSync(rc3Path, 'utf8');
  console.log(`Historical RC3 artifact preserved: ${rc3Path} (${fs.statSync(rc3Path).size} bytes)`);

  // Update currency_symbol from '' to 'Rs.' in system_settings
  let pkrContent = rc3Content.replace(
    /\(6,\s*'currency_symbol',\s*'',\s*'Currency symbol for invoices and reports',\s*'[^']+'\)/,
    `(6, 'currency_symbol', 'Rs.', 'Currency symbol for invoices and reports', NOW())`
  );

  if (pkrContent === rc3Content) {
    throw new Error('Failed to find currency_symbol row in RC3 artifact to localize!');
  }

  const timestamp = Date.now();
  const newFilename = `dms_clean_client_initialization_pkr_${timestamp}.sql`;
  const newPath = path.join(__dirname, '..', 'backups', newFilename);

  fs.writeFileSync(newPath, pkrContent, 'utf8');
  const stat = fs.statSync(newPath);
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(newPath)).digest('hex');

  console.log(`\nNew Clean PKR Client Artifact Created:`);
  console.log(`  File: backups/${newFilename}`);
  console.log(`  Size: ${stat.size} bytes`);
  console.log(`  SHA-256: ${sha256}`);

  // Isolated Restoration & Verification
  const sandboxDb = `dms_pkr_artifact_verification_${timestamp}`;
  const conn = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    console.log(`\nTesting isolated restoration into sandbox database: ${sandboxDb}...`);
    await conn.query(`DROP DATABASE IF EXISTS \`${sandboxDb}\``);
    await conn.query(`CREATE DATABASE \`${sandboxDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${sandboxDb}\``);
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.query(pkrContent);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');

    const [tables] = await conn.query(`SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`, [sandboxDb]);
    console.log(`  Restored Tables: ${tables.length} (Expected: 53)`);
    if (tables.length !== 53) throw new Error(`Expected 53 tables, found ${tables.length}`);

    const [fks] = await conn.query(
      `SELECT CONSTRAINT_NAME FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = ?`,
      [sandboxDb]
    );
    console.log(`  Foreign Key Constraints: ${fks.length} (Expected: 54)`);
    if (fks.length !== 54) throw new Error(`Expected 54 foreign key constraints, found ${fks.length}`);

    let populatedTotal = 0;
    let emptyTotal = 0;
    let totalRows = 0;
    const populated = {};

    for (const t of tables) {
      const name = t.TABLE_NAME;
      const [cnt] = await conn.query(`SELECT COUNT(*) as c FROM \`${sandboxDb}\`.\`${name}\``);
      const c = cnt[0].c;
      totalRows += c;
      if (c > 0) {
        populatedTotal++;
        populated[name] = c;
      } else {
        emptyTotal++;
      }
    }

    console.log(`  Populated Tables: ${populatedTotal} (Expected: 5)`);
    console.log(`  Empty Tables: ${emptyTotal} (Expected: 48)`);
    console.log(`  Total Configuration Records: ${totalRows} (Expected: 449)`);
    console.log(`  Populated Details:`, JSON.stringify(populated, null, 2));

    if (populatedTotal !== 5 || emptyTotal !== 48 || totalRows !== 449) {
      throw new Error(`Row count mismatch: populated=${populatedTotal}, empty=${emptyTotal}, total=${totalRows}`);
    }

    // Check system_settings currency_symbol value
    const [currSetting] = await conn.query(
      `SELECT setting_value FROM \`${sandboxDb}\`.system_settings WHERE setting_key = 'currency_symbol'`
    );
    console.log(`  Restored currency_symbol setting value: "${currSetting[0]?.setting_value}" (Expected: "Rs.")`);
    if (currSetting[0]?.setting_value !== 'Rs.') {
      throw new Error('Currency symbol in restored database is not Rs.!');
    }

    // Verify 0 users
    const [userCount] = await conn.query(`SELECT COUNT(*) as c FROM \`${sandboxDb}\`.users`);
    console.log(`  Restored users count: ${userCount[0].c} (Expected: 0)`);
    if (userCount[0].c !== 0) throw new Error('Clean database must have 0 users!');

    console.log('\n  [PASS] Clean PKR client artifact verified with 100% integrity!');

    const meta = {
      filename: newFilename,
      path: `backups/${newFilename}`,
      byteSize: stat.size,
      sha256,
      generatedAt: new Date().toISOString(),
      currencyDefault: 'Rs.',
      currencyCode: 'PKR',
      locale: 'en-PK',
      totalTables: tables.length,
      totalForeignKeys: fks.length,
      populatedTablesCount: populatedTotal,
      emptyTablesCount: emptyTotal,
      totalRows,
      populatedTables: populated
    };

    fs.writeFileSync(
      path.join(__dirname, '..', 'backups', `${newFilename.replace('.sql', '.meta.json')}`),
      JSON.stringify(meta, null, 2),
      'utf8'
    );

    await conn.query(`DROP DATABASE \`${sandboxDb}\``);
    console.log('========================================================================\n');
    return meta;
  } finally {
    await conn.end();
  }
}

generateCleanPkrArtifact().catch(err => {
  console.error(err);
  process.exit(1);
});

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const config = {
  host: '127.0.0.1',
  port: 3306,
  user: 'root',
  password: 'zainab@@123@@',
  multipleStatements: true
};

async function main() {
  console.log('=== VERIFYING AND SWITCHING TO FRESH CLEAN CLIENT DATABASE ===');
  const conn = await mysql.createConnection(config);

  // 1. Check dispensary_erp
  const [origTables] = await conn.query("SHOW TABLES FROM dispensary_erp");
  const [origUsers] = await conn.query("SELECT COUNT(*) as count FROM dispensary_erp.users");
  console.log(`Original DB dispensary_erp: ${origTables.length} tables, ${origUsers[0].count} users (Preserved safely)`);

  // 2. Ensure dispensary_erp_clean_client is provisioned cleanly from PKR artifact
  const pkrArtifactPath = path.join(__dirname, '../backups/dms_clean_client_initialization_pkr_1795762141688.sql');
  if (!fs.existsSync(pkrArtifactPath)) {
    throw new Error(`PKR artifact not found at: ${pkrArtifactPath}`);
  }
  const sql = fs.readFileSync(pkrArtifactPath, 'utf8');

  console.log('Provisioning dispensary_erp_clean_client from backups/dms_clean_client_initialization_pkr_1795762141688.sql...');
  await conn.query("CREATE DATABASE IF NOT EXISTS dispensary_erp_clean_client CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  await conn.query("USE dispensary_erp_clean_client");
  await conn.query("SET FOREIGN_KEY_CHECKS = 0");
  await conn.query(sql);
  await conn.query("SET FOREIGN_KEY_CHECKS = 1");

  // Verify dispensary_erp_clean_client counts
  const [tables] = await conn.query("SHOW TABLES FROM dispensary_erp_clean_client");
  const tableNames = tables.map(r => Object.values(r)[0]);
  console.log(`dispensary_erp_clean_client tables: ${tableNames.length}`);

  let totalRows = 0;
  const populated = [];
  const empty = [];

  for (const table of tableNames) {
    const [rows] = await conn.query(`SELECT COUNT(*) as count FROM dispensary_erp_clean_client.\`${table}\``);
    const cnt = rows[0].count;
    totalRows += cnt;
    if (cnt > 0) populated.push({ table, count: cnt });
    else empty.push(table);
  }

  console.log(`Total rows in dispensary_erp_clean_client: ${totalRows}`);
  console.log('Populated tables:', populated);
  console.log(`Empty tables count: ${empty.length}`);

  // Check currency_symbol in dispensary_erp_clean_client
  const [currRows] = await conn.query("SELECT setting_value FROM dispensary_erp_clean_client.system_settings WHERE setting_key = 'currency_symbol'");
  console.log('Currency symbol setting in dispensary_erp_clean_client:', currRows[0] ? currRows[0].setting_value : 'NOT SET');

  // Check user count
  const [userRows] = await conn.query("SELECT COUNT(*) as count FROM dispensary_erp_clean_client.users");
  console.log(`Users in dispensary_erp_clean_client: ${userRows[0].count}`);

  if (userRows[0].count !== 0) {
    throw new Error('Fresh client DB contains users! It must have exactly 0 users.');
  }

  // 3. Update .env.local
  const envPath = path.join(__dirname, '../.env.local');
  let envContent = fs.readFileSync(envPath, 'utf8');
  
  // Backup .env.local
  fs.writeFileSync(path.join(__dirname, '../.env.local.bak_dispensary_erp'), envContent, 'utf8');
  console.log('Saved backup of .env.local to .env.local.bak_dispensary_erp');

  // Replace MYSQL_DATABASE
  envContent = envContent.replace(/MYSQL_DATABASE=dispensary_erp/g, 'MYSQL_DATABASE=dispensary_erp_clean_client');
  fs.writeFileSync(envPath, envContent, 'utf8');
  console.log('Updated .env.local with MYSQL_DATABASE=dispensary_erp_clean_client');

  await conn.end();
  console.log('=== FRESH CLEAN CLIENT DATABASE SWITCH COMPLETED SUCCESSFULLY ===');
}

main().catch(err => {
  console.error('FAILED:', err);
  process.exit(1);
});

const fs = require('fs');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const backupPath = 'backups/dms_v1_0_0_rc1_final_clean_database_1795709697660.sql';
const stats = fs.statSync(backupPath);
const buf = fs.readFileSync(backupPath);
const hash = crypto.createHash('sha256').update(buf).digest('hex');

console.log('Backup file size:', stats.size, 'bytes');
console.log('Backup SHA-256:', hash);
console.log('Matches expected b9160371f...:', hash === 'b9160371f948ad72863a416602d9bbc75ab18a700f4d96ef110316d40f4ca7cb');

const envText = fs.readFileSync('.env.local', 'utf8');
const env = {};
envText.split(/\r?\n/).forEach(line => {
  const m = line.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim();
});

(async () => {
  const conn = await mysql.createConnection({
    host: env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(env.MYSQL_PORT || '3306', 10),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD || '',
    database: env.MYSQL_DATABASE || 'dispensary_erp'
  });

  const [tables] = await conn.query('SHOW TABLES');
  const tableNames = tables.map(r => Object.values(r)[0]);
  console.log('Total tables in dispensary_erp:', tableNames.length);

  let populatedTables = 0;
  let emptyTables = 0;
  let totalRows = 0;
  for (const t of tableNames) {
    const [cnt] = await conn.query('SELECT COUNT(*) as c FROM `' + t + '`');
    const c = cnt[0].c;
    totalRows += c;
    if (c > 0) populatedTables++;
    else emptyTables++;
  }
  console.log('Populated tables:', populatedTables, 'Empty tables:', emptyTables, 'Total baseline rows:', totalRows);
  await conn.end();
})();

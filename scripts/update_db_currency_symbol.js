const mysql = require('mysql2/promise');
const fs = require('fs');

const env = {};
if (fs.existsSync('.env.local')) {
  fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
    const p = l.split('=');
    if (p.length >= 2) env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  });
}

async function updateDbCurrency() {
  const conn = await mysql.createConnection({
    host: env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(env.MYSQL_PORT || '3306', 10),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD || '',
    database: 'dispensary_erp'
  });

  await conn.query('UPDATE system_settings SET setting_value = ? WHERE setting_key = ?', ['Rs.', 'currency_symbol']);
  const [rows] = await conn.query('SELECT setting_key, setting_value FROM system_settings WHERE setting_key = ?', ['currency_symbol']);
  console.log('Updated dispensary_erp currency_symbol:', rows);
  await conn.end();
}

updateDbCurrency().catch(console.error);

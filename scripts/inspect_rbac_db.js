const fs = require('fs');

if (fs.existsSync('.env.local')) {
  const lines = fs.readFileSync('.env.local', 'utf8').split('\n');
  for (const l of lines) {
    const parts = l.split('=');
    if (parts.length >= 2) {
      process.env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
    }
  }
}

const { query } = require('../src/lib/db');

async function check() {
  console.log('--- TABLES LIKE role ---');
  const tables = await query("SHOW TABLES LIKE '%role%'");
  console.log(tables);

  try {
    const r = await query('DESCRIBE roles');
    console.log('--- DESCRIBE roles ---');
    console.log(r);
    const rolesData = await query('SELECT * FROM roles');
    console.log('--- roles DATA ---');
    console.log(rolesData);
  } catch(e) { console.log('roles table err:', e.message); }

  try {
    const rp = await query('DESCRIBE role_permissions');
    console.log('--- DESCRIBE role_permissions ---');
    console.log(rp);
    const rpData = await query('SELECT DISTINCT role FROM role_permissions');
    console.log('--- DISTINCT roles in role_permissions ---');
    console.log(rpData);
    const count = await query('SELECT COUNT(*) as c FROM role_permissions');
    console.log('--- COUNT in role_permissions ---', count[0]);
  } catch(e) { console.log('role_permissions err:', e.message); }

  try {
    const u = await query("SHOW COLUMNS FROM users LIKE 'role'");
    console.log('--- users.role COLUMN ---');
    console.log(u);
    const uRoles = await query('SELECT DISTINCT role FROM users');
    console.log('--- DISTINCT users.role ---');
    console.log(uRoles);
  } catch(e) { console.log('users.role err:', e.message); }

  try {
    const perms = await query("SHOW TABLES LIKE '%perm%'");
    console.log('--- TABLES LIKE perm ---');
    console.log(perms);
  } catch(e) { console.log('perms err:', e.message); }

  process.exit(0);
}

check().catch(console.error);

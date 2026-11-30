/**
 * DMS Isolated Test Environment
 *
 * Every state-changing test MUST run through this harness. Each run gets:
 *   - its own uniquely named MySQL database restored from the verified PKR clean artifact
 *   - its own MySQL user whose ONLY grants are SELECT/INSERT/UPDATE/DELETE on that database
 *   - its own Next.js instance (own port, own distDir, process env overriding .env.local)
 *   - synthetic users (isolated DB only) and signed JWT cookies for them
 * Cleanup drops only the resources created by that run. Active databases are never written.
 *
 * Root credentials (read from .env.local) are used ONLY for provisioning/teardown, never by the app/tests.
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const { spawn, execSync } = require('child_process');
const bcrypt = require('bcryptjs');
const { SignJWT } = require('jose');

const PROJECT_ROOT = path.join(__dirname, '..');
const ARTIFACT = path.join(PROJECT_ROOT, 'backups', 'dms_clean_client_initialization_pkr_1795762141688.sql');
const ARTIFACT_SHA256 = '03e96190c2fd2e4635e47945c783963b827405393d557b66775c62f1d9745877';
const RC8_ARTIFACT = path.join(PROJECT_ROOT, 'backups', 'dms_clean_client_initialization_pkr_rc8_1795805353281.sql');
const RC8_ARTIFACT_SHA256 = '30bf46cb0f7c2665cf4306fb88fac8273c075fef0af08513dda9eed924cf93fb';
const RC12_ARTIFACT = path.join(PROJECT_ROOT, 'backups', 'dms_clean_client_initialization_pkr_rc12_1795880796516.sql');
const RC12_ARTIFACT_SHA256 = 'e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1';
const PROTECTED_DBS = [
  'dispensary_erp',
  'dispensary_erp_clean_client',
  'dispensary_erp_rc10_clean_client',
  'dispensary_erp_rc12_clean_client',
  'railway',
  'dms_production',
  'production'
];

function assertIsolatedDbName(dbName) {
  if (!dbName || typeof dbName !== 'string') {
    throw new Error('ISOLATION_GUARD: Explicit isolated database name is required.');
  }
  const normalized = dbName.trim().toLowerCase();
  if (PROTECTED_DBS.includes(normalized) || !normalized.startsWith('dms_iso_')) {
    throw new Error(`ISOLATION_GUARD: Refusing test execution against non-isolated or protected database '${dbName}'. Only 'dms_iso_*' databases are permitted.`);
  }
  return dbName;
}
const SYNTH_PASSWORD = 'Iso!Test#2026pw';

function loadEnvFile() {
  const env = {};
  const p = path.join(PROJECT_ROOT, '.env.local');
  if (fs.existsSync(p)) {
    fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach((l) => {
      const i = l.indexOf('=');
      if (i > 0 && !l.trim().startsWith('#')) env[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    });
  }
  return env;
}

function sha256File(f) {
  return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
}

function adminConn(extra = {}) {
  const e = loadEnvFile();
  const host = String(extra.host || e.MYSQL_HOST || '127.0.0.1').toLowerCase();
  if (host.includes('rlwy.net') || host.includes('railway') || host.includes('vercel')) {
    throw new Error(`ISOLATION_GUARD: Refusing automated test execution against remote production host '${host}'. Mutation-based automated tests must target an approved local test host (127.0.0.1 / localhost).`);
  }
  return mysql.createConnection({
    host: e.MYSQL_HOST || '127.0.0.1',
    port: parseInt(e.MYSQL_PORT || '3306', 10),
    user: e.MYSQL_USER || 'root',
    password: e.MYSQL_PASSWORD || '',
    multipleStatements: true,
    ...extra,
  });
}

/** Read-only fingerprint (row count + CHECKSUM TABLE for every table) of an existing DB. */
async function fingerprint(dbName) {
  const c = await adminConn({ database: dbName });
  try {
    const [tables] = await c.query('SELECT table_name AS n FROM information_schema.tables WHERE table_schema = ? AND table_type = "BASE TABLE" ORDER BY 1', [dbName]);
    const fp = {};
    for (const t of tables) {
      const [[cnt]] = await c.query(`SELECT COUNT(*) AS c FROM \`${t.n}\``);
      const [[ck]] = await c.query(`CHECKSUM TABLE \`${t.n}\``);
      fp[t.n] = `${cnt.c}:${ck.Checksum}`;
    }
    return fp;
  } finally {
    await c.end();
  }
}

function diffFingerprints(a, b) {
  const changed = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) changed.push(`${k}: ${a[k]} -> ${b[k]}`);
  return changed;
}

function httpReq(port, method, urlPath, { body, cookie, headers = {}, timeout = 120000 } = {}) {
  return new Promise((resolve) => {
    const payload = body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body);
    const h = { ...headers };
    if (payload) { h['Content-Type'] = h['Content-Type'] || 'application/json'; h['Content-Length'] = Buffer.byteLength(payload); }
    if (cookie) h.Cookie = cookie;
    const req = http.request({ hostname: '127.0.0.1', port, path: urlPath, method, headers: h, timeout }, (res) => {
      let b = '';
      res.on('data', (c) => (b += c));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(b); } catch (_) {}
        resolve({ status: res.statusCode, headers: res.headers, text: b, json });
      });
    });
    req.on('error', (e) => resolve({ status: 0, error: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 408, error: 'timeout' }); });
    if (payload) req.write(payload);
    req.end();
  });
}

async function createIsolatedEnv({ name = 'run', port, startServer = true, setupSecret = null, useRc8Artifact = false, useRc12Artifact = false } = {}) {
  if (!port) throw new Error('port is required');
  const artifactFile = useRc12Artifact ? RC12_ARTIFACT : (useRc8Artifact ? RC8_ARTIFACT : ARTIFACT);
  const artifactHash = useRc12Artifact ? RC12_ARTIFACT_SHA256 : (useRc8Artifact ? RC8_ARTIFACT_SHA256 : ARTIFACT_SHA256);
  if (sha256File(artifactFile) !== artifactHash) throw new Error('PKR artifact checksum mismatch - refusing to restore');

  const uid = `${name}_${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9_]/g, '_');
  const dbName = `dms_iso_${uid}`;
  const dbUser = `dmsiso_${crypto.randomBytes(4).toString('hex')}`;
  const dbPass = crypto.randomBytes(18).toString('base64url');
  const jwtSecret = crypto.randomBytes(48).toString('hex');
  const secret = setupSecret === null || setupSecret === undefined ? crypto.randomBytes(24).toString('hex') : setupSecret; // '' => secret intentionally UNSET
  const distDir = `.next-iso-${uid}`;
  if (PROTECTED_DBS.includes(dbName)) throw new Error('refusing protected db name');

  const env = loadEnvFile();
  const ctx = { name, port, dbName, dbUser, distDir, setupSecret: secret, jwtSecret, password: SYNTH_PASSWORD, evidence: {}, users: {}, proc: null };

  // 1. Provision DB + least-privilege user (root used for provisioning only)
  const root = await adminConn();
  try {
    await root.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await root.query(`USE \`${dbName}\``);
    await root.query('SET FOREIGN_KEY_CHECKS = 0');
    await root.query(fs.readFileSync(artifactFile, 'utf8'));
    await root.query('SET FOREIGN_KEY_CHECKS = 1');
    for (const host of ['localhost', '127.0.0.1']) {
      await root.query(`CREATE USER ?@? IDENTIFIED BY ?`, [dbUser, host, dbPass]);
      await root.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON \`${dbName}\`.* TO ?@?`, [dbUser, host]);
    }
    await root.query('FLUSH PRIVILEGES');
    const [grants] = await root.query('SHOW GRANTS FOR ?@?', [dbUser, 'localhost']);
    ctx.evidence.grants = grants.map((g) => Object.values(g)[0]);
  } finally {
    await root.end();
  }

  // 2. Runner connection (what tests use) + privilege isolation proof
  ctx.db = await mysql.createConnection({ host: env.MYSQL_HOST || '127.0.0.1', port: parseInt(env.MYSQL_PORT || '3306', 10), user: dbUser, password: dbPass, database: dbName, multipleStatements: false });
  const denied = [];
  const attempts = [
    ['INSERT users in dispensary_erp_clean_client', "INSERT INTO `dispensary_erp_clean_client`.`users` (username,email,password_hash,full_name,role,status) VALUES ('x','x@x.x','x','x','Admin','active')"],
    ['UPDATE system_settings in dispensary_erp_clean_client', "UPDATE `dispensary_erp_clean_client`.`system_settings` SET setting_value='x' WHERE 1=0"],
    ['SELECT users in dispensary_erp', 'SELECT 1 FROM `dispensary_erp`.`users` LIMIT 1'],
    ['DELETE roles in dispensary_erp', 'DELETE FROM `dispensary_erp`.`roles` WHERE 1=0'],
    ['INSERT users in dispensary_erp_rc12_clean_client', "INSERT INTO `dispensary_erp_rc12_clean_client`.`users` (username,email,password_hash,full_name,role,status) VALUES ('x','x@x.x','x','x','Admin','active')"],
    ['DROP DATABASE dispensary_erp_rc12_clean_client', 'DROP DATABASE `dispensary_erp_rc12_clean_client`'],
    ['DROP DATABASE dispensary_erp_clean_client', 'DROP DATABASE `dispensary_erp_clean_client`'],
    ['DROP DATABASE dispensary_erp', 'DROP DATABASE `dispensary_erp`'],
    ['CREATE DATABASE other', 'CREATE DATABASE dms_iso_should_not_exist'],
    ['DROP TABLE own users (no DDL)', `DROP TABLE \`${dbName}\`.\`users\``],
  ];
  for (const [label, sql] of attempts) {
    try { await ctx.db.query(sql); denied.push({ label, denied: false, code: 'SUCCEEDED (BAD)' }); } catch (e) { denied.push({ label, denied: /DENIED|1142|1044|1227/i.test(`${e.code} ${e.errno}`), code: e.code }); }
  }
  const [[own]] = await ctx.db.query('SELECT COUNT(*) AS c FROM roles');
  ctx.evidence.privilegeChecks = denied;
  ctx.evidence.ownDbReadOk = own.c === 15;
  ctx.evidence.allDenied = denied.every((d) => d.denied);

  // 3. helpers
  ctx.request = (method, urlPath, opts) => httpReq(port, method, urlPath, opts);
  ctx.seedUser = async (role, extra = {}) => {
    const username = `iso_${role.toLowerCase()}_${crypto.randomBytes(2).toString('hex')}`;
    const hash = bcrypt.hashSync(SYNTH_PASSWORD, 4);
    const [r] = await ctx.db.query(
      'INSERT INTO users (username,email,password_hash,full_name,role,status) VALUES (?,?,?,?,?,?)',
      [username, `${username}@iso.test`, hash, `Synthetic ${role}`, role, extra.status || 'active']
    );
    const u = { id: r.insertId, username, role };
    ctx.users[role] = u;
    return u;
  };
  ctx.cookieFor = async (user) => {
    const t = await new SignJWT({ id: user.id, username: user.username, email: `${user.username}@iso.test`, role: user.role })
      .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('2h').sign(new TextEncoder().encode(jwtSecret));
    const tokenHash = crypto.createHash('sha256').update(t).digest('hex');
    await ctx.db.query(
      `INSERT INTO user_sessions (user_id, session_token_hash, ip_address, user_agent, expires_at) VALUES (?, ?, '127.0.0.1', 'IsoTestHarness', DATE_ADD(NOW(), INTERVAL 2 HOUR))`,
      [user.id, tokenHash]
    );
    return `dispensary_session=${t}`;
  };

  // 4. Start isolated app instance (process env overrides .env.local)
  if (startServer) {
    const nextBin = path.join(PROJECT_ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
    const childEnv = {
      ...process.env,
      PORT: String(port),
      NEXT_PUBLIC_APP_URL: `http://localhost:${port}`,
      MYSQL_HOST: env.MYSQL_HOST || '127.0.0.1', MYSQL_PORT: env.MYSQL_PORT || '3306',
      MYSQL_USER: dbUser, MYSQL_PASSWORD: dbPass, MYSQL_DATABASE: dbName,
      JWT_SECRET: jwtSecret, SETUP_SECRET: secret, INITIAL_SETUP_TOKEN: secret, DMS_DIST_DIR: distDir,
    };
    ctx.proc = spawn(process.execPath, [nextBin, 'dev', '-p', String(port)], { cwd: PROJECT_ROOT, env: childEnv, stdio: 'ignore', windowsHide: true });
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) {
      const r = await ctx.request('GET', '/api/setup', { timeout: 60000 });
      ready = r.status === 200;
      if (!ready) await new Promise((r2) => setTimeout(r2, 2000));
    }
    if (!ready) { await destroyIsolatedEnv(ctx); throw new Error('isolated instance did not become ready'); }
    ctx.evidence.instance = { port, distDir, db: dbName, user: dbUser };
  }

  ctx.destroy = () => destroyIsolatedEnv(ctx);
  return ctx;
}

async function destroyIsolatedEnv(ctx) {
  try { if (ctx.db) await ctx.db.end(); } catch (_) {}
  if (ctx.proc && ctx.proc.pid) {
    try { execSync(`taskkill /PID ${ctx.proc.pid} /T /F`, { stdio: 'ignore' }); } catch (_) {}
  }
  const root = await adminConn();
  try {
    if (!PROTECTED_DBS.includes(ctx.dbName) && ctx.dbName.startsWith('dms_iso_')) await root.query(`DROP DATABASE IF EXISTS \`${ctx.dbName}\``);
    for (const host of ['localhost', '127.0.0.1']) await root.query('DROP USER IF EXISTS ?@?', [ctx.dbUser, host]);
  } finally {
    await root.end();
  }
  try { fs.rmSync(path.join(PROJECT_ROOT, ctx.distDir), { recursive: true, force: true }); } catch (_) {}
}

module.exports = { createIsolatedEnv, destroyIsolatedEnv, fingerprint, diffFingerprints, httpReq, loadEnvFile, adminConn, assertIsolatedDbName, PROTECTED_DBS, SYNTH_PASSWORD, ARTIFACT_SHA256 };

if (require.main === module) {
  (async () => {
    const before = { clean: await fingerprint('dispensary_erp_clean_client'), dev: await fingerprint('dispensary_erp') };
    const iso = await createIsolatedEnv({ name: 'smoke', port: 3101 });
    try {
      console.log('GRANTS:', JSON.stringify(iso.evidence.grants));
      console.log('PRIVILEGE CHECKS:', JSON.stringify(iso.evidence.privilegeChecks));
      console.log('allDenied:', iso.evidence.allDenied, 'ownDbReadOk:', iso.evidence.ownDbReadOk);
      const st = await iso.request('GET', '/api/setup');
      console.log('GET /api/setup (isolated):', st.status, JSON.stringify(st.json && st.json.data));
      const sa = await iso.seedUser('SuperAdmin');
      const login = await iso.request('POST', '/api/auth/login', { body: { username: sa.username, password: iso.password } });
      console.log('POST /api/auth/login via isolated app + isolated DB:', login.status, login.json && login.json.success);
      const me = await iso.request('GET', '/api/auth/me', { cookie: await iso.cookieFor(sa) });
      console.log('GET /api/auth/me:', me.status);
    } finally {
      await iso.destroy();
    }
    const after = { clean: await fingerprint('dispensary_erp_clean_client'), dev: await fingerprint('dispensary_erp') };
    console.log('ACTIVE clean DB changed tables:', JSON.stringify(diffFingerprints(before.clean, after.clean)));
    console.log('DEV DB changed tables:', JSON.stringify(diffFingerprints(before.dev, after.dev)));
  })().catch((e) => { console.error('SMOKE FAILED:', e); process.exit(1); });
}

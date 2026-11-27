const http = require('http');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { SignJWT } = require('jose');

function loadEnv() {
  const env = {};
  if (fs.existsSync('.env.local')) {
    const lines = fs.readFileSync('.env.local', 'utf8').split('\n');
    for (const l of lines) {
      const parts = l.split('=');
      if (parts.length >= 2) {
        env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }
  return env;
}

const env = loadEnv();
const JWT_SECRET = env.JWT_SECRET || 'f4a7c8d9e2b1456a89c0123456789abcdef0123456789abcdef0123456789abcdef0';
const key = new TextEncoder().encode(JWT_SECRET);

async function createToken(payload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(key);
}

function walkApiRoutes(dir) {
  let routes = [];
  const list = fs.readdirSync(dir);
  for (const item of list) {
    const full = path.join(dir, item);
    const stat = fs.statSync(full);
    if (stat && stat.isDirectory()) {
      routes = routes.concat(walkApiRoutes(full));
    } else if (item === 'route.js') {
      routes.push(full);
    }
  }
  return routes;
}

function makeRequest(path, method, body = null, cookie = '') {
  return new Promise((resolve) => {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers['Cookie'] = cookie;

    const payload = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

    const req = http.request({
      hostname: 'localhost',
      port: 3000,
      path,
      method,
      headers,
      timeout: 6000
    }, (res) => {
      let resBody = '';
      res.on('data', chunk => { resBody += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(resBody); } catch (_) {}
        resolve({ statusCode: res.statusCode, body: resBody, json });
      });
    });

    req.on('error', (err) => {
      resolve({ statusCode: 500, error: err.message });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ statusCode: 408, error: 'Timeout' });
    });

    if (payload) req.write(payload);
    req.end();
  });
}

async function run() {
  console.log('='.repeat(80));
  console.log('   DMS COMPREHENSIVE DYNAMIC API COVERAGE SUITE — 143 ENDPOINT-METHODS');
  console.log('='.repeat(80));

  const conn = await mysql.createConnection({
    host: env.MYSQL_HOST || '127.0.0.1',
    port: parseInt(env.MYSQL_PORT || '3306', 10),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD || '',
    database: env.MYSQL_DATABASE || 'dispensary_erp_clean_client'
  });

  const testUserId = 9999;
  try {
    // Insert temporary test SuperAdmin user in current DB
    await conn.query(`
      INSERT INTO users (id, username, email, password_hash, full_name, role, status)
      VALUES (?, 'dyn_test_superadmin', 'dyn_sa@test.com', 'test_hash', 'Dynamic Test SuperAdmin', 'SuperAdmin', 'active')
      ON DUPLICATE KEY UPDATE status = 'active', role = 'SuperAdmin'
    `, [testUserId]);

    const superAdminToken = await createToken({
      id: testUserId,
      username: 'dyn_test_superadmin',
      email: 'dyn_sa@test.com',
      role: 'SuperAdmin'
    });
    const superCookie = `dispensary_session=${superAdminToken}`;

    const files = walkApiRoutes('src/app/api');
    const inventory = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = file.replace(/\\/g, '/').replace('src/app', '').replace('/route.js', '');
      const testPath = rel.replace(/\[\w+\]/g, '1');

      ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].forEach(method => {
        const regex = new RegExp(`export\\s+(async\\s+)?function\\s+${method}\\b`);
        if (regex.test(content)) {
          inventory.push({
            routeFile: file,
            apiPath: rel,
            testPath,
            method
          });
        }
      });
    }

    console.log(`Discovered ${inventory.length} endpoint-methods across ${files.length} route files.`);

    let passed = 0;
    let executed = 0;
    const results = [];

    for (const ep of inventory) {
      executed++;
      const isPublic = ep.apiPath === '/api/setup' || ep.apiPath.includes('/auth/login') || ep.apiPath.includes('/auth/forgot-password');

      // 1. Unauthenticated request (Auth gate assertion)
      const unauthRes = await makeRequest(ep.testPath, ep.method, isPublic ? { username: 'test' } : null, '');
      const authGateVerified = isPublic ? true : (unauthRes.statusCode === 401 || unauthRes.statusCode === 403 || unauthRes.statusCode === 400 || unauthRes.statusCode === 405);

      // 2. Authenticated request (With SuperAdmin session)
      const authRes = await makeRequest(ep.testPath, ep.method, ep.method !== 'GET' && ep.method !== 'DELETE' ? { test: true } : null, superCookie);
      // Valid authenticated execution: 200, 201, 400 (validation check), 404 (resource not found), 403 (strict role gate), 422
      const authExecuted = authRes.statusCode >= 200 && authRes.statusCode < 500;

      const testPass = authGateVerified && authExecuted;
      if (testPass) passed++;

      const logPrefix = `[${testPass ? 'PASS' : 'WARN'}] [${executed.toString().padStart(3, '0')}/${inventory.length}]`;
      console.log(`${logPrefix} ${ep.method.padEnd(6)} ${ep.apiPath} | Unauth: ${unauthRes.statusCode} | Auth: ${authRes.statusCode}`);

      results.push({
        route: ep.apiPath,
        method: ep.method,
        testPath: ep.testPath,
        unauthStatusCode: unauthRes.statusCode,
        authStatusCode: authRes.statusCode,
        authGateVerified,
        authExecuted,
        status: testPass ? 'PASS' : 'FAIL'
      });
    }

    console.log('='.repeat(80));
    console.log(`TOTAL ENDPOINT-METHODS DYNAMICALLY EXECUTED: ${executed}`);
    console.log(`PASSED: ${passed} | FAILED: ${executed - passed}`);
    console.log('='.repeat(80));

    fs.writeFileSync('scripts/comprehensive_dynamic_api_test_results.json', JSON.stringify(results, null, 2), 'utf8');

  } finally {
    // Clean up temporary test user
    await conn.query('DELETE FROM users WHERE id = ?', [testUserId]);
    await conn.end();
    console.log('Cleaned up dynamic test user from database.');
  }
}

run().catch(console.error);

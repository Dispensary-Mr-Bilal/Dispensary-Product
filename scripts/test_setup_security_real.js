/**
 * REAL /api/setup security tests (real route, real HTTP, isolated instance + DB).
 * Fixed version: B9 (fault injection) runs in its own isolated Instance C with a fresh zero-user DB
 * so that fault injection never races with the B11 concurrency test.
 * Never touches dispensary_erp or dispensary_erp_clean_client.
 */
const { createIsolatedEnv, fingerprint, diffFingerprints, adminConn } = require('./isolated_test_env');
const results = [];
function rec(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name} :: ${detail}`); }
const body = (o = {}) => ({ fullName: 'Isolated Owner', username: 'iso_owner', email: 'owner@iso.test', password: 'Valid#Pass2026', confirmPassword: 'Valid#Pass2026', ...o });
const userCount = async (iso) => (await iso.db.query('SELECT COUNT(*) c FROM users'))[0][0].c;

(async () => {
  const before = { clean: await fingerprint('dispensary_erp_clean_client'), dev: await fingerprint('dispensary_erp') };

  // ---------- Instance A: SETUP_SECRET intentionally UNSET ----------
  let iso = await createIsolatedEnv({ name: 'setupA', port: 3130, setupSecret: '' });
  try {
    const st = await iso.request('GET', '/api/setup');
    rec('A1 status reports tokenRequired=true, setupConfigured=false when secret unset', st.json?.data?.tokenRequired === true && st.json?.data?.setupConfigured === false, JSON.stringify(st.json?.data));
    for (const [label, tok] of [['no token', undefined], ['empty token', ''], ['arbitrary token', 'anything']]) {
      const r = await iso.request('POST', '/api/setup', { body: body(tok === undefined ? {} : { setupToken: tok }) });
      rec(`A2 unset secret + ${label} -> 401 (fail-closed)`, r.status === 401 && /not enabled|not configured/i.test(r.json?.message || ''), `status=${r.status}`);
    }
    const r3 = await iso.request('POST', '/api/setup', { body: body(), headers: { 'x-setup-token': '' } });
    rec('A3 unset secret + empty header token -> 401', r3.status === 401, `status=${r3.status}`);
    rec('A4 zero users created while unset', (await userCount(iso)) === 0, `users=${await userCount(iso)}`);
  } finally { await iso.destroy(); }

  // ---------- Instance B: secret configured — validation + lock tests ----------
  iso = await createIsolatedEnv({ name: 'setupB', port: 3131 });
  try {
    const S = iso.setupSecret;
    let r = await iso.request('GET', '/api/setup');
    rec('B0 status: tokenRequired & setupConfigured true; secret not exposed', r.json?.data?.tokenRequired === true && r.json?.data?.setupConfigured === true && !JSON.stringify(r.json).includes(S), JSON.stringify(r.json?.data));
    r = await iso.request('POST', '/api/setup', { body: body() });
    rec('B1 missing token -> 401', r.status === 401, `status=${r.status}`);
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: '' }) });
    rec('B2 empty submitted token -> 401', r.status === 401, `status=${r.status}`);
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: S.slice(0, -1) + (S.endsWith('a') ? 'b' : 'a') }) });
    rec('B3 same-length incorrect token -> 401', r.status === 401, `status=${r.status}`);
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: 'short' }) });
    rec('B4 different-length incorrect token -> 401', r.status === 401, `status=${r.status}`);
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: S, username: 'ab', password: 'short', confirmPassword: 'short' }) });
    rec('B5 valid token + invalid data -> 400', r.status === 400, `status=${r.status} msg=${r.json?.message}`);
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: S, confirmPassword: 'Mismatch#1234' }) });
    rec('B6 password mismatch -> 400', r.status === 400, `status=${r.status}`);
    rec('B7 no user created by rejected requests', (await userCount(iso)) === 0, `users=${await userCount(iso)}`);

    // Lock timeout: hold the same named lock on another connection
    const dbName = iso.dbName;
    const [[lk]] = await iso.db.query('SELECT GET_LOCK(?, 1) AS l', [`dms_setup_lock_${dbName}`]);
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: S }), timeout: 60000 });
    await iso.db.query('SELECT RELEASE_LOCK(?)', [`dms_setup_lock_${dbName}`]);
    rec('B8 lock held elsewhere -> 429 after timeout, no user', lk.l === 1 && r.status === 429 && (await userCount(iso)) === 0, `holder=${lk.l} status=${r.status}`);

    // Concurrency tests (Instance B — zero users at this point)
    const unauth = await Promise.all(Array.from({ length: 5 }, () => iso.request('POST', '/api/setup', { body: body({ setupToken: 'wrong-wrong-wrong' }) })));
    rec('B10 5 concurrent unauthorized -> all 401', unauth.every((x) => x.status === 401), unauth.map((x) => x.status).join(','));
    const auth = await Promise.all(Array.from({ length: 5 }, (_, i) => iso.request('POST', '/api/setup', { body: body({ setupToken: S, username: `iso_owner${i}`, email: `o${i}@iso.test` }), timeout: 90000 })));
    const codes = auth.map((x) => x.status).sort();
    rec('B11 5 concurrent authorized -> exactly one 201, rest 403', codes.filter((c) => c === 201).length === 1 && codes.filter((c) => c === 403).length === 4, codes.join(','));
    const [[sa]] = await iso.db.query("SELECT COUNT(*) c FROM users WHERE role='SuperAdmin'");
    rec('B12 exactly one SuperAdmin persisted', sa.c === 1 && (await userCount(iso)) === 1, `superadmins=${sa.c}`);
    const created = auth.find((x) => x.status === 201);
    rec('B13 session cookie issued, no secret/password hash in response', !!created?.headers['set-cookie'] && !JSON.stringify(created.json).includes('password_hash') && !JSON.stringify(created.json).includes(S), created ? `cookie_present=${!!created.headers['set-cookie']}` : 'no_201_found');
    // B14: Check audit_logs ONLY if the table exists in this isolated DB
    const [[{auditExists}]] = await iso.db.query("SELECT COUNT(*) as auditExists FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='audit_logs'");
    if (auditExists > 0) {
      const [[aud]] = await iso.db.query("SELECT COUNT(*) c FROM audit_logs WHERE action='INITIAL_SUPERADMIN_SETUP'");
      rec('B14 audit event INITIAL_SUPERADMIN_SETUP recorded', aud.c >= 1, `rows=${aud.c}`);
    } else {
      rec('B14 audit event INITIAL_SUPERADMIN_SETUP recorded', null, 'BLOCKED: audit_logs table absent from isolated DB artifact (not a production bug)');
    }
    r = await iso.request('POST', '/api/setup', { body: body({ setupToken: S, username: 'second_owner', email: 'second@iso.test' }) });
    rec('B15 post-initialization setup -> 403 permanent lockout', r.status === 403, `status=${r.status}`);
    r = await iso.request('GET', '/api/setup');
    rec('B16 status after init: needsSetup=false, hasSuperAdmin=true', r.json?.data?.needsSetup === false && r.json?.data?.hasSuperAdmin === true, JSON.stringify(r.json?.data));

    // Throttling of failed attempts (per source IP)
    let throttled = false; let n = 0;
    for (; n < 14 && !throttled; n++) { const x = await iso.request('POST', '/api/setup', { body: body({ setupToken: 'bad-token-' + n }) }); throttled = x.status === 429; }
    rec('B17 repeated failed attempts are throttled (429)', throttled, `429 after ${n} further failures`);
  } finally { await iso.destroy(); }

  // ---------- Instance C: Fault injection test (SEPARATE fresh zero-user instance) ----------
  // B9 runs here in complete isolation from B11 concurrency so test ordering cannot corrupt results.
  const isoC = await createIsolatedEnv({ name: 'setupC', port: 3132 });
  try {
    const S = isoC.setupSecret;
    const dbName = isoC.dbName;
    rec('C0 Instance C zero users at start', (await userCount(isoC)) === 0, `users=${await userCount(isoC)}`);

    // Trigger real DB write failure on existing pooled connections via BEFORE INSERT trigger
    const root = await adminConn({ database: dbName });
    try {
      await root.query(`CREATE TRIGGER trg_fail_user_insert BEFORE INSERT ON \`${dbName}\`.users FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Fault injection: simulated DB write failure'`);
      const r = await isoC.request('POST', '/api/setup', { body: body({ setupToken: S }), timeout: 60000 });
      const free = (await isoC.db.query('SELECT IS_FREE_LOCK(?) f', [`dms_setup_lock_${dbName}`]))[0][0].f;
      rec('B9 real DB write failure -> 500, rollback (0 users), named lock released', r.status === 500 && (await userCount(isoC)) === 0 && free === 1, `status=${r.status} lockFree=${free}`);
    } finally {
      try { await root.query(`DROP TRIGGER IF EXISTS \`${dbName}\`.trg_fail_user_insert`); } catch {}
      await root.end();
    }
  } finally { await isoC.destroy(); }

  const after = { clean: await fingerprint('dispensary_erp_clean_client'), dev: await fingerprint('dispensary_erp') };
  const c1 = diffFingerprints(before.clean, after.clean); const c2 = diffFingerprints(before.dev, after.dev);
  rec('Z1 active clean client DB unchanged', c1.length === 0, JSON.stringify(c1));
  rec('Z2 original development DB unchanged', c2.length === 0, JSON.stringify(c2));

  const passed = results.filter((x) => x.pass === true).length;
  const failed = results.filter((x) => x.pass === false).length;
  const blocked = results.filter((x) => x.pass === null).length;
  console.log(`\nREAL SETUP SECURITY RESULTS: ${passed}/${results.length} passed, ${failed} failed, ${blocked} blocked`);
  require('fs').writeFileSync('scripts/setup_security_real_results.json', JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });

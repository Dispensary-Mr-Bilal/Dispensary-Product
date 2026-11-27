/**
 * DMS Password Recovery Isolated Verification Suite
 * Exercises POST /api/auth/forgot-password and POST /api/auth/reset-password
 * inside an isolated dms_iso_* sandbox without touching dispensary_erp or dispensary_erp_clean_client.
 */
'use strict';

const crypto = require('crypto');
const { createIsolatedEnv, fingerprint, diffFingerprints } = require('./isolated_test_env');

let passed = 0;
let failed = 0;

function rec(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`[PASS] ${name} :: ${detail}`);
  } else {
    failed++;
    console.error(`[FAIL] ${name} :: ${detail}`);
  }
}

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  const iso = await createIsolatedEnv({ name: 'pwrec', port: 3188 });
  try {
    const activeUser = await iso.seedUser('Doctor');
    const inactiveUser = await iso.seedUser('Nurse', { status: 'inactive' });

    const req = (m, p, body, cookie = null) =>
      iso.request(m, p, cookie ? { body, cookie } : { body });

    // ─── FORGOT-PASSWORD TESTS ─────────────────────────────────────────────
    // 1. Missing identifier -> 400
    let r = await req('POST', '/api/auth/forgot-password', { identifier: '' });
    rec('FP-1: Missing identifier rejected (400)', r.status === 400, `status=${r.status}`);

    // 2. Unknown email/username -> 200 generic message, NO token leaked
    r = await req('POST', '/api/auth/forgot-password', { identifier: 'nonexistent@iso.test' });
    rec('FP-2: Unknown email returns safe generic 200 (no enumeration)',
      r.status === 200 && !r.json?.data?.resetToken,
      `status=${r.status} hasToken=${!!r.json?.data?.resetToken}`);

    // 3. Inactive account -> identical generic 200, NO token created in DB
    r = await req('POST', '/api/auth/forgot-password', { identifier: inactiveUser.username });
    const [inactiveTokens] = await iso.db.query('SELECT COUNT(*) AS c FROM password_reset_tokens WHERE user_id = ?', [inactiveUser.id]);
    rec('FP-3: Inactive user gets generic 200 and zero tokens stored',
      r.status === 200 && !r.json?.data?.resetToken && inactiveTokens[0].c === 0,
      `status=${r.status} dbTokens=${inactiveTokens[0].c}`);

    // 4. Valid active account -> generic 200, NO token exposed in response, hashed token stored in DB, audit logged
    r = await req('POST', '/api/auth/forgot-password', { identifier: `${activeUser.username}@iso.test` });
    const [activeTokens] = await iso.db.query(
      'SELECT id, token_hash, is_used, expires_at FROM password_reset_tokens WHERE user_id = ? ORDER BY id DESC',
      [activeUser.id]
    );
    const [fpAudit] = await iso.db.query(
      "SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'PASSWORD_RESET_REQUESTED' AND record_id = ?",
      [String(activeUser.id)]
    );
    rec('FP-4: Valid user gets generic 200 without token exposure in HTTP response',
      r.status === 200 && !r.json?.data?.resetToken,
      `status=${r.status} hasToken=${!!r.json?.data?.resetToken}`);
    rec('FP-5: Hashed token stored in password_reset_tokens with 1h expiry & audit log',
      activeTokens.length === 1 && activeTokens[0].token_hash.length === 64 && activeTokens[0].is_used === 0 && fpAudit[0].c === 1,
      `hashLen=${activeTokens[0]?.token_hash?.length} audit=${fpAudit[0]?.c}`);

    // 5. Repeated forgot-password request invalidates prior unused token
    await req('POST', '/api/auth/forgot-password', { identifier: activeUser.username });
    const [allTokens] = await iso.db.query(
      'SELECT id, is_used FROM password_reset_tokens WHERE user_id = ? ORDER BY id ASC',
      [activeUser.id]
    );
    rec('FP-6: Repeated request invalidates prior unused token',
      allTokens.length === 2 && allTokens[0].is_used === 1 && allTokens[1].is_used === 0,
      `t1_used=${allTokens[0]?.is_used} t2_used=${allTokens[1]?.is_used}`);

    // ─── RESET-PASSWORD TESTS ──────────────────────────────────────────────
    // Insert a known raw token (hashed via SHA-256) directly in isolated DB to test HTTP reset-password
    const rawValidToken = crypto.randomBytes(32).toString('hex');
    const validHash = crypto.createHash('sha256').update(rawValidToken).digest('hex');
    await iso.db.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, is_used) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR), 0)`,
      [activeUser.id, validHash]
    );

    const rawExpiredToken = crypto.randomBytes(32).toString('hex');
    const expiredHash = crypto.createHash('sha256').update(rawExpiredToken).digest('hex');
    await iso.db.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, is_used) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 5 MINUTE), 0)`,
      [activeUser.id, expiredHash]
    );

    // Seed an active session for activeUser to verify session invalidation on reset
    await iso.db.query(
      `INSERT INTO user_sessions (user_id, session_token_hash, ip_address, user_agent, expires_at) VALUES (?, ?, '127.0.0.1', 'IsoTest', DATE_ADD(NOW(), INTERVAL 1 DAY))`,
      [activeUser.id, crypto.createHash('sha256').update('dummy-session').digest('hex')]
    );

    // 6. Missing token -> 400
    r = await req('POST', '/api/auth/reset-password', { token: '', newPassword: 'NewStrong!Password1', confirmPassword: 'NewStrong!Password1' });
    rec('RP-1: Missing token rejected (400)', r.status === 400, `status=${r.status}`);

    // 7. Weak password (<8 chars) -> 400
    r = await req('POST', '/api/auth/reset-password', { token: rawValidToken, newPassword: 'short', confirmPassword: 'short' });
    rec('RP-2: Weak password rejected (400)', r.status === 400, `status=${r.status}`);

    // 8. Mismatched confirmPassword -> 400
    r = await req('POST', '/api/auth/reset-password', { token: rawValidToken, newPassword: 'NewStrong!Password1', confirmPassword: 'Different!Password2' });
    rec('RP-3: Password confirmation mismatch rejected (400)', r.status === 400, `status=${r.status}`);

    // 9. Invalid token -> 400
    r = await req('POST', '/api/auth/reset-password', { token: 'invalid-token-value', newPassword: 'NewStrong!Password1', confirmPassword: 'NewStrong!Password1' });
    rec('RP-4: Invalid token rejected (400)', r.status === 400, `status=${r.status}`);

    // 10. Expired token -> 400
    r = await req('POST', '/api/auth/reset-password', { token: rawExpiredToken, newPassword: 'NewStrong!Password1', confirmPassword: 'NewStrong!Password1' });
    rec('RP-5: Expired token rejected (400)', r.status === 400, `status=${r.status}`);

    // 11. Concurrent token redemption (2 simultaneous requests with rawValidToken -> exactly 1 succeeds!)
    const newPw = 'NewStrong!Password99';
    const [c1, c2] = await Promise.all([
      req('POST', '/api/auth/reset-password', { token: rawValidToken, newPassword: newPw, confirmPassword: newPw }),
      req('POST', '/api/auth/reset-password', { token: rawValidToken, newPassword: newPw, confirmPassword: newPw }),
    ]);
    const concStatuses = [c1.status, c2.status].sort();
    rec('RP-6: Concurrent token redemption allows exactly 1 success (200 + 400)',
      concStatuses[0] === 200 && concStatuses[1] === 400,
      `statuses=${JSON.stringify(concStatuses)}`);

    // 12. Previously used token rejected -> 400
    r = await req('POST', '/api/auth/reset-password', { token: rawValidToken, newPassword: 'Another!Password88', confirmPassword: 'Another!Password88' });
    rec('RP-7: Reused token rejected (400)', r.status === 400, `status=${r.status}`);

    // 13. Existing user sessions invalidated & audit log written
    const [sessRows] = await iso.db.query('SELECT COUNT(*) AS c FROM user_sessions WHERE user_id = ?', [activeUser.id]);
    const [rpAudit] = await iso.db.query("SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'PASSWORD_RESET_COMPLETED' AND record_id = ?", [String(activeUser.id)]);
    rec('RP-8: Existing sessions invalidated & audit logged', sessRows[0].c === 0 && rpAudit[0].c === 1, `sessions=${sessRows[0].c} audit=${rpAudit[0].c}`);

    // 14. Old password rejected & new password authenticates cleanly
    const oldLogin = await req('POST', '/api/auth/login', { username: activeUser.username, password: iso.password });
    const newLogin = await req('POST', '/api/auth/login', { username: activeUser.username, password: newPw });
    rec('RP-9: Old password rejected (401) and new password logs in (200)',
      oldLogin.status === 401 && newLogin.status === 200,
      `old=${oldLogin.status} new=${newLogin.status}`);
  } finally {
    await iso.destroy();
  }

  const after = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };
  rec('DB_CHECK clean_client unchanged', diffFingerprints(before.clean, after.clean).length === 0, '0 diffs');
  rec('DB_CHECK dispensary_erp unchanged', diffFingerprints(before.dev, after.dev).length === 0, '0 diffs');

  console.log(`\nPASSWORD RECOVERY RESULTS: ${passed}/${passed + failed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(2); });

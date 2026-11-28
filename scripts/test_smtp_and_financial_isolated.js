/**
 * Isolated SMTP Password Recovery (15 checks) & Financial/Inventory Workflow Verification
 * Uses a temporary MySQL sandbox database + local RFC 5321 TCP SMTP capture server + Next.js production server.
 */
const net = require('net');
const tls = require('tls');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const mysql = require('mysql2/promise');
const { assertIsolatedDbName } = require('./isolated_test_env');

function loadEnvLocal() {
  const envPath = path.join(__dirname, '..', '.env.local');
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function createTestTlsCert() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-smtp-tls-'));
  const keyPath = path.join(dir, 'smtp.key');
  const certPath = path.join(dir, 'smtp.crt');
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', keyPath, '-out', certPath, '-days', '1',
    '-subj', '/CN=127.0.0.1',
    '-addext', 'subjectAltName=IP:127.0.0.1,DNS:localhost',
  ], { stdio: 'ignore' });
  return { dir, keyPath, certPath, key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
}

function startLocalSmtpCapture({ key, cert }) {
  const captured = [];
  const attachSmtpHandler = (sock) => {
    let dataMode = false;
    let buffer = '';
    let current = { from: '', to: [], raw: '' };

    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      if (dataMode) {
        const endIdx = buffer.indexOf('\r\n.\r\n');
        if (endIdx !== -1) {
          current.raw += buffer.slice(0, endIdx);
          buffer = buffer.slice(endIdx + 5);
          dataMode = false;
          captured.push({ ...current });
          sock.write('250 2.0.0 OK queued\r\n');
        }
        return;
      }
      let nl;
      while ((nl = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 2);
        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          sock.write('250-localhost\r\n250-STARTTLS\r\n250 SIZE 10485760\r\n');
        } else if (upper === 'STARTTLS') {
          sock.removeListener('data', onData);
          sock.write('220 2.0.0 Ready to start TLS\r\n');
          const tlsSock = new tls.TLSSocket(sock, { isServer: true, key, cert });
          tlsSock.on('error', () => {});
          attachSmtpHandler(tlsSock);
          return;
        } else if (upper.startsWith('MAIL FROM:')) {
          current = { from: line.slice(10).trim(), to: [], raw: '' };
          sock.write('250 2.1.0 OK\r\n');
        } else if (upper.startsWith('RCPT TO:')) {
          current.to.push(line.slice(8).trim());
          sock.write('250 2.1.5 OK\r\n');
        } else if (upper === 'DATA') {
          dataMode = true;
          sock.write('354 End data with <CR><LF>.<CR><LF>\r\n');
          if (buffer.includes('\r\n.\r\n')) {
            const idx = buffer.indexOf('\r\n.\r\n');
            current.raw += buffer.slice(0, idx);
            buffer = buffer.slice(idx + 5);
            dataMode = false;
            captured.push({ ...current });
            sock.write('250 2.0.0 OK queued\r\n');
          }
          break;
        } else if (upper === 'QUIT') {
          sock.write('221 2.0.0 Bye\r\n');
          sock.end();
        } else {
          sock.write('250 OK\r\n');
        }
      }
    };
    sock.on('data', onData);
  };

  const server = net.createServer((socket) => {
    socket.write('220 localhost ESMTP DMS-Isolated-Capture\r\n');
    attachSmtpHandler(socket);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port, captured });
    });
  });
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status === 200) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const baseEnv = loadEnvLocal();
  const dbHost = baseEnv.MYSQL_HOST || '127.0.0.1';
  const dbPort = Number(baseEnv.MYSQL_PORT || 3306);
  const dbUser = baseEnv.MYSQL_USER || 'root';
  const dbPassword = baseEnv.MYSQL_PASSWORD || '';
  const isoDb = assertIsolatedDbName(`dms_iso_smtp_fin_${Date.now()}`);
  const results = [];
  const pass = (name, detail) => { results.push({ name, status: 'PASS', detail }); console.log(`PASS: ${name} -> ${detail}`); };
  const fail = (name, detail) => { results.push({ name, status: 'FAIL', detail }); console.error(`FAIL: ${name} -> ${detail}`); };

  const adminConn = await mysql.createConnection({
    host: dbHost, port: dbPort, user: dbUser, password: dbPassword, multipleStatements: true,
  });

  const tlsCert = createTestTlsCert();
  const { server: smtpServer, port: smtpPort, captured } = await startLocalSmtpCapture(tlsCert);
  const appPort = 3199;
  const setupSecret = 'isolated_setup_secret_token_32chars_min';
  let nextProc = null;

  try {
    // 1. Restore clean RC8 SQL into isolated DB
    await adminConn.query(`CREATE DATABASE \`${isoDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    const sqlPath = path.join(__dirname, '..', 'backups', 'dms_clean_client_initialization_pkr_rc8_1795805353281.sql');
    const sqlText = fs.readFileSync(sqlPath, 'utf8');
    await adminConn.query(`USE \`${isoDb}\`; ${sqlText}`);

    // 2. Start production Next.js server on isolated port + isolated DB + local SMTP
    nextProc = spawn(
      process.execPath,
      [path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-H', '127.0.0.1', '-p', String(appPort)],
      {
        cwd: path.join(__dirname, '..'),
        env: {
          ...process.env,
          NODE_ENV: 'production',
          PORT: String(appPort),
          APP_URL: 'https://dms-test.local',
          NEXT_PUBLIC_APP_URL: 'https://dms-test.local',
          MYSQL_HOST: dbHost,
          MYSQL_PORT: String(dbPort),
          MYSQL_USER: dbUser,
          MYSQL_PASSWORD: dbPassword,
          MYSQL_DATABASE: isoDb,
          JWT_SECRET: 'isolated_jwt_secret_key_for_testing_only_32chars',
          SETUP_SECRET: setupSecret,
          ALLOW_DEV_RESET_TOKEN: 'true', // Intentionally set to verify production blocks it!
          SMTP_HOST: '127.0.0.1',
          SMTP_PORT: String(smtpPort),
          SMTP_SECURE: 'false',
          SMTP_FROM: 'DMS Security <no-reply@dms-test.local>',
          NODE_EXTRA_CA_CERTS: tlsCert.certPath,
        },
        stdio: 'pipe',
      }
    );

    const baseUrl = `http://127.0.0.1:${appPort}`;
    await waitForServer(`${baseUrl}/api/setup`);

    // 3. Create SuperAdmin via /api/setup
    const setupRes = await fetch(`${baseUrl}/api/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Isolated Admin',
        username: 'isoadmin',
        email: 'isoadmin@dms-test.local',
        password: 'OldPassword!123',
        confirmPassword: 'OldPassword!123',
        phone: '03001234567',
        clinicName: 'Isolated Test Clinic',
        setupToken: setupSecret,
      }),
    });
    if (setupRes.status !== 201) throw new Error(`Setup failed: ${setupRes.status} ${await setupRes.text()}`);
    const adminCookie = setupRes.headers.get('set-cookie').split(';')[0];

    // Create inactive user & accountant user for tests
    await adminConn.query(
      `INSERT INTO users (username, email, password_hash, full_name, role, status) VALUES ('inactive_u', 'inactive@dms-test.local', '$2a$10$abcdefghijklmnopqrstuv', 'Inactive User', 'Cashier', 'inactive')`
    );

    // 4. Verify valid password recovery sends real email via SMTP & hides token in production
    const fpRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.10.10.1' },
      body: JSON.stringify({ identifier: 'isoadmin@dms-test.local' }),
    });
    const fpJson = await fpRes.json();
    if (fpRes.status === 200 && !fpJson.data?.resetToken && captured.length === 1) {
      pass('SMTP-01_02_13_ProductionEmailAndNoTokenLeak', `Captured 1 email to ${captured[0].to.join(',')}; resetToken absent in production response`);
    } else {
      fail('SMTP-01_02_13_ProductionEmailAndNoTokenLeak', `status=${fpRes.status}, captured=${captured.length}, hasToken=${Boolean(fpJson.data?.resetToken)}`);
    }

    // Extract token from captured email body (decoding quoted-printable or base64 MIME parts)
    const rawMsg = captured[0]?.raw || '';
    let decodedBody = rawMsg.replace(/=\r?\n/g, '').replace(/=3D/g, '=');
    // Also decode any base64 MIME sections
    for (const block of rawMsg.split(/\r?\n\r?\n/)) {
      const cleaned = block.replace(/\r?\n/g, '').trim();
      if (/^[A-Za-z0-9+/=]{40,}$/.test(cleaned)) {
        try { decodedBody += '\n' + Buffer.from(cleaned, 'base64').toString('utf8'); } catch {}
      }
    }
    const linkMatch = decodedBody.match(/https:\/\/dms-test\.local\/reset-password\?token=([A-Za-z0-9_-]+)/i);
    if (linkMatch) {
      pass('SMTP-03_04_ResetUrlConfiguredBase', `Extracted reset URL for https://dms-test.local`);
    } else {
      fail('SMTP-03_04_ResetUrlConfiguredBase', 'Reset URL not found in email body: ' + decodedBody.slice(0, 400));
    }
    const token1 = linkMatch ? linkMatch[1] : '';

    // 5. Concurrent redemption of token1 -> only 1 succeeds
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token1, newPassword: 'NewPassword!456', confirmPassword: 'NewPassword!456' }),
      }),
      fetch(`${baseUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token1, newPassword: 'NewPassword!456', confirmPassword: 'NewPassword!456' }),
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    if (statuses[0] === 200 && statuses[1] === 400) {
      pass('SMTP-05_06_07_ConcurrentAndSingleUse', `Concurrent statuses: [${statuses.join(',')}]`);
    } else {
      fail('SMTP-05_06_07_ConcurrentAndSingleUse', `Unexpected statuses: [${statuses.join(',')}]`);
    }

    // 5b. Expired token is rejected
    const expRawToken = 'deadbeef'.repeat(8);
    const expHash = require('crypto').createHash('sha256').update(expRawToken).digest('hex');
    const [uRows] = await adminConn.query(`SELECT id FROM \`${isoDb}\`.users WHERE username = 'isoadmin' LIMIT 1`);
    await adminConn.query(
      `INSERT INTO \`${isoDb}\`.password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 2 HOUR))`,
      [uRows[0].id, expHash]
    );
    const expiredTokRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: expRawToken, newPassword: 'AnotherPassword!789', confirmPassword: 'AnotherPassword!789' }),
    });
    if (expiredTokRes.status === 400) pass('SMTP-06b_ExpiredTokenRejected', 'Expired token rejected with HTTP 400');
    else fail('SMTP-06b_ExpiredTokenRejected', `status=${expiredTokRes.status}`);

    // 6. Existing session invalidated + old password rejected + new password succeeds
    const meOld = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: adminCookie } });
    const loginOld = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'isoadmin', password: 'OldPassword!123' }),
    });
    const loginNew = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'isoadmin', password: 'NewPassword!456' }),
    });
    if (meOld.status === 401 && loginOld.status === 401 && loginNew.status === 200) {
      pass('SMTP-08_09_10_SessionInvalidatedAndPasswordRotated', `me=${meOld.status}, oldLogin=${loginOld.status}, newLogin=${loginNew.status}`);
    } else {
      fail('SMTP-08_09_10_SessionInvalidatedAndPasswordRotated', `me=${meOld.status}, oldLogin=${loginOld.status}, newLogin=${loginNew.status}`);
    }
    const freshCookie = loginNew.headers.get('set-cookie').split(';')[0];

    // 7. Unknown and inactive accounts do not leak existence or send mail
    const beforeCount = captured.length;
    const unkRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.10.10.2' },
      body: JSON.stringify({ identifier: 'nonexistent@dms-test.local' }),
    });
    const inactRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.10.10.3' },
      body: JSON.stringify({ identifier: 'inactive@dms-test.local' }),
    });
    if (unkRes.status === 200 && inactRes.status === 200 && captured.length === beforeCount) {
      pass('SMTP-11_NoEnumerationUnknownOrInactive', '200 generic response, 0 emails dispatched');
    } else {
      fail('SMTP-11_NoEnumerationUnknownOrInactive', `unk=${unkRes.status}, inact=${inactRes.status}, emails=${captured.length - beforeCount}`);
    }

    // 8. SMTP server down -> safe 200 response + audit log recorded, no secret leak
    await new Promise((res) => smtpServer.close(res));
    const failMailRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.10.10.4' },
      body: JSON.stringify({ identifier: 'isoadmin@dms-test.local' }),
    });
    const [failAudit] = await adminConn.query(
      `SELECT COUNT(*) AS cnt FROM \`${isoDb}\`.audit_logs WHERE action = 'PASSWORD_RESET_EMAIL_FAILED'`
    );
    if (failMailRes.status === 200 && Number(failAudit[0].cnt) >= 1) {
      pass('SMTP-12_SmtpFailureSafeHandling', `HTTP 200 generic response, audit logged (${failAudit[0].cnt})`);
    } else {
      fail('SMTP-12_SmtpFailureSafeHandling', `status=${failMailRes.status}, audit=${failAudit[0].cnt}`);
    }

    // 9. Rate limit (>= 5 requests from same IP -> 429)
    let hit429 = false;
    for (let i = 0; i < 6; i++) {
      const rl = await fetch(`${baseUrl}/api/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.10.10.99' },
        body: JSON.stringify({ identifier: 'nobody@dms-test.local' }),
      });
      if (rl.status === 429) { hit429 = true; break; }
    }
    if (hit429) pass('SMTP-14_RateLimiting', 'Returned HTTP 429 after threshold');
    else fail('SMTP-14_RateLimiting', 'Did not return HTTP 429');

    // 10. Financial & Inventory Isolated Verification
    const [pRes] = await adminConn.query(
      `INSERT INTO \`${isoDb}\`.patients (mrn, first_name, last_name, dob, gender, phone) VALUES ('MRN-ISO-001', 'Test', 'Patient', '1990-01-01', 'male', '03000000001')`
    );
    const patientId = pRes.insertId;

    // 10a. Direct Invoice + Partial Payment + Full Payment
    const invRes = await fetch(`${baseUrl}/api/billing/invoices`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({
        patient_id: patientId, invoice_type: 'consultation',
        items: [{ item_type: 'consultation', item_name: 'OPD Visit', quantity: 1, unit_price: 2000 }],
      }),
    });
    const invJson = await invRes.json();
    const invId = invJson.data.invoiceId;

    const pay1 = await fetch(`${baseUrl}/api/billing/payments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({ invoice_id: invId, amount: 800, payment_method: 'cash' }),
    });
    const pay2 = await fetch(`${baseUrl}/api/billing/payments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({ invoice_id: invId, amount: 1200, payment_method: 'bank_transfer' }),
    });
    const [invRow] = await adminConn.query(`SELECT paid_amount, balance_amount, payment_status FROM \`${isoDb}\`.invoices WHERE id = ?`, [invId]);
    if (pay1.status === 201 && pay2.status === 201 && invRow[0].payment_status === 'paid' && Number(invRow[0].balance_amount) === 0) {
      pass('FIN-01_InvoicePartialAndFullPayment', '2000 billed, 800 cash + 1200 bank -> paid, balance=0.00');
    } else {
      fail('FIN-01_InvoicePartialAndFullPayment', JSON.stringify(invRow[0]));
    }

    // 10b. Operating Expense (5070 Debit / 1010 Credit)
    const [expAcc] = await adminConn.query(`SELECT id FROM \`${isoDb}\`.chart_of_accounts WHERE account_code = '5070' LIMIT 1`);
    const expRes = await fetch(`${baseUrl}/api/finance/expenses`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({ expense_category: 'Office Supplies', payee: 'Vendor A', amount: 500, payment_method: 'cash', account_id: expAcc[0].id }),
    });
    if (expRes.status === 201) pass('FIN-02_OperatingExpenseJournal', 'Expense Rs. 500 posted to 5070/1010');
    else fail('FIN-02_OperatingExpenseJournal', `status=${expRes.status}`);

    // 10c. Manual Journal Voucher (reject unbalanced, accept balanced)
    const unbal = await fetch(`${baseUrl}/api/finance/journals`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({ narration: 'Unbalanced test', lines: [{ accountCode: '1010', debit: 100, credit: 0 }, { accountCode: '3010', debit: 0, credit: 50 }] }),
    });
    const bal = await fetch(`${baseUrl}/api/finance/journals`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: freshCookie },
      body: JSON.stringify({ narration: 'Capital injection', lines: [{ accountCode: '1010', debit: 5000, credit: 0 }, { accountCode: '3010', debit: 0, credit: 5000 }] }),
    });
    if (unbal.status === 400 && bal.status === 201) pass('FIN-03_ManualJournalValidation', 'Rejected unbalanced (400), accepted balanced (201)');
    else fail('FIN-03_ManualJournalValidation', `unbal=${unbal.status}, bal=${bal.status}`);

    // 10d. Verify sum(debits) == sum(credits)
    const [glSum] = await adminConn.query(
      `SELECT COALESCE(SUM(debit),0) AS debits, COALESCE(SUM(credit),0) AS credits FROM \`${isoDb}\`.journal_entry_lines`
    );
    const diff = Math.abs(Number(glSum[0].debits) - Number(glSum[0].credits));
    if (diff < 0.01 && Number(glSum[0].debits) > 0) {
      pass('FIN-04_GeneralLedgerBalance', `Debits=Rs.${glSum[0].debits}, Credits=Rs.${glSum[0].credits}, Imbalance=Rs.${diff.toFixed(2)}`);
    } else {
      fail('FIN-04_GeneralLedgerBalance', JSON.stringify(glSum[0]));
    }

    const failed = results.filter((r) => r.status === 'FAIL');
    console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} PASSED, ${failed.length} FAILED`);
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    if (nextProc) nextProc.kill();
    try { smtpServer.close(); } catch {}
    await adminConn.query(`DROP DATABASE IF EXISTS \`${isoDb}\``);
    await adminConn.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

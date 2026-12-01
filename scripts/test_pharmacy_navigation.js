/**
 * DMS Pharmacy Submenu Navigation, Global Tabs, URL Sync, RBAC & Responsive Verification Suite
 * Tests the compiled Next.js production build in real headless Chrome (CDP) with zero Railway mutations.
 */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { SignJWT } = require('jose');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const APP_PORT = 3108;
const CDP_PORT = 9568;

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve(JSON.parse(data)));
      })
      .on('error', reject);
  });
}

function loadEnv() {
  const env = {};
  if (fs.existsSync('.env.local')) {
    fs.readFileSync('.env.local', 'utf8')
      .split(/\r?\n/)
      .forEach((l) => {
        const idx = l.indexOf('=');
        if (idx > 0 && !l.trim().startsWith('#')) {
          env[l.slice(0, idx).trim()] = l.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
        }
      });
  }
  return env;
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/api/setup`, { redirect: 'manual' });
      if (r.status > 0) return;
    } catch {}
    await delay(400);
  }
  throw new Error('Next.js server did not become ready in time');
}

async function main() {
  const env = loadEnv();
  const secretKey = new TextEncoder().encode(
    env.JWT_SECRET || 'f4a7c8d9e2b1456a89c0123456789abcdef0123456789abcdef0123456789abcdef0'
  );

  const superToken = await new SignJWT({
    id: 1,
    username: 'zaini',
    email: 'zainabasghar307@gmail.com',
    role: 'SuperAdmin',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secretKey);

  const receptionistToken = await new SignJWT({
    id: 999,
    username: 'test_recep',
    role: 'Receptionist',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secretKey);

  const pharmacistToken = await new SignJWT({
    id: 998,
    username: 'test_pharm',
    role: 'Pharmacist',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secretKey);

  console.log('================================================================');
  console.log('   DMS PHARMACY NAVIGATION, GLOBAL SYNC & RESPONSIVE BROWSER SUITE');
  console.log('================================================================');

  const baseUrl = `http://127.0.0.1:${APP_PORT}`;
  const nextBin = require.resolve('next/dist/bin/next');
  const nextServer = spawn(process.execPath, [nextBin, 'start', '-p', String(APP_PORT)], {
    stdio: 'pipe',
  });

  let chrome = null;
  let ws = null;
  const userDataDir = path.join(process.env.TEMP, `chrome_pharm_${Date.now()}`);
  const results = [];
  const record = (name, pass, detail = '') => {
    results.push({ name, pass });
    console.log(`${pass ? '✅ PASS' : '❌ FAIL'}: ${name}${detail ? ' — ' + detail : ''}`);
  };

  try {
    await waitForServer(baseUrl);
    // Warm /api/setup and adapt expected entry target cleanly to genuine DB initialization state
    const setupJsonRes = await fetch(`${baseUrl}/api/setup`).then((r) => r.json()).catch(() => null);
    const isUninitialized = setupJsonRes?.data?.status === 'UNINITIALIZED';
    const expectedEntry = isUninitialized ? '/setup' : '/login';

    // 1. Live Server HTTP & RBAC Tests (against real Next.js runtime + Railway)
    const rootRes = await fetch(`${baseUrl}/`, { redirect: 'manual' });
    record(`HTTP Entry / redirects cleanly to ${expectedEntry}`, rootRes.status === 307 && rootRes.headers.get('location')?.endsWith(expectedEntry), `status=${rootRes.status}, loc=${rootRes.headers.get('location')}`);

    if (!isUninitialized) {
      const previewRes = await fetch(`${baseUrl}/setup?preview=1`, { redirect: 'manual' });
      const previewBodySample = previewRes.status === 200 ? (await previewRes.text()).slice(0, 200).replace(/\s+/g, ' ') : '';
      record('Security: /setup?preview=1 blocked and redirected to /login', previewRes.status === 307 && previewRes.headers.get('location')?.endsWith('/login'), `status=${previewRes.status}, loc=${previewRes.headers.get('location')}, setupStatus=${setupJsonRes?.data?.status} ${previewBodySample}`);
    } else {
      const loginRedirRes = await fetch(`${baseUrl}/login`, { redirect: 'manual' });
      record('Security: /login redirects cleanly to /setup when UNINITIALIZED (no flicker)', loginRedirRes.status === 307 && loginRedirRes.headers.get('location')?.endsWith('/setup'), `status=${loginRedirRes.status}, loc=${loginRedirRes.headers.get('location')}`);
      const badSetupRes = await fetch(`${baseUrl}/api/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: 'Test', username: 'probeadmin', email: 'probe@example.com', password: 'Password123!', setupToken: 'invalid-token-000' }),
      });
      const setupAfterBad = await fetch(`${baseUrl}/api/setup`).then((r) => r.json()).catch(() => null);
      record('Security: POST /api/setup rejects invalid token without creating user', badSetupRes.status === 401 && setupAfterBad?.data?.userCount === 0, `status=${badSetupRes.status}, userCount=${setupAfterBad?.data?.userCount}`);
    }

    // 1b. Centralized Validation & Error Normalization Verification
    const validationUrl = require('url').pathToFileURL(path.join(process.cwd(), 'src/lib/validation.js')).href;
    const valMod = await import(validationUrl);
    const zodNaN = valMod.normalizeErrorDetails(
      JSON.stringify([{ expected: 'number', code: 'invalid_type', path: ['patient_id'], message: 'Invalid input: expected number, received NaN' }]),
      400
    );
    const dupErr = valMod.normalizeErrorDetails({ code: 'ER_DUP_ENTRY', message: "Duplicate entry 'test@x.com' for key 'email'" }, 500);
    const fkErr = valMod.normalizeErrorDetails({ code: 'ER_ROW_IS_REFERENCED_2', message: 'Cannot delete or update a parent row: a foreign key constraint fails' }, 500);
    const connErr = valMod.normalizeErrorDetails({ code: 'ECONNREFUSED', message: 'connect ECONNREFUSED 127.0.0.1:3306' }, 500);
    const sqlLeak = valMod.normalizeErrorDetails(new Error("You have an error in your SQL syntax near 'FROM'"), 500);
    record(
      'Validation Normalization: Zod/DB/SQL errors convert to user-friendly messages without leaks',
      zodNaN.message === 'Please select a patient.' &&
        zodNaN.fieldErrors?.patient_id === 'Please select a patient.' &&
        dupErr.status === 409 &&
        dupErr.message === 'A record with these details already exists.' &&
        fkErr.status === 409 &&
        fkErr.message.includes('linked to existing records') &&
        connErr.status === 503 &&
        !sqlLeak.message.includes('SQL syntax'),
      JSON.stringify({ zodMsg: zodNaN.message, dupStatus: dupErr.status, fkStatus: fkErr.status, connStatus: connErr.status, sqlMsg: sqlLeak.message })
    );

    const unauthPharm = await fetch(`${baseUrl}/pharmacy?tab=batches`, { redirect: 'manual' });
    record('Auth: Unauthenticated /pharmacy?tab=batches redirected to /login', unauthPharm.status === 307 && unauthPharm.headers.get('location')?.includes('/login'), `status=${unauthPharm.status}`);

    const recepPharm = await fetch(`${baseUrl}/pharmacy?tab=batches`, {
      redirect: 'manual',
      headers: { Cookie: `dispensary_session=${receptionistToken}` },
    });
    record('RBAC Test H: Receptionist blocked from /pharmacy (307 denied)', recepPharm.status === 307 && recepPharm.headers.get('location')?.includes('denied=pharmacy'), `loc=${recepPharm.headers.get('location')}`);

    const pharmAccess = await fetch(`${baseUrl}/pharmacy?tab=batches`, {
      redirect: 'manual',
      headers: { Cookie: `dispensary_session=${pharmacistToken}` },
    });
    record('RBAC: Pharmacist permitted on /pharmacy?tab=batches (200)', pharmAccess.status === 200, `status=${pharmAccess.status}`);

    const apiNoAuth = await Promise.all([
      fetch(`${baseUrl}/api/pharmacy`),
      fetch(`${baseUrl}/api/pharmacy/batches`),
      fetch(`${baseUrl}/api/pharmacy/dispense`),
      fetch(`${baseUrl}/api/pharmacy/dispense`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
      fetch(`${baseUrl}/api/account/settings`),
    ]);
    record('API Auth: Unauthenticated Pharmacy + /api/account/settings alias return 401', apiNoAuth.every((r) => r.status === 401), apiNoAuth.map((r) => r.status).join(','));

    // 2. Real Headless Chrome CDP Session
    if (!fs.existsSync(CHROME_PATH)) {
      throw new Error(`Chrome executable not found at ${CHROME_PATH}`);
    }

    chrome = spawn(
      CHROME_PATH,
      [
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        'about:blank',
      ],
      { stdio: 'ignore' }
    );

    let targets = null;
    for (let i = 0; i < 30; i++) {
      await delay(300);
      try {
        targets = await getJson(`http://127.0.0.1:${CDP_PORT}/json`);
        if (targets && targets.length > 0) break;
      } catch {}
    }
    if (!targets?.length) throw new Error('Chrome DevTools target failed to start');

    const WebSocket = require(path.join(__dirname, '../node_modules/next/dist/compiled/ws'));
    ws = new WebSocket(targets[0].webSocketDebuggerUrl);

    let msgId = 1;
    const callbacks = new Map();
    const apiFetches = [];
    const runtimeErrors = [];
    const consoleLogs = [];

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        callbacks.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    const respondJson = (requestId, payload) =>
      send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
        body: Buffer.from(JSON.stringify({ success: true, message: 'Success', data: payload })).toString('base64'),
      });

    ws.on('message', async (raw) => {
      const msg = JSON.parse(raw);
      if (msg.id && callbacks.has(msg.id)) {
        const cb = callbacks.get(msg.id);
        callbacks.delete(msg.id);
        if (msg.error) cb.reject(msg.error);
        else cb.resolve(msg.result);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        runtimeErrors.push(msg.params?.exceptionDetails?.text || 'Uncaught exception');
      }
      if (msg.method === 'Runtime.consoleAPICalled') {
        const args = (msg.params?.args || []).map((a) => a.value || a.description || '').join(' ');
        if (msg.params?.type === 'error' || msg.params?.type === 'warning') consoleLogs.push(`${msg.params.type}:${args}`);
      }
      if (msg.method === 'Fetch.requestPaused') {
        const { requestId, request } = msg.params;
        const u = new URL(request.url);
        if (u.pathname.startsWith('/api/')) {
          apiFetches.push(u.pathname + u.search);
          try {
            if (u.pathname === '/api/auth/me') {
              await respondJson(requestId, {
                user: { id: 1, username: 'zaini', fullName: 'Zaini SuperAdmin', role: 'SuperAdmin' },
              });
            } else if (u.pathname === '/api/pharmacy') {
              await respondJson(requestId, [
                {
                  id: 1,
                  item_code: 'MED-0001',
                  brand_name: 'Augmentin',
                  generic_name: 'Co-Amoxiclav',
                  category: 'Tablet',
                  strength: '625mg',
                  unit: 'Pcs',
                  total_stock: 120,
                  min_reorder_level: 20,
                  stock_valuation: 270,
                  status: 'active',
                  batches: [{ id: 11, batch_number: 'B-FEFO-1', expiry_date: '2027-06-01', purchase_rate: 1.5, selling_price: 2.25, current_qty: 120 }],
                },
              ]);
            } else if (u.pathname === '/api/pharmacy/batches') {
              await respondJson(requestId, [
                {
                  id: 11,
                  medicine_id: 1,
                  batch_number: 'B-FEFO-1',
                  brand_name: 'Augmentin',
                  generic_name: 'Co-Amoxiclav',
                  expiry_date: '2027-06-01',
                  initial_qty: 120,
                  current_qty: 120,
                  unit: 'Pcs',
                  purchase_rate: 1.5,
                  selling_price: 2.25,
                  status: 'available',
                },
              ]);
            } else if (u.pathname === '/api/pharmacy/dispense') {
              await respondJson(requestId, [
                {
                  id: 1,
                  created_at: '2026-12-01T10:00:00Z',
                  medicine_id: 1,
                  brand_name: 'Augmentin',
                  batch_number: 'B-FEFO-1',
                  quantity_change: -2,
                  unit_rate: 2.25,
                  total_amount: 4.5,
                  remarks: 'Dispensed to Patient #1',
                  dispensed_by: 'zaini',
                },
              ]);
            } else if (u.pathname === '/api/pharmacy/adjustments') {
              await respondJson(requestId, []);
            } else if (u.pathname === '/api/patients') {
              await respondJson(requestId, { patients: [], pagination: { total: 0, page: 1, limit: 25, totalPages: 1 } });
            } else if (u.pathname.startsWith('/api/billing/')) {
              await respondJson(requestId, []);
            } else if (u.pathname === '/api/doctors') {
              await respondJson(requestId, []);
            } else if (u.pathname === '/api/dashboard') {
              await respondJson(requestId, { kpis: {}, lowStockAlerts: [], expiryAlerts: [] });
            } else if (u.pathname === '/api/laboratory/catalog') {
              await respondJson(requestId, [{ id: 1, test_code: 'LAB-CBC', test_name: 'Complete Blood Count', category: 'Hematology', sample_type: 'Blood', turnaround_hours: 4, price: 500, is_active: 1 }]);
            } else if (u.pathname === '/api/hr/leaves') {
              await respondJson(requestId, [{ id: 1, employee_code: 'EMP-001', first_name: 'Sara', last_name: 'Khan', department: 'Nursing', leave_type: 'annual', start_date: '2026-12-05', end_date: '2026-12-06', reason: 'Personal Leave', status: 'pending' }]);
            } else if (u.pathname === '/api/finance/accounts') {
              await respondJson(requestId, [{ id: 1, account_code: '1010', account_name: 'Cash Vault', account_type: 'Asset', current_balance: 5000, is_active: 1 }]);
            } else if (u.pathname === '/api/finance/reconciliation') {
              await respondJson(requestId, {
                areas: [{ id: 4, area: 'General Consumables', accountCode: '1050', subledgerBalance: null, glBalance: 0, difference: null, status: 'NOT_CONFIGURED' }],
                bankReconciliations: [],
                statusCounts: { reconciled: 10, variance: 0, notConfigured: 1, notReconciled: 0, approvedNotApplicable: 0 },
                allReconciled: false,
              });
            } else if (u.pathname === '/api/finance/statements') {
              await respondJson(requestId, { incomeStatement: {}, balanceSheet: {}, trialBalance: { accounts: [] } });
            } else if (u.pathname === '/api/finance/periods') {
              await respondJson(requestId, { periods: [], openings: [] });
            } else if (u.pathname === '/api/finance/transfers') {
              await respondJson(requestId, { transfers: [], reconciliations: [] });
            } else if (u.pathname === '/api/procurement/suppliers') {
              await respondJson(requestId, [{ id: 1, supplier_code: 'SUP-001', supplier_name: 'Apex Med', contact_person: 'Ali', phone: '03001234567', balance: 1000, is_active: 1 }]);
            } else if (u.pathname === '/api/procurement/orders') {
              await respondJson(requestId, [{ id: 1, po_number: 'PO-001', order_date: '2026-12-01', supplier_name: 'Apex Med', items: [], grand_total: 1000, status: 'draft' }]);
            } else if (u.pathname === '/api/procurement/suppliers/payments') {
              await respondJson(requestId, [{ id: 1, payment_number: 'SP-001', supplier_name: 'Apex Med', payment_method: 'bank_transfer', reference_number: 'IBFT-1', amount: 500, status: 'posted' }]);
            } else if (u.pathname === '/api/procurement/stores') {
              await respondJson(requestId, [{ id: 1, item_code: 'STR-001', item_name: 'Surgical Gloves', category: 'Consumables', current_qty: 40, unit: 'Box' }]);
            } else if (u.pathname === '/api/operations/rooms') {
              await respondJson(requestId, [{ id: 1, room_number: '101', room_name: 'General Ward', department: 'IPD', floor: '1st', room_type: 'general', charge_per_day: 2000, capacity: 2, available_beds: 1, is_active: 1 }]);
            } else if (u.pathname === '/api/operations/beds') {
              await respondJson(requestId, [{ id: 1, room_id: 1, bed_number: 'B-01', bed_type: 'standard', daily_charge: 500, status: 'available', is_active: 1 }]);
            } else if (u.pathname === '/api/operations/theaters') {
              await respondJson(requestId, [{ id: 1, theater_code: 'OT-01', theater_name: 'Surgical Suite 1', department: 'Surgery', floor: '2nd', total_bookings: 1, is_active: 1 }]);
            } else if (u.pathname === '/api/operations/theaters/bookings') {
              await respondJson(requestId, [{ id: 1, booking_number: 'OTB-01', theater_name: 'Surgical Suite 1', theater_code: 'OT-01', patient_name: 'Ali Raza', mrn: 'MRN-1', procedure_name: 'Appendectomy', surgeon_name: 'Dr. Tariq', scheduled_start: '2026-12-02T10:00:00Z', scheduled_end: '2026-12-02T11:30:00Z', status: 'scheduled' }]);
            } else if (u.pathname === '/api/operations/services') {
              await respondJson(requestId, [{ id: 1, service_code: 'SRV-01', service_name: 'Dressing', department: 'OPD', charge: 300, is_active: 1 }]);
            } else if (u.pathname === '/api/administration/departments') {
              await respondJson(requestId, [{ id: 1, code: 'CARD', name: 'Cardiology', description: 'Heart Care', staff_count: 2, status: 'active' }]);
            } else if (u.pathname === '/api/administration/designations') {
              await respondJson(requestId, [{ id: 1, name: 'Consultant', department_name: 'Cardiology', description: 'Senior MD', staff_count: 2, status: 'active' }]);
            } else if (u.pathname === '/api/administration/branches') {
              await respondJson(requestId, [{ id: 1, code: 'MAIN', name: 'Main Wing', address: 'Lahore', phone: '042111222', staff_count: 5, status: 'active' }]);
            } else {
              await respondJson(requestId, []);
            }
          } catch {}
        } else {
          send('Fetch.continueRequest', { requestId }).catch(() => {});
        }
      }
    });

    await new Promise((r) => ws.on('open', r));
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Fetch.enable', { patterns: [{ urlPattern: `${baseUrl}/api/*`, requestStage: 'Request' }] });
    await send('Network.setCookie', {
      name: 'dispensary_session',
      value: superToken,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
    });
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    const evalJs = async (expression) => {
      const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return res?.result?.value;
    };

    const waitForHeading = async (expectedSubstring, expectedBodySubstring = null, timeoutMs = 8000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const state = await evalJs(`(() => ({
          url: window.location.pathname + window.location.search,
          h1: document.querySelector('h1')?.innerText || '',
          bodyText: document.body?.innerText || ''
        }))()`);
        if (state && state.h1.includes(expectedSubstring) && (!expectedBodySubstring || state.bodyText.includes(expectedBodySubstring))) {
          return state;
        }
        await delay(150);
      }
      const cur = await evalJs(`({ url: window.location.pathname + window.location.search, h1: document.querySelector('h1')?.innerText || '' })`);
      throw new Error(`Timed out waiting for heading containing "${expectedSubstring}". Current: ${JSON.stringify(cur)}`);
    };

    // TEST A: Open /pharmacy -> Medicine Catalog
    await send('Page.navigate', { url: `${baseUrl}/pharmacy` });
    const stateA = await waitForHeading('Pharmacy — Medicine Catalog', 'Augmentin');
    record('Test A: /pharmacy loads Medicine Catalog view', stateA.h1.includes('Medicine Catalog') && stateA.bodyText.includes('Augmentin'), stateA.url);

    // TEST B: Click Sidebar "Stock Batches" link -> Stock Batches interface
    await evalJs(`document.querySelector('aside a[href="/pharmacy?tab=batches"]').click()`);
    const stateB = await waitForHeading('Pharmacy — Stock Batches (FEFO)', 'B-FEFO-1');
    const subBActive = await evalJs(`document.querySelector('aside a[href="/pharmacy?tab=batches"]').className.includes('text-[#087F8C]')`);
    record(
      'Test B: Clicking Sidebar Stock Batches updates URL & renders Stock Batches table',
      stateB.url === '/pharmacy?tab=batches' && stateB.bodyText.includes('B-FEFO-1') && !stateB.bodyText.includes('Item Code & Brand') && subBActive,
      `${stateB.url} | activeLink=${subBActive}`
    );

    // TEST C: Click Sidebar "Dispense Counter" link -> Dispense Counter interface
    await evalJs(`document.querySelector('aside a[href="/pharmacy?tab=dispense"]').click()`);
    const stateC = await waitForHeading('Pharmacy — Dispense Counter (POS)', 'Recent Dispense Ledger');
    const subCActive = await evalJs(`document.querySelector('aside a[href="/pharmacy?tab=dispense"]').className.includes('text-[#087F8C]')`);
    record(
      'Test C: Clicking Sidebar Dispense Counter updates URL & renders Dispense POS + Ledger',
      stateC.url === '/pharmacy?tab=dispense' && stateC.bodyText.includes('Counter Medicine Dispensing') && stateC.bodyText.includes('Recent Dispense Ledger') && subCActive,
      `${stateC.url} | activeLink=${subCActive}`
    );

    // TEST D & E: Direct URL & Refresh on Dispense Counter and Stock Batches
    await send('Page.navigate', { url: `${baseUrl}/pharmacy?tab=batches` });
    await waitForHeading('Pharmacy — Stock Batches (FEFO)', 'B-FEFO-1');
    await send('Page.reload', {});
    const stateEReload = await waitForHeading('Pharmacy — Stock Batches (FEFO)', 'B-FEFO-1');
    record('Test D/E: Direct URL & Browser Refresh preserves Stock Batches', stateEReload.url === '/pharmacy?tab=batches' && stateEReload.h1.includes('Stock Batches'));

    // TEST F: Back and Forward history sync
    await evalJs(`document.querySelector('aside a[href="/pharmacy?tab=dispense"]').click()`);
    await waitForHeading('Pharmacy — Dispense Counter (POS)', 'Recent Dispense Ledger');
    await evalJs(`window.history.back()`);
    const stateBack = await waitForHeading('Pharmacy — Stock Batches (FEFO)', 'B-FEFO-1');
    await evalJs(`window.history.forward()`);
    const stateFwd = await waitForHeading('Pharmacy — Dispense Counter (POS)', 'Recent Dispense Ledger');
    record(
      'Test F: Browser Back & Forward synchronize Pharmacy tabs & URL',
      stateBack.url === '/pharmacy?tab=batches' && stateFwd.url === '/pharmacy?tab=dispense',
      `back=${stateBack.url}, forward=${stateFwd.url}`
    );

    // TEST G: Invalid ?tab= parameter falls back safely
    await send('Page.navigate', { url: `${baseUrl}/pharmacy?tab=invalid_nonexistent` });
    const stateG = await waitForHeading('Pharmacy — Medicine Catalog', 'Augmentin');
    record('Test G: Invalid ?tab= falls back cleanly to Medicine Catalog', stateG.h1.includes('Medicine Catalog'));

    // TEST I-1: Data fetching checks
    record(
      'Test I: Subsections call their respective APIs (/api/pharmacy, /batches, /dispense)',
      apiFetches.some((u) => u.startsWith('/api/pharmacy?')) && apiFetches.includes('/api/pharmacy/batches') && apiFetches.some((u) => u.startsWith('/api/pharmacy/dispense'))
    );

    // Billing Tab Isolation test
    await send('Page.navigate', { url: `${baseUrl}/billing?tab=advances` });
    await delay(1000);
    const billingText = await evalJs(`document.body.innerText`);
    record(
      'Global Tabs: /billing?tab=advances renders Advances without showing Invoices table',
      billingText.includes('Patient Advances') && !billingText.includes('Invoice #'),
      'Invoices table cleanly hidden on Advances tab'
    );

    // Global Search Query Sync on /patients?search=Ali
    await send('Page.navigate', { url: `${baseUrl}/patients?search=Ali` });
    await delay(1000);
    const patientSearchVal = await evalJs(`document.querySelector('main input[placeholder*="Search"]')?.value || ''`);
    record('Global Search: /patients?search=Ali populates search input', patientSearchVal === 'Ali', `input="${patientSearchVal}"`);

    // Newly Completed Module UI Actions Checks
    await send('Page.navigate', { url: `${baseUrl}/laboratory` });
    await delay(900);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Test Catalogue'))?.click()`);
    await delay(400);
    const labUi = await evalJs(`({
      hasNewOrder: document.body.innerText.includes('New Lab Order'),
      hasCatalogTest: document.body.innerText.includes('Complete Blood Count'),
      hasToggleBtn: !!document.querySelector('button[title="Deactivate Test"]')
    })`);
    record('Laboratory UI: New Lab Order, Catalog formatting (formatPKR) & Activate/Deactivate controls render', !!(labUi.hasNewOrder && labUi.hasCatalogTest && labUi.hasToggleBtn), JSON.stringify(labUi));

    await send('Page.navigate', { url: `${baseUrl}/hr` });
    await delay(900);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Leave Requests'))?.click()`);
    await delay(400);
    const hrUi = await evalJs(`({
      hasLeaveTab: document.body.innerText.includes('Sara Khan'),
      hasApprove: Array.from(document.querySelectorAll('button')).some(b => b.innerText.trim() === 'Approve'),
      hasReject: Array.from(document.querySelectorAll('button')).some(b => b.innerText.trim() === 'Reject')
    })`);
    record('HR UI: Leave Requests & Approvals tab renders pending leave with Approve/Reject actions', !!(hrUi.hasLeaveTab && hrUi.hasApprove && hrUi.hasReject), JSON.stringify(hrUi));

    await send('Page.navigate', { url: `${baseUrl}/finance` });
    await delay(900);
    const finCoa = await evalJs(`({
      hasEdit: !!document.querySelector('button[title="Edit Ledger Account"]'),
      hasToggle: !!document.querySelector('button[title="Deactivate Account"]')
    })`);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Reconciliation'))?.click()`);
    await delay(400);
    const finRec = await evalJs(`Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Approve N/A'))`);
    record('Finance UI: COA Edit/Deactivate & Reconciliation Approve N/A controls render', !!(finCoa.hasEdit && finCoa.hasToggle && finRec), JSON.stringify({ ...finCoa, finRec }));

    await send('Page.navigate', { url: `${baseUrl}/procurement` });
    const waitForText = async (txt, timeoutMs = 8000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        if (await evalJs(`document.body.innerText.includes(${JSON.stringify(txt)})`)) return true;
        await delay(150);
      }
      return false;
    };
    const gotPo = await waitForText('PO-001', 4000);
    const procPo = await evalJs(`Array.from(document.querySelectorAll('button')).some(b => b.innerText.trim() === 'Approve')`);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Suppliers Master'))?.click()`);
    const gotSup = await waitForText('SUP-001');
    const procSup = await evalJs(`!!document.querySelector('button[title="Edit Supplier"]') && !!document.querySelector('button[title="Deactivate Supplier"]')`);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Consumables & Store Items'))?.click()`);
    const gotStr = await waitForText('STR-001');
    const procStore = await evalJs(`document.body.innerText.includes('New Store Item')`);
    record('Procurement UI: PO Approve, Supplier Edit/Deactivate & New Store Item render', !!(gotPo && procPo && gotSup && procSup && gotStr && procStore), JSON.stringify({ gotPo, procPo, gotSup, procSup, gotStr, procStore }));

    await send('Page.navigate', { url: `${baseUrl}/operations` });
    await delay(900);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Rooms & Beds'))?.click()`);
    await delay(300);
    const opsRooms = await evalJs(`!!document.querySelector('button[title="Edit Room"]') && document.body.innerText.includes('B-01')`);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Operation Theaters'))?.click()`);
    await delay(300);
    const opsOt = await evalJs(`document.body.innerText.includes('OT-01') && Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Start'))`);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Services Catalogue'))?.click()`);
    await delay(300);
    const opsSrv = await evalJs(`!!document.querySelector('button[title="Edit Service"]')`);
    record('Operations UI: Rooms/Beds Edit, OT Suites/Start Booking & Services Edit render', !!(opsRooms && opsOt && opsSrv), JSON.stringify({ opsRooms, opsOt, opsSrv }));

    await send('Page.navigate', { url: `${baseUrl}/administration` });
    await delay(900);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Departments'))?.click()`);
    await delay(300);
    const admDept = await evalJs(`!!document.querySelector('button[title="Edit Department"]')`);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Branches'))?.click()`);
    await delay(300);
    const admBranch = await evalJs(`!!document.querySelector('button[title="Edit Branch"]')`);
    record('Administration UI: Departments & Branches Edit/Status actions render', !!(admDept && admBranch), JSON.stringify({ admDept, admBranch }));

    // Empty-DB Prerequisite & Friendly Error Guard Checks in Browser
    await send('Page.navigate', { url: `${baseUrl}/appointments` });
    await waitForText('Book Appointment', 8000);
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Book Appointment'))?.click()`);
    await delay(400);
    const apptEmptyUi = await evalJs(`(() => {
      const txt = document.body.innerText || '';
      const submitBtn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Confirm Booking'));
      return {
        hasPatMsg: txt.includes('No patients available. Please register a patient first.'),
        hasDocMsg: txt.includes('No doctors available. Please register a doctor first.'),
        noRawJson: !txt.includes('expected number, received NaN') && !txt.includes('"path":'),
        submitDisabled: !!submitBtn?.disabled,
      };
    })()`);
    record(
      'Empty-DB Prerequisites: Appointments modal displays clear patient/doctor guidance and disables submit',
      !!(apptEmptyUi?.hasPatMsg && apptEmptyUi?.hasDocMsg && apptEmptyUi?.noRawJson && apptEmptyUi?.submitDisabled),
      JSON.stringify(apptEmptyUi)
    );

    await send('Page.navigate', { url: `${baseUrl}/pharmacy?tab=dispense` });
    await delay(900);
    const pharmDispEmpty = await evalJs(`(() => {
      const txt = document.body.innerText || '';
      return {
        hasPatMsg: txt.includes('No patients available. Please register a patient first.'),
        noRawJson: !txt.includes('expected number, received NaN'),
      };
    })()`);
    record(
      'Empty-DB Prerequisites: Pharmacy Dispense displays clear missing-patient alert',
      !!(pharmDispEmpty?.hasPatMsg && pharmDispEmpty?.noRawJson),
      JSON.stringify(pharmDispEmpty)
    );

    // TEST J: Responsive viewports (all 10 widths across Pharmacy subsections)
    const viewports = [1920, 1536, 1440, 1366, 1280, 1024, 768, 430, 390, 375];
    let overflowFailures = [];
    for (const width of viewports) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height: width < 768 ? 812 : 900,
        deviceScaleFactor: 1,
        mobile: width < 768,
      });
      for (const pathCheck of ['/pharmacy', '/pharmacy?tab=batches', '/pharmacy?tab=dispense']) {
        await send('Page.navigate', { url: `${baseUrl}${pathCheck}` });
        await delay(500);
        const dims = await evalJs(`({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })`);
        if (dims && dims.sw > dims.iw + 1) {
          overflowFailures.push(`${pathCheck}@${width}px (scrollWidth=${dims.sw} > innerWidth=${dims.iw})`);
        }
      }
    }
    record(
      'Test J: Zero page-level horizontal overflow across all 10 viewports (1920..375px)',
      overflowFailures.length === 0,
      overflowFailures.length ? overflowFailures.join('; ') : '30 viewport/route checks clean'
    );

    // Authentication Entry Logo Sizing Verification (clear session cookie so /login or /setup renders cleanly)
    await send('Network.clearBrowserCookies');
    const entryRoute = isUninitialized ? '/setup' : '/login';
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${baseUrl}${entryRoute}` });
    await delay(1000);
    const entryLogoStats = await evalJs(`(() => {
      const img = document.querySelector('img[src*="logo.png"], img[alt*="DMS"]');
      const rect = img ? img.getBoundingClientRect() : null;
      return {
        path: window.location.pathname,
        found: !!img,
        naturalWidth: img?.naturalWidth || 0,
        naturalHeight: img?.naturalHeight || 0,
        renderedWidth: rect ? Math.round(rect.width) : 0,
        renderedHeight: rect ? Math.round(rect.height) : 0,
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
      };
    })()`);
    const minExpectedHeight = isUninitialized ? 54 : 72;
    record(
      `Logo Sizing & Aspect Ratio (${entryRoute}): Logo loads crisply with increased size and zero overflow`,
      !!(entryLogoStats?.found && entryLogoStats.naturalWidth > 0 && entryLogoStats.renderedHeight >= minExpectedHeight && entryLogoStats.sw <= entryLogoStats.iw + 1),
      JSON.stringify(entryLogoStats)
    );

    const consoleErrors = consoleLogs.filter((l) => l.startsWith('error:'));
    record('Runtime JS Safety: Zero uncaught page exceptions or console errors during browser session', runtimeErrors.length === 0 && consoleErrors.length === 0, [...runtimeErrors, ...consoleErrors].join('; '));

    const passed = results.filter((r) => r.pass).length;
    const failed = results.filter((r) => !r.pass).length;
    console.log('================================================================');
    console.log(`TOTAL BROWSER & NAVIGATION TESTS: ${results.length} | PASSED: ${passed} | FAILED: ${failed}`);
    console.log('================================================================');
    return failed > 0 ? 1 : 0;
  } finally {
    try { if (ws) ws.close(); } catch {}
    try { if (chrome) chrome.kill(); } catch {}
    try { if (nextServer && nextServer.pid) nextServer.kill('SIGKILL'); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main()
  .then((code) => process.exit(code || 0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

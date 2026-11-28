/**
 * Headless Chrome CDP verification for the remaining individual dropdown controls
 * across /administration, /assets, /billing, /hr, /laboratory, and /operations.
 * Runs exclusively against an isolated ephemeral DB + Next.js server.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const {
  createIsolatedEnv,
  fingerprint,
  diffFingerprints,
  httpReq,
} = require('./isolated_test_env');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9335;

async function launchChrome(port) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-chrome-drop12-'));
  const proc = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        targets = await res.json();
        if (targets && targets.length > 0 && targets[0].webSocketDebuggerUrl) break;
      }
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  if (!targets || !targets[0]?.webSocketDebuggerUrl) {
    proc.kill('SIGKILL');
    throw new Error('Failed to launch Chrome CDP');
  }

  const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });

  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');

  const evalJs = async (expression) => {
    const res = await cdp('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  };

  const navigate = async (url) => {
    await cdp('Page.navigate', { url });
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 200));
      const ready = await evalJs('document.readyState');
      if (ready === 'complete') break;
    }
    await new Promise(r => setTimeout(r, 800));
  };

  return {
    cdp,
    evalJs,
    navigate,
    close: () => {
      try { ws.close(); } catch {}
      try { proc.kill('SIGKILL'); } catch {}
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    },
  };
}

async function waitForText(chrome, text, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await chrome.evalJs(`document.body && (document.body.innerText || '').includes(${JSON.stringify(text)})`);
    if (found) return true;
    await waitMs(300);
  }
  return false;
}

async function clickByText(chrome, text, exact = false) {
  await waitForText(chrome, text, 8000);
  return chrome.evalJs(`(() => {
    const want = ${JSON.stringify(text)};
    const exact = ${exact ? 'true' : 'false'};
    const els = Array.from(document.querySelectorAll('button, a, [role="tab"]'));
    const match = els.find(el => {
      const t = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      const visible = el.offsetParent !== null || el.getBoundingClientRect().width > 0;
      if (!visible) return false;
      return exact ? t === want : t.includes(want);
    });
    if (!match) return { clicked: false };
    match.scrollIntoView({ block: 'center' });
    match.click();
    return { clicked: true, text: (match.innerText || '').trim() };
  })()`);
}

async function clickSelector(chrome, selector, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await chrome.evalJs(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (found) break;
    await waitMs(300);
  }
  return chrome.evalJs(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return { clicked: false };
    el.scrollIntoView({ block: 'center' });
    el.click();
    return { clicked: true };
  })()`);
}

async function waitMs(ms = 500) {
  return new Promise(r => setTimeout(r, ms));
}

async function inspectAndExerciseDropdowns(chrome, scopeSelector = 'body') {
  // Finds all SearchableSelect buttons and native <select> elements inside scopeSelector (or modal)
  return chrome.evalJs(`(async () => {
    const root = document.querySelector(${JSON.stringify(scopeSelector)}) || document.body;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const report = { searchable: [], native: [] };

    // 1. SearchableSelect components: button[role="combobox"], button[aria-haspopup="listbox"]
    const ssBtns = Array.from(root.querySelectorAll('button[role="combobox"], button[aria-haspopup="listbox"]'))
      .filter(b => b.getBoundingClientRect().width > 0 && b.getBoundingClientRect().height > 0);

    for (let i = 0; i < ssBtns.length; i++) {
      const btn = ssBtns[i];
      const beforeText = (btn.innerText || '').replace(/\\s+/g, ' ').trim();
      const labelEl = btn.closest('div')?.parentElement?.querySelector('label');
      const label = labelEl ? labelEl.innerText.replace(/\\s+/g, ' ').trim() : ('searchable-' + i);
      btn.scrollIntoView({ block: 'center' });
      btn.click();
      await sleep(150);
      const listbox = document.querySelector('[role="listbox"]');
      const searchInput = listbox ? listbox.querySelector('input[type="text"], input:not([type])') : null;
      const opts = listbox ? Array.from(listbox.querySelectorAll('[role="option"], button, li')).filter(o => o.getBoundingClientRect().height > 0) : [];
      let selectedText = null;
      let searchTested = false;
      if (searchInput) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(searchInput, 'a');
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(100);
        setter.call(searchInput, '');
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(100);
        searchTested = true;
      }
      if (opts.length > 0) {
        const pick = opts.find(o => !(o.innerText || '').toLowerCase().includes('no ') && !(o.innerText || '').toLowerCase().includes('select ')) || opts[0];
        selectedText = (pick.innerText || '').replace(/\\s+/g, ' ').trim();
        pick.click();
        await sleep(120);
      } else {
        // close dropdown
        btn.click();
        await sleep(100);
      }
      const afterText = (btn.innerText || '').replace(/\\s+/g, ' ').trim();
      const cs = window.getComputedStyle(btn);
      report.searchable.push({
        index: i,
        label,
        beforeText,
        afterText,
        optionCount: opts.length,
        opened: !!listbox,
        searchTested,
        selectedText,
        transitionDuration: cs.transitionDuration,
        animationName: cs.animationName,
      });
    }

    // 2. Native <select> elements
    const selects = Array.from(root.querySelectorAll('select'))
      .filter(s => s.getBoundingClientRect().width > 0 && s.getBoundingClientRect().height > 0);
    for (let i = 0; i < selects.length; i++) {
      const sel = selects[i];
      const labelEl = sel.closest('div')?.querySelector('label') || sel.parentElement?.querySelector('label');
      const label = labelEl ? labelEl.innerText.replace(/\\s+/g, ' ').trim() : (sel.name || ('native-' + i));
      const opts = Array.from(sel.options).map(o => ({ value: o.value, text: o.text.trim() }));
      const origVal = sel.value;
      const targetOpt = opts.find(o => o.value && o.value !== origVal) || opts[0];
      if (targetOpt) {
        sel.value = targetOpt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(80);
      }
      report.native.push({
        index: i,
        label,
        origVal,
        newVal: sel.value,
        optionCount: opts.length,
        options: opts.map(o => o.text),
      });
    }

    return report;
  })()`);
}

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  const iso = await createIsolatedEnv({ name: 'drop12', port: 3199, useRc8Artifact: true });
  const results = [];
  const rec = (id, page, control, kind, pass, detail) => {
    results.push({ id, page, control, kind, pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${page} :: ${control} (${kind}) — ${detail}`);
  };

  let chrome = null;
  try {
    const baseUrl = `http://localhost:${iso.port}`;

    // 1. Setup SuperAdmin & Login
    const setupRes = await httpReq(iso.port, 'POST', '/api/setup', {
      headers: { 'x-setup-token': iso.setupSecret },
      body: {
        full_name: 'Drop12 SuperAdmin',
        username: 'drop12admin',
        email: 'drop12@dms.local',
        password: 'Drop12Password!99',
        confirm_password: 'Drop12Password!99',
        clinic_name: 'DMS Drop12 Clinic',
      },
    });
    if (setupRes.status !== 201 && setupRes.status !== 200) {
      throw new Error(`Setup failed: ${setupRes.status} ${JSON.stringify(setupRes.json)}`);
    }

    const loginRes = await httpReq(iso.port, 'POST', '/api/auth/login', {
      body: { username: 'drop12admin', password: 'Drop12Password!99' },
    });
    if (loginRes.status !== 200) throw new Error(`Login failed: ${loginRes.status}`);
    const cookie = (loginRes.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ');

    // 2. Seed minimal data via API / isolated DB so all modals have rows to open
    await httpReq(iso.port, 'POST', '/api/assets', {
      cookie,
      body: {
        asset_name: 'Ultrasound Scanner X1',
        category: 'medical_equipment',
        location: 'Radiology',
        purchase_date: '2026-01-15',
        purchase_cost: 500000,
        useful_life_years: 5,
        salvage_value: 50000,
      },
    });

    const patRes = await httpReq(iso.port, 'POST', '/api/patients', {
      cookie,
      body: {
        first_name: 'Test',
        last_name: 'PatientDrop',
        gender: 'Male',
        dob: '1990-05-10',
        phone: '03001234567',
      },
    });
    const patientId = patRes.json?.data?.id || patRes.json?.id || 1;

    const catRes = await httpReq(iso.port, 'POST', '/api/laboratory/catalog', {
      cookie,
      body: {
        test_name: 'Complete Blood Count',
        test_code: 'CBC-12',
        category: 'Hematology',
        sample_type: 'Blood',
        normal_range: '4.5-11.0',
        units: '10^9/L',
        price: 1200,
      },
    });
    const testId = catRes.json?.data?.id || catRes.json?.id || 1;

    // Order 1 (will be paid so Refund button appears) & Order 2 (stays unpaid so Pay button appears)
    const ord1 = await httpReq(iso.port, 'POST', '/api/laboratory/orders', {
      cookie,
      body: { patient_id: patientId, priority: 'routine', test_ids: [testId] },
    });
    await httpReq(iso.port, 'POST', '/api/laboratory/orders', {
      cookie,
      body: { patient_id: patientId, priority: 'routine', test_ids: [testId] },
    });

    const ordList = await httpReq(iso.port, 'GET', '/api/laboratory/orders', { cookie });
    const order1Id = ordList.json?.data?.[0]?.id || ord1.json?.data?.orderId || ord1.json?.data?.id;
    if (order1Id) {
      await httpReq(iso.port, 'PATCH', `/api/laboratory/orders/${order1Id}`, {
        cookie,
        body: { action: 'collect_sample' },
      });
    }

    // Open shift and pay invoice 1 so both Pay (invoice 2) and Refund (invoice 1) exist
    await httpReq(iso.port, 'POST', '/api/billing/shifts', {
      cookie,
      body: { action: 'open', opening_cash: 1000 },
    });
    const invList = await httpReq(iso.port, 'GET', '/api/billing/invoices', { cookie });
    const invoices = invList.json?.data || [];
    if (invoices.length > 0) {
      const invToPay = invoices[invoices.length - 1];
      await httpReq(iso.port, 'POST', '/api/billing/payments', {
        cookie,
        body: {
          invoice_id: invToPay.id,
          amount: parseFloat(invToPay.grand_total),
          payment_method: 'cash',
        },
      });
    }

    // Seed a department directly in isolated DB if none exists so Designation/User dropdowns have options
    const [deptCnt] = await iso.db.query('SELECT COUNT(*) AS c FROM departments');
    if (deptCnt[0].c === 0) {
      await iso.db.query("INSERT INTO departments (name, code) VALUES ('General Medicine', 'GM')");
    }

    // Pre-warm /api/auth/me only
    await httpReq(iso.port, 'GET', '/api/auth/me', { cookie, timeout: 60000 });

    // 3. Launch Chrome & sign in via in-browser fetch on /login so Chrome stores exact cookies
    chrome = await launchChrome(CDP_PORT);
    await chrome.navigate(`${baseUrl}/login`);
    const browserLoginStatus = await chrome.evalJs(`fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username: 'drop12admin', password: 'Drop12Password!99' })
    }).then(r => r.status)`);
    console.log('BROWSER_LOGIN_STATUS:', browserLoginStatus);
    if (browserLoginStatus !== 200) throw new Error('Browser fetch login failed: ' + browserLoginStatus);

    // --- TEST A: /administration ---
    await chrome.navigate(`${baseUrl}/administration`);
    const pnuReady = await waitForText(chrome, 'Provision New User', 45000);
    const adminDiag = await chrome.evalJs(`(async () => {
      const me = await fetch('/api/auth/me', { credentials: 'include' }).then(async r => ({ s: r.status, b: (await r.text()).slice(0, 120) })).catch(e => ({ err: e.message }));
      return JSON.stringify({ href: window.location.href, scripts: document.scripts.length, me, head: (document.body.innerText || '').slice(0, 140) });
    })()`);
    console.log('ADMIN_DIAG:', pnuReady, adminDiag);

    // A1: Role Permissions tab -> SS-2
    await clickByText(chrome, 'Role Permissions');
    await waitMs(500);
    const rpReport = await inspectAndExerciseDropdowns(chrome, 'main');
    const ss2 = rpReport.searchable[0];
    rec('SS-2', '/administration', 'Role Permissions -> Select Role', 'SearchableSelect',
      Boolean(ss2 && ss2.opened && ss2.optionCount > 0 && ss2.afterText !== ''),
      ss2 ? `opts=${ss2.optionCount}, selected=${ss2.afterText}, anim=${ss2.transitionDuration}` : `not found (searchable=${rpReport.searchable.length})`);

    // Back to Staff tab for Provision New User & Edit Staff Account & Add Designation
    await clickByText(chrome, 'Staff Accounts');
    await waitMs(400);

    // A2: Provision New User -> SS-3..6
    const pnuClick = await clickByText(chrome, 'Provision New User');
    await waitMs(400);
    const pnuRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const pnuIds = ['SS-3 (Role)', 'SS-4 (Designation)', 'SS-5 (Department)', 'SS-6 (Branch)'];
    for (let i = 0; i < 4; i++) {
      const item = pnuRep.searchable[i];
      rec(pnuIds[i], '/administration', `Provision New User :: ${item?.label || i}`, 'SearchableSelect',
        Boolean(pnuClick.clicked && item && item.opened),
        item ? `opts=${item.optionCount}, after=${item.afterText}, anim=${item.transitionDuration}` : 'missing');
    }
    await clickByText(chrome, 'Cancel', true);
    await waitMs(300);

    // A3: Edit Staff Account -> SS-7..10 + NAT-2
    const editClick = await clickSelector(chrome, 'button[title="Edit staff details"]');
    await waitMs(400);
    const editRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const editIds = ['SS-7 (Edit Role)', 'SS-8 (Edit Designation)', 'SS-9 (Edit Department)', 'SS-10 (Edit Branch)'];
    for (let i = 0; i < 4; i++) {
      const item = editRep.searchable[i];
      rec(editIds[i], '/administration', `Edit Staff Account :: ${item?.label || i}`, 'SearchableSelect',
        Boolean(editClick.clicked && item && item.opened),
        item ? `opts=${item.optionCount}, after=${item.afterText}` : 'missing');
    }
    const nat2 = editRep.native[0];
    rec('NAT-2', '/administration', `Edit Staff Account :: ${nat2?.label || 'status'}`, 'native select',
      Boolean(editClick.clicked && nat2 && nat2.optionCount >= 2 && nat2.newVal !== nat2.origVal),
      nat2 ? `opts=${nat2.optionCount}, ${nat2.origVal}->${nat2.newVal}` : 'missing');
    await clickByText(chrome, 'Cancel', true);
    await waitMs(300);

    // A4: Add Designation -> SS-11
    const desigClick = await clickByText(chrome, 'Add Designation');
    await waitMs(400);
    const desigRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const ss11 = desigRep.searchable[0];
    rec('SS-11', '/administration', `Add Designation :: ${ss11?.label || 'department_id'}`, 'SearchableSelect',
      Boolean(desigClick.clicked && ss11 && ss11.opened && ss11.optionCount > 0),
      ss11 ? `opts=${ss11.optionCount}, after=${ss11.afterText}` : 'missing');
    await clickByText(chrome, 'Cancel', true);

    // --- TEST B: /assets -> Log Service (NAT-7) ---
    await chrome.navigate(`${baseUrl}/assets`);
    const logSvcClick = await clickByText(chrome, 'Log Service');
    await waitMs(500);
    const assetRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const nat7 = assetRep.native[0];
    rec('NAT-7', '/assets', `Log Service :: ${nat7?.label || 'maintenance_type'}`, 'native select',
      Boolean(logSvcClick.clicked && nat7 && nat7.optionCount >= 2 && nat7.newVal !== nat7.origVal),
      nat7 ? `opts=${nat7.optionCount}, ${nat7.origVal}->${nat7.newVal}` : 'missing');

    // --- TEST C: /billing -> Pay (NAT-9) & Refund (NAT-10) ---
    await chrome.navigate(`${baseUrl}/billing`);
    const payClick = await clickByText(chrome, 'Pay');
    await waitMs(500);
    const payRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const nat9 = payRep.native[0];
    rec('NAT-9', '/billing', `Post Payment :: ${nat9?.label || 'payMethod'}`, 'native select',
      Boolean(payClick.clicked && nat9 && nat9.optionCount >= 2 && nat9.newVal !== nat9.origVal),
      nat9 ? `opts=${nat9.optionCount}, ${nat9.origVal}->${nat9.newVal}` : 'missing');
    await clickByText(chrome, 'Cancel', true);
    await waitMs(300);

    const refClick = await clickByText(chrome, 'Refund');
    await waitMs(400);
    const refRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const nat10 = refRep.native[0];
    rec('NAT-10', '/billing', `Process Refund :: ${nat10?.label || 'refundMethod'}`, 'native select',
      Boolean(refClick.clicked && nat10 && nat10.optionCount >= 2 && nat10.newVal !== nat10.origVal),
      nat10 ? `opts=${nat10.optionCount}, ${nat10.origVal}->${nat10.newVal}` : 'missing');

    // --- TEST D: /hr -> Onboard Employee (SS-21) ---
    await chrome.navigate(`${baseUrl}/hr`);
    const empClick = await clickByText(chrome, 'Onboard Employee');
    await waitMs(500);
    const hrRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const ss21 = hrRep.searchable[0];
    rec('SS-21', '/hr', `Onboard Employee :: ${ss21?.label || 'department'}`, 'SearchableSelect',
      Boolean(empClick.clicked && ss21 && ss21.opened),
      ss21 ? `opts=${ss21.optionCount}, after=${ss21.afterText}` : 'missing');

    // --- TEST E: /laboratory -> Enter Results (NAT-16) ---
    await chrome.navigate(`${baseUrl}/laboratory`);
    const labClick = await clickByText(chrome, 'Enter Results');
    await waitMs(500);
    const labRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const nat16 = labRep.native[0];
    rec('NAT-16', '/laboratory', `Enter Results :: ${nat16?.label || 'flag'}`, 'native select',
      Boolean(labClick.clicked && nat16 && nat16.optionCount >= 2 && nat16.newVal !== nat16.origVal),
      nat16 ? `opts=${nat16.optionCount}, ${nat16.origVal}->${nat16.newVal}` : 'missing');

    // --- TEST F: /operations -> Request Procedure (SS-23..24), Schedule OT (SS-30..32), Discharge (NAT-20 check) ---
    await chrome.navigate(`${baseUrl}/operations`);
    const reqProcClick = await clickByText(chrome, 'Request Procedure');
    await waitMs(500);
    const reqRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const reqIds = ['SS-23 (Request Patient)', 'SS-24 (Request Service)'];
    for (let i = 0; i < 2; i++) {
      const item = reqRep.searchable[i];
      rec(reqIds[i], '/operations', `Request Procedure :: ${item?.label || i}`, 'SearchableSelect',
        Boolean(reqProcClick.clicked && item && item.opened),
        item ? `opts=${item.optionCount}, after=${item.afterText}` : 'missing');
    }
    await clickByText(chrome, 'Cancel', true);
    await waitMs(300);

    const otClick = await clickByText(chrome, 'Schedule OT');
    await waitMs(400);
    const otRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
    const otIds = ['SS-30 (OT Theater)', 'SS-31 (OT Patient)', 'SS-32 (OT Surgeon)'];
    for (let i = 0; i < 3; i++) {
      const item = otRep.searchable[i];
      rec(otIds[i], '/operations', `Schedule OT :: ${item?.label || i}`, 'SearchableSelect',
        Boolean(otClick.clicked && item && item.opened),
        item ? `opts=${item.optionCount}, after=${item.afterText}` : 'missing');
    }
    await clickByText(chrome, 'Cancel', true);
    await waitMs(300);

    // Check NAT-20 (Discharge & Bill) in complete 59-table RC8 schema
    const rmRes = await httpReq(iso.port, 'POST', '/api/operations/rooms', {
      cookie,
      body: { room_number: 'W-DROP12', room_name: 'General Ward A', department: 'General Ward', floor: '1st Floor', room_type: 'general', charge_per_day: 2500, capacity: 2 },
    });
    const roomId = rmRes.json?.data?.id;
    const bedRes = await httpReq(iso.port, 'POST', '/api/operations/beds', {
      cookie,
      body: { room_id: roomId, bed_number: 'B-DROP12-1', bed_type: 'standard', daily_charge: 500 },
    });
    const bedId = bedRes.json?.data?.id;
    await httpReq(iso.port, 'POST', '/api/operations/admissions', {
      cookie,
      body: { patient_id: patientId, room_id: roomId, bed_id: bedId, reason: 'NAT-20 dropdown verification' },
    });
    await chrome.navigate(`${baseUrl}/operations`);
    await waitMs(800);
    await clickByText(chrome, 'Inpatient (IPD)');
    await waitMs(600);
    const [admTableRows] = await iso.db.query("SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'patient_admissions'");
    const hasAdmissionsTable = admTableRows[0].c > 0;
    const dischargeBtn = await clickByText(chrome, 'Discharge');
    if (dischargeBtn.clicked) {
      await waitMs(400);
      const disRep = await inspectAndExerciseDropdowns(chrome, '[role="dialog"], .fixed.inset-0');
      const nat20 = disRep.native[0];
      rec('NAT-20', '/operations', `Discharge :: ${nat20?.label || 'discharge_condition'}`, 'native select',
        Boolean(nat20 && nat20.optionCount >= 2),
        nat20 ? `opts=${nat20.optionCount}` : 'missing');
    } else {
      rec('NAT-20', '/operations', 'Discharge :: discharge_condition', 'native select',
        false,
        `Optional inpatient admissions table present=${hasAdmissionsTable}; Discharge & Bill row button not rendered when no active admissions exist`);
    }
  } finally {
    if (chrome) chrome.close();
    await iso.destroy();
  }

  const after = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };
  const c1 = diffFingerprints(before.clean, after.clean);
  const c2 = diffFingerprints(before.dev, after.dev);
  rec('DB-1', 'DB', 'dispensary_erp_clean_client unchanged', 'integrity', c1.length === 0, JSON.stringify(c1));
  rec('DB-2', 'DB', 'dispensary_erp unchanged', 'integrity', c2.length === 0, JSON.stringify(c2));

  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`\nREMAINING DROPDOWN VERIFICATION: ${passed}/${results.length} passed, ${failed} failed`);
  fs.writeFileSync('scripts/dropdown_remaining_12_results.json', JSON.stringify(results, null, 2));
  process.exit(failed === 0 ? 0 : 1);
})().catch((err) => {
  console.error('FATAL:', err);
  process.exit(2);
});

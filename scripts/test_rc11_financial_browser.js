// Browser-Level Financial UI Verification Suite (RC11)
// Verifies /finance, /procurement, /billing, and /pharmacy interactive financial UIs in headless Chrome CDP.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { createIsolatedEnv, fingerprint, diffFingerprints } = require('./isolated_test_env');

async function launchChrome() {
  const chromePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  const exe = chromePaths.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('Chrome not found');
  const userDataDir = path.join(require('os').tmpdir(), `dms-rc11-chrome-${Date.now()}`);
  const proc = spawn(exe, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9233', `--user-data-dir=${userDataDir}`], { stdio: 'ignore' });
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch('http://127.0.0.1:9233/json/version');
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  const targets = await (await fetch('http://127.0.0.1:9233/json/list')).json();
  const pageTarget = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res) => (ws.onopen = res));
  let idSeq = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };
  const cdp = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = idSeq++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  const evalJs = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };
  return {
    cdp,
    evalJs,
    goto: async (url) => {
      await cdp('Page.navigate', { url });
      await new Promise((r) => setTimeout(r, 1400));
    },
    close: () => {
      try { ws.close(); } catch {}
      try { proc.kill(); } catch {}
    },
  };
}

(async () => {
  const before = {
    dev: await fingerprint('dispensary_erp'),
    clean9: await fingerprint('dispensary_erp_clean_client'),
    clean10: await fingerprint('dispensary_erp_rc10_clean_client'),
    clean12: await fingerprint('dispensary_erp_rc12_clean_client'),
  };
  const iso = await createIsolatedEnv({ port: 3194, label: 'rc11finui' });
  const { adminConn } = require('./isolated_test_env');
  const migConn = await adminConn();
  await migConn.query(`USE \`${iso.dbName}\``);
  for (const mf of ['003_enterprise_financial_architecture.sql', '004_patient_advance_refunds_and_reconciliation.sql']) {
    const migSql = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'migrations', mf), 'utf8');
    for (const stmt of migSql.split(/;\s*\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      await migConn.query(stmt);
    }
  }
  await migConn.end();
  const results = [];
  const rec = (id, pass, detail) => {
    results.push({ id, pass: Boolean(pass), detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${detail}`);
  };
  let chrome = null;
  try {
    const base = `http://localhost:${iso.port}`;
    const setupRes = await fetch(`${base}/api/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'RC11 Browser Admin', username: 'rc11uiadmin', email: 'rc11ui@dms.local', password: 'BrowserPass!2026', confirmPassword: 'BrowserPass!2026', setupToken: iso.setupSecret }),
    });
    rec('UI-SETUP', setupRes.status === 201, `status=${setupRes.status}`);

    chrome = await launchChrome();
    await chrome.cdp('Network.enable');
    const setCookie = setupRes.headers.get('set-cookie') || '';
    const mTok = setCookie.match(/([^=;\s]+)=([^;]+)/);
    if (!mTok) throw new Error('No session cookie from setup: ' + setCookie);
    await chrome.cdp('Network.setCookie', { name: mTok[1], value: mTok[2], url: base, path: '/' });

    // 1. /finance — Periods & Taxes + Create Period via UI + Verify DB Persistence + Reconciliation + Fund Transfer
    await chrome.goto(`${base}/finance`);
    for (let i = 0; i < 25; i++) {
      const ready = await chrome.evalJs(`document.body.innerText.includes('Periods & Taxes')`);
      if (ready) break;
      await new Promise((r) => setTimeout(r, 350));
    }
    const finLoaded = await chrome.evalJs(`document.body.innerText.includes('Fund Transfer') && document.body.innerText.includes('Periods & Taxes')`);
    if (!finLoaded) {
      const diag = await chrome.evalJs(`JSON.stringify({ href: window.location.href, text: document.body.innerText.slice(0, 200) })`);
      throw new Error('Finance page not loaded: ' + diag);
    }
    rec('UI-FIN-LOADED', finLoaded, 'Finance page & RC11 controls rendered');

    await chrome.evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Periods & Taxes')).click()`);
    await new Promise((r) => setTimeout(r, 400));
    await chrome.evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('+ New Period')).click()`);
    await new Promise((r) => setTimeout(r, 300));
    await chrome.evalJs(`(() => {
      const forms = document.querySelectorAll('form');
      const form = forms[forms.length - 1];
      const inputs = form.querySelectorAll('input');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      const setVal = (el, v) => { setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      setVal(inputs[0], 'FY2026-UI');
      setVal(inputs[1], '2026');
      setVal(inputs[2], '2026-01-01');
      setVal(inputs[3], '2026-12-31');
      form.querySelector('button[type="submit"]').click();
    })()`);
    const { adminConn } = require('./isolated_test_env');
    const ac = await adminConn();
    let pRows = [];
    for (let i = 0; i < 12; i++) {
      [pRows] = await ac.query(`SELECT period_name, status FROM \`${iso.dbName}\`.financial_periods WHERE period_name = 'FY2026-UI'`);
      if (pRows.length > 0) break;
      await new Promise((r) => setTimeout(r, 350));
    }
    await ac.end();
    rec('UI-FIN-PERIOD-DB', pRows.length === 1 && pRows[0].status === 'open', `persisted=${JSON.stringify(pRows)}`);

    // Check 11-Area Reconciliation tab & NOT_CONFIGURED / NOT_RECONCILED badges
    await chrome.evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('11-Area Reconciliation')).click()`);
    await new Promise((r) => setTimeout(r, 500));
    const recText = await chrome.evalJs(`document.body.innerText`);
    rec('UI-FIN-RECON', recText.includes('NOT_CONFIGURED') && recText.includes('NOT_RECONCILED') && recText.includes('+ Bank Reconciliation'), 'Reconciliation tab renders NOT_CONFIGURED, NOT_RECONCILED, and Bank Rec button');

    // 2. /procurement — Supplier Payments tab & modal
    await chrome.goto(`${base}/procurement`);
    for (let i = 0; i < 25; i++) { if (await chrome.evalJs(`document.body.innerText.includes('Supplier Payments')`)) break; await new Promise((r) => setTimeout(r, 350)); }
    const procOk = await chrome.evalJs(`document.body.innerText.includes('Supplier Payments') && document.body.innerText.includes('Pay Supplier')`);
    rec('UI-PROC-PAY', procOk, 'Procurement Supplier Payments tab & modal trigger rendered');

    // 3. /billing — Patient Advances & Credit Notes tabs & modals
    await chrome.goto(`${base}/billing`);
    for (let i = 0; i < 25; i++) { if (await chrome.evalJs(`document.body.innerText.includes('Patient Advances')`)) break; await new Promise((r) => setTimeout(r, 350)); }
    const billOk = await chrome.evalJs(`document.body.innerText.includes('Patient Advances') && document.body.innerText.includes('Credit Notes') && document.body.innerText.includes('+ Collect Advance') && document.body.innerText.includes('+ Issue Credit Note')`);
    rec('UI-BILL-ADV-CN', billOk, 'Billing Patient Advances & Credit Notes tabs & modals rendered');

    // 4. /pharmacy — Inventory Adjustments tab & modal
    await chrome.goto(`${base}/pharmacy`);
    for (let i = 0; i < 25; i++) { if (await chrome.evalJs(`document.body.innerText.includes('Inventory Adjustments')`)) break; await new Promise((r) => setTimeout(r, 350)); }
    const pharmOk = await chrome.evalJs(`document.body.innerText.includes('Inventory Adjustments & Write-Offs') && document.body.innerText.includes('Inventory Adjustment')`);
    rec('UI-PHARM-ADJ', pharmOk, 'Pharmacy Inventory Adjustments tab & modal trigger rendered');

    // 5. Responsive check on /finance (mobile 375x667)
    await chrome.cdp('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 1, mobile: true });
    await chrome.goto(`${base}/finance`);
    const noOverflow = await chrome.evalJs(`document.documentElement.scrollWidth <= window.innerWidth + 2`);
    rec('UI-MOBILE-FIT', noOverflow, 'Mobile 375px layout has zero horizontal overflow');
  } finally {
    if (chrome) chrome.close();
    await iso.destroy();
  }

  const after = {
    dev: await fingerprint('dispensary_erp'),
    clean9: await fingerprint('dispensary_erp_clean_client'),
    clean10: await fingerprint('dispensary_erp_rc10_clean_client'),
    clean12: await fingerprint('dispensary_erp_rc12_clean_client'),
  };
  const diffs = {
    dev: diffFingerprints(before.dev, after.dev).length,
    clean9: diffFingerprints(before.clean9, after.clean9).length,
    clean10: diffFingerprints(before.clean10, after.clean10).length,
    clean12: diffFingerprints(before.clean12, after.clean12).length,
  };
  rec('PROTECTED_DB_UNCHANGED', diffs.dev === 0 && diffs.clean9 === 0 && diffs.clean10 === 0 && diffs.clean12 === 0, JSON.stringify(diffs));
  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nRC11_FINANCIAL_BROWSER_SUITE: ${passed}/${results.length} PASSED, ${failed} FAILED`);
  process.exit(failed === 0 ? 0 : 1);
})();

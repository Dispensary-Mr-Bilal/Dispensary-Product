/**
 * Isolated Inpatient (IPD) Lifecycle & NAT-20 Browser Verification
 * Applies src/lib/migrations/001_inpatient_hospital_operations.sql ONLY inside
 * an ephemeral dms_iso_* database, tests full IPD API lifecycle + concurrency + RBAC
 * + headless Chrome NAT-20 discharge_condition verification.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const mysql = require('mysql2/promise');
const {
  createIsolatedEnv,
  adminConn,
  fingerprint,
  diffFingerprints,
  httpReq,
  loadEnvFile,
} = require('./isolated_test_env');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9336;

async function launchChrome(port) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-chrome-ipd-'));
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
    await new Promise(r => setTimeout(r, 600));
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

const waitMs = (ms = 400) => new Promise(r => setTimeout(r, ms));

async function waitForText(chrome, text, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await chrome.evalJs(`document.body && (document.body.innerText || '').includes(${JSON.stringify(text)})`);
    if (ok) return true;
    await waitMs(300);
  }
  return false;
}

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  const iso = await createIsolatedEnv({ name: 'ipd', port: 3196 });
  const results = [];
  const rec = (id, pass, detail) => {
    results.push({ id, pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${detail}`);
  };

  let chrome = null;
  try {
    // 1. Apply 001_inpatient_hospital_operations.sql & 002_inpatient_invoice_type.sql ONLY inside isolated DB
    const env = loadEnvFile();
    const migSql1 = fs.readFileSync('src/lib/migrations/001_inpatient_hospital_operations.sql', 'utf8');
    const migSql2 = fs.readFileSync('src/lib/migrations/002_inpatient_invoice_type.sql', 'utf8');
    const rootMulti = await mysql.createConnection({
      host: env.MYSQL_HOST || '127.0.0.1',
      port: parseInt(env.MYSQL_PORT || '3306', 10),
      user: 'root',
      password: env.MYSQL_PASSWORD || 'zainab@@123@@',
      database: iso.dbName,
      multipleStatements: true,
    });
    await rootMulti.query(migSql1);
    await rootMulti.query(migSql2);
    const [tbls] = await rootMulti.query('SHOW TABLES');
    await rootMulti.end();
    rec('IPD-MIG-1', tbls.length === 59, `Isolated DB tables after migration: ${tbls.length} (expected 59)`);

    // 2. Setup SuperAdmin & Login
    const setupRes = await httpReq(iso.port, 'POST', '/api/setup', {
      headers: { 'x-setup-token': iso.setupSecret },
      body: {
        full_name: 'IPD SuperAdmin',
        username: 'ipdadmin',
        email: 'ipdadmin@dms.local',
        password: 'IpdPassword!99',
        confirm_password: 'IpdPassword!99',
        clinic_name: 'DMS IPD Clinic',
      },
    });
    rec('IPD-SETUP', setupRes.status === 201 || setupRes.status === 200, `status=${setupRes.status}`);

    const loginRes = await httpReq(iso.port, 'POST', '/api/auth/login', {
      body: { username: 'ipdadmin', password: 'IpdPassword!99' },
    });
    const cookie = (loginRes.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ');

    // Also seed an Auditor user to test unauthorized admission/discharge rejection
    const aud = await iso.seedUser('Auditor');
    const audCookie = await iso.cookieFor(aud);

    // Unauthenticated & Auditor rejection
    const unauthAdm = await httpReq(iso.port, 'POST', '/api/operations/admissions', { body: { patient_id: 1 } });
    rec('IPD-RBAC-1', unauthAdm.status === 401, `Unauthenticated admission rejected: status=${unauthAdm.status}`);

    const audAdm = await httpReq(iso.port, 'POST', '/api/operations/admissions', {
      cookie: audCookie,
      body: { patient_id: 1, room_id: 1, bed_id: 1, reason: 'Test' },
    });
    rec('IPD-RBAC-2', audAdm.status === 403, `Auditor admission rejected: status=${audAdm.status}`);

    // 3. Create Room & 3 Beds + 3 Patients + 1 Doctor
    const roomRes = await httpReq(iso.port, 'POST', '/api/operations/rooms', {
      cookie,
      body: { room_number: 'W-101', room_name: 'General Ward A', department: 'General Ward', floor: '1st Floor', room_type: 'general', charge_per_day: 2500, capacity: 4 },
    });
    const roomId = roomRes.json?.data?.id;
    rec('IPD-ROOM', roomRes.status === 201 && Boolean(roomId), `roomId=${roomId}`);

    const bed1Res = await httpReq(iso.port, 'POST', '/api/operations/beds', {
      cookie,
      body: { room_id: roomId, bed_number: 'B-01', bed_type: 'standard', daily_charge: 500 },
    });
    const bed2Res = await httpReq(iso.port, 'POST', '/api/operations/beds', {
      cookie,
      body: { room_id: roomId, bed_number: 'B-02', bed_type: 'standard', daily_charge: 500 },
    });
    const bed3Res = await httpReq(iso.port, 'POST', '/api/operations/beds', {
      cookie,
      body: { room_id: roomId, bed_number: 'B-03', bed_type: 'standard', daily_charge: 500 },
    });
    const bed1Id = bed1Res.json?.data?.id;
    const bed2Id = bed2Res.json?.data?.id;
    const bed3Id = bed3Res.json?.data?.id;
    rec('IPD-BEDS-API', bed1Res.status === 201 && bed2Res.status === 201 && bed3Res.status === 201 && Boolean(bed1Id && bed2Id && bed3Id),
      `beds=${bed1Id},${bed2Id},${bed3Id} statuses=[${bed1Res.status},${bed2Res.status},${bed3Res.status}]`);

    // Concurrent bed creation near room.capacity (room capacity=4, 3 beds exist -> 2 concurrent adds => [201, 400])
    const [concBedA, concBedB] = await Promise.all([
      httpReq(iso.port, 'POST', '/api/operations/beds', {
        cookie,
        body: { room_id: roomId, bed_number: 'B-04', bed_type: 'standard', daily_charge: 500 },
      }),
      httpReq(iso.port, 'POST', '/api/operations/beds', {
        cookie,
        body: { room_id: roomId, bed_number: 'B-05', bed_type: 'standard', daily_charge: 500 },
      }),
    ]);
    const [[capCnt]] = await iso.db.query('SELECT COUNT(*) AS c FROM beds WHERE room_id = ? AND is_active = 1', [roomId]);
    rec('IPD-BED-CONC-CAP', [concBedA.status, concBedB.status].sort().join(',') === '201,400' && capCnt.c === 4,
      `statuses=[${concBedA.status},${concBedB.status}], totalBeds=${capCnt.c}`);

    const docRes = await httpReq(iso.port, 'POST', '/api/doctors', {
      cookie,
      body: { full_name: 'Dr. IPD Specialist', qualification: 'FCPS Medicine', department: 'General Ward', specialty: 'Internal Medicine', consultation_fee: 1500, email: 'dripd@dms.local', phone: '03009998877' },
    });
    const docList = await httpReq(iso.port, 'GET', '/api/doctors', { cookie });
    const doctorId = docRes.json?.data?.id || docRes.json?.data?.doctorId || docList.json?.data?.[0]?.id;
    console.log('DOCTOR_ID:', doctorId, 'docResStatus:', docRes.status);

    const p1Res = await httpReq(iso.port, 'POST', '/api/patients', {
      cookie,
      body: { first_name: 'Ali', last_name: 'Inpatient', gender: 'Male', dob: '1988-03-15', phone: '03001112233' },
    });
    const p2Res = await httpReq(iso.port, 'POST', '/api/patients', {
      cookie,
      body: { first_name: 'Sara', last_name: 'Concurrent', gender: 'Female', dob: '1992-07-20', phone: '03002223344' },
    });
    const p3Res = await httpReq(iso.port, 'POST', '/api/patients', {
      cookie,
      body: { first_name: 'Bilal', last_name: 'Concurrent', gender: 'Male', dob: '1985-11-05', phone: '03003334455' },
    });
    const p1Id = p1Res.json?.data?.id;
    const p2Id = p2Res.json?.data?.id;
    const p3Id = p3Res.json?.data?.id;

    // 4. Admit P1 to Bed 1
    const admRes = await httpReq(iso.port, 'POST', '/api/operations/admissions', {
      cookie,
      body: { patient_id: p1Id, doctor_id: doctorId, department: 'General Ward', room_id: roomId, bed_id: bed1Id, reason: 'High fever observation', diagnosis: 'Enteric fever' },
    });
    const admData = admRes.json?.data;
    rec('IPD-ADMIT', admRes.status === 201 && /^ADM-\d{6}-\d{4}$/.test(admData?.admissionNumber || ''), `adm=${admData?.admissionNumber}, id=${admData?.admissionId}`);

    const [[bed1Row]] = await iso.db.query('SELECT status FROM beds WHERE id = ?', [bed1Id]);
    const [[baRow]] = await iso.db.query('SELECT * FROM bed_assignments WHERE admission_id = ?', [admData.admissionId]);
    rec('IPD-OCCUPY', bed1Row?.status === 'occupied' && Boolean(baRow), `bed1.status=${bed1Row?.status}, bed_assignment=${Boolean(baRow)}`);

    // 5. Duplicate admission protection
    const dupAdm = await httpReq(iso.port, 'POST', '/api/operations/admissions', {
      cookie,
      body: { patient_id: p1Id, doctor_id: doctorId, room_id: roomId, bed_id: bed2Id, reason: 'Duplicate check' },
    });
    rec('IPD-DUP-ADM', dupAdm.status === 400, `Duplicate admission rejected: status=${dupAdm.status}, msg=${dupAdm.json?.message}`);

    // 6. Unauthorized discharge rejection
    const audDis = await httpReq(iso.port, 'PATCH', '/api/operations/admissions', {
      cookie: audCookie,
      body: { id: admData.admissionId, action: 'discharge', discharge_condition: 'Improved' },
    });
    rec('IPD-RBAC-3', audDis.status === 403, `Auditor discharge rejected: status=${audDis.status}`);

    // 7. Concurrent bed allocation test on Bed 3
    const [conc1, conc2] = await Promise.all([
      httpReq(iso.port, 'POST', '/api/operations/admissions', {
        cookie,
        body: { patient_id: p2Id, doctor_id: doctorId, room_id: roomId, bed_id: bed3Id, reason: 'Conc A' },
      }),
      httpReq(iso.port, 'POST', '/api/operations/admissions', {
        cookie,
        body: { patient_id: p3Id, doctor_id: doctorId, room_id: roomId, bed_id: bed3Id, reason: 'Conc B' },
      }),
    ]);
    const [[bed3ConcCnt]] = await iso.db.query("SELECT COUNT(*) AS c FROM patient_admissions WHERE bed_id = ? AND status = 'admitted'", [bed3Id]);
    rec('IPD-CONC-BED', (conc1.status === 201) !== (conc2.status === 201) && bed3ConcCnt.c === 1,
      `statuses=[${conc1.status},${conc2.status}], active_admissions_on_bed3=${bed3ConcCnt.c}`);

    // 7b. Patient Transfer: transfer P1 from Bed 1 -> Bed 2, then verify history & beds
    const sameBedTx = await httpReq(iso.port, 'PATCH', '/api/operations/admissions', {
      cookie,
      body: { id: admData.admissionId, action: 'transfer', destination_bed_id: bed1Id, transfer_reason: 'Same bed test' },
    });
    rec('IPD-TX-SAME-BED', sameBedTx.status === 400, `Same-bed transfer rejected: status=${sameBedTx.status}`);

    const txRes = await httpReq(iso.port, 'PATCH', '/api/operations/admissions', {
      cookie,
      body: { id: admData.admissionId, action: 'transfer', destination_room_id: roomId, destination_bed_id: bed2Id, transfer_reason: 'Isolation move' },
    });
    const [[b1AfterTx]] = await iso.db.query('SELECT status FROM beds WHERE id = ?', [bed1Id]);
    const [[b2AfterTx]] = await iso.db.query('SELECT status FROM beds WHERE id = ?', [bed2Id]);
    const [baTxRows] = await iso.db.query('SELECT bed_id, released_at FROM bed_assignments WHERE admission_id = ? ORDER BY id ASC', [admData.admissionId]);
    rec('IPD-TRANSFER', txRes.status === 200 && b1AfterTx?.status === 'available' && b2AfterTx?.status === 'occupied' && baTxRows.length === 2 && Boolean(baTxRows[0].released_at) && !baTxRows[1].released_at,
      `txStatus=${txRes.status}, b1=${b1AfterTx?.status}, b2=${b2AfterTx?.status}, historyRows=${baTxRows.length}`);

    // 7c. Operation Theater creation, sequential booking, and overlap conflict
    const otRes = await httpReq(iso.port, 'POST', '/api/operations/theaters', {
      cookie,
      body: { theater_code: 'OT-01', theater_name: 'Main Surgical Suite', department: 'Surgery', floor: '2nd Floor' },
    });
    const otId = otRes.json?.data?.id;
    const bk1 = await httpReq(iso.port, 'POST', '/api/operations/theaters/bookings', {
      cookie,
      body: { theater_id: otId, patient_id: p1Id, doctor_id: doctorId, procedure_name: 'Appendectomy', scheduled_start: '2026-12-01T09:00:00', scheduled_end: '2026-12-01T11:00:00' },
    });
    const bkConflict = await httpReq(iso.port, 'POST', '/api/operations/theaters/bookings', {
      cookie,
      body: { theater_id: otId, patient_id: p2Id, doctor_id: doctorId, procedure_name: 'Overlap Check', scheduled_start: '2026-12-01T10:00:00', scheduled_end: '2026-12-01T12:00:00' },
    });
    const bk2 = await httpReq(iso.port, 'POST', '/api/operations/theaters/bookings', {
      cookie,
      body: { theater_id: otId, patient_id: p2Id, doctor_id: doctorId, procedure_name: 'Hernia Repair', scheduled_start: '2026-12-01T13:00:00', scheduled_end: '2026-12-01T15:00:00' },
    });
    rec('IPD-THEATER', otRes.status === 201 && bk1.status === 201 && bkConflict.status === 409 && bk2.status === 201,
      `ot=${otRes.status}, bk1=${bk1.status}(${bk1.json?.message}), conflict=${bkConflict.status}, bk2=${bk2.status}`);
    // 8. Browser verification of NAT-20 & Setup/Login responsiveness
    await httpReq(iso.port, 'GET', '/api/auth/me', { cookie, timeout: 60000 });
    const baseUrl = `http://localhost:${iso.port}`;
    chrome = await launchChrome(CDP_PORT);

    // 8a. Verify /login and /setup?preview=1 fit within mobile (375x667), tablet (768x1024), desktop (1280x800) with zero scrollbars
    for (const [vpName, w, h] of [['mobile', 375, 667], ['tablet', 768, 1024], ['desktop', 1280, 800]]) {
      await chrome.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
      for (const routePath of ['/login', '/setup?preview=1']) {
        await chrome.navigate(`${baseUrl}${routePath}`);
        await waitMs(400);
        const fit = await chrome.evalJs(`(() => {
          const de = document.documentElement;
          const btn = document.querySelector('button[type="submit"]');
          const rect = btn ? btn.getBoundingClientRect() : null;
          return {
            sw: de.scrollWidth, cw: de.clientWidth,
            sh: de.scrollHeight, ch: de.clientHeight,
            btnBottom: rect ? Math.round(rect.bottom) : null,
            ih: window.innerHeight
          };
        })()`);
        rec(`UI-FIT-${vpName}-${routePath.split('?')[0]}`,
          fit.sw <= fit.cw && fit.sh <= fit.ch && fit.btnBottom !== null && fit.btnBottom <= fit.ih,
          JSON.stringify(fit));
      }
    }
    await chrome.cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    for (const rawCookie of (loginRes.headers['set-cookie'] || [])) {
      const [nv] = rawCookie.split(';');
      const eqIdx = nv.indexOf('=');
      if (eqIdx > 0) {
        await chrome.cdp('Network.setCookie', {
          name: nv.slice(0, eqIdx).trim(),
          value: nv.slice(eqIdx + 1).trim(),
          domain: 'localhost',
          path: '/',
          httpOnly: true,
        });
      }
    }

    await chrome.navigate(`${baseUrl}/operations`);
    await waitForText(chrome, 'Inpatient (IPD)', 35000);

    // Click Inpatient (IPD) tab
    const tabRes = await chrome.evalJs(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.innerText || '').includes('Inpatient (IPD)'));
      if (btn) { btn.click(); return btn.innerText.trim(); }
      return null;
    })()`);
    const hasDisBtn = await waitForText(chrome, 'Discharge', 15000);

    // 8b. Open Transfer modal on P1's row and verify its 2 SearchableSelect dropdowns
    const txModalCheck = await chrome.evalJs(`(async () => {
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const rows = Array.from(document.querySelectorAll('tbody tr'));
      const p1Row = rows.find(r => (r.innerText || '').includes('Ali') || (r.innerText || '').includes(${JSON.stringify(admData.admissionNumber)}));
      const txBtn = p1Row ? Array.from(p1Row.querySelectorAll('button')).find(b => (b.innerText || '').trim() === 'Transfer') : null;
      if (!txBtn) return { opened: false };
      txBtn.click();
      await sleep(300);
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return { opened: false };
      const ssBtns = Array.from(dlg.querySelectorAll('button[role="combobox"], button[aria-haspopup="listbox"]'));
      const ssResults = [];
      for (const b of ssBtns) {
        b.click();
        await sleep(150);
        const lb = document.querySelector('[role="listbox"]');
        const opts = lb ? Array.from(lb.querySelectorAll('[role="option"], button, li')) : [];
        ssResults.push({ opened: !!lb, opts: opts.length });
        b.click();
        await sleep(100);
      }
      const cancelBtn = Array.from(dlg.querySelectorAll('button')).find(b => (b.innerText || '').trim() === 'Cancel');
      if (cancelBtn) cancelBtn.click();
      await sleep(200);
      return { opened: true, ssCount: ssBtns.length, ssResults };
    })()`);
    rec('IPD-TRANSFER-UI-DROPDOWNS', Boolean(txModalCheck.opened && txModalCheck.ssCount === 2 && txModalCheck.ssResults.every(s => s.opened)),
      JSON.stringify(txModalCheck));

    // Click Discharge & Bill on P1's admission row
    const clickRes = await chrome.evalJs(`(() => {
      const rows = Array.from(document.querySelectorAll('tbody tr'));
      const p1Row = rows.find(r => (r.innerText || '').includes('Ali') || (r.innerText || '').includes(${JSON.stringify(admData.admissionNumber)}));
      const btn = p1Row ? Array.from(p1Row.querySelectorAll('button')).find(b => (b.innerText || '').includes('Discharge')) : null;
      if (btn) { btn.click(); return { clicked: true, rowText: p1Row.innerText.slice(0, 80) }; }
      return { clicked: false, rowsCount: rows.length, tab: ${JSON.stringify(tabRes)}, hasDisBtn: ${hasDisBtn} };
    })()`);
    console.log('NAT20_CLICK_DIAG:', JSON.stringify(clickRes));
    await waitMs(500);

    const nat20Check = await chrome.evalJs(`(async () => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return { opened: false };
      const sel = dlg.querySelector('select');
      if (!sel) return { opened: true, hasSelect: false };
      const opts = Array.from(sel.options).map(o => ({ value: o.value, text: o.text.trim() }));
      const origVal = sel.value;
      const target = opts.find(o => o.value === 'Improved') || opts.find(o => o.value && o.value !== origVal);
      if (target) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
        setter.call(sel, target.value);
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const ta = dlg.querySelector('textarea');
      if (ta) {
        const tSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        tSetter.call(ta, 'Afebrile for 48 hours; discharged on oral meds.');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
      await new Promise(r => setTimeout(r, 150));
      const selectedVal = sel.value;
      const submitBtn = dlg.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.click();
      return { opened: true, hasSelect: true, opts, origVal, selectedVal, submitted: !!submitBtn, submitText: submitBtn?.innerText?.trim() };
    })()`);

    rec('NAT-20-UI', Boolean(nat20Check.opened && nat20Check.hasSelect && nat20Check.opts.length >= 4 && nat20Check.selectedVal === 'Recovered' && nat20Check.submitted),
      JSON.stringify(nat20Check));

    // Wait up to 8s for discharge modal to close
    let modalClosed = false;
    for (let i = 0; i < 16; i++) {
      await waitMs(500);
      const stillOpen = await chrome.evalJs(`(() => {
        const d = document.querySelector('[role="dialog"]');
        return d ? (d.innerText || '').slice(0, 200) : null;
      })()`);
      if (!stillOpen) { modalClosed = true; break; }
      if (i === 15) console.log('NAT20_MODAL_STILL_OPEN:', stillOpen);
    }
    console.log('NAT20_MODAL_CLOSED:', modalClosed);
    const [[admAfter]] = await iso.db.query('SELECT status, discharge_condition, discharge_summary, invoice_id FROM patient_admissions WHERE id = ?', [admData.admissionId]);
    const [[bed2After]] = await iso.db.query('SELECT status FROM beds WHERE id = ?', [bed2Id]);
    const [baAfter] = await iso.db.query('SELECT released_at FROM bed_assignments WHERE admission_id = ?', [admData.admissionId]);
    const [[invAfter]] = await iso.db.query('SELECT id, invoice_number, invoice_type, grand_total, payment_status FROM invoices WHERE id = ?', [admAfter?.invoice_id || 0]);
    const [auditRows] = await iso.db.query("SELECT action FROM audit_logs WHERE module = 'operations' AND action IN ('PATIENT_ADMITTED', 'PATIENT_TRANSFERRED', 'PATIENT_DISCHARGED') ORDER BY id");

    rec('IPD-DISCHARGE-DB',
      admAfter?.status === 'discharged' &&
      admAfter?.discharge_condition === 'Recovered' &&
      bed2After?.status === 'available' &&
      baAfter.length === 2 &&
      baAfter.every(r => Boolean(r.released_at)) &&
      invAfter?.invoice_type === 'ipd' &&
      parseFloat(invAfter?.grand_total || 0) === 3000 &&
      auditRows.some(a => a.action === 'PATIENT_DISCHARGED'),
      JSON.stringify({ admAfter, bed2After, baAllReleased: baAfter.every(r => Boolean(r.released_at)), invAfter, audits: auditRows.map(a => a.action) })
    );

    // Duplicate discharge rejection + IPD invoice payment collection
    const dupDis = await httpReq(iso.port, 'PATCH', '/api/operations/admissions', {
      cookie,
      body: { id: admData.admissionId, action: 'discharge', discharge_condition: 'Stable' },
    });
    rec('IPD-DUP-DISCHARGE', dupDis.status === 400, `Duplicate discharge rejected: status=${dupDis.status}`);

    await httpReq(iso.port, 'POST', '/api/billing/shifts', {
      cookie,
      body: { action: 'open', opening_cash: 1000 },
    });
    const payIpd = await httpReq(iso.port, 'POST', '/api/billing/payments', {
      cookie,
      body: { invoice_id: invAfter.id, amount: 3000, payment_method: 'cash' },
    });
    rec('IPD-PAYMENT', payIpd.status === 201, `IPD invoice payment status=${payIpd.status}`);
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
  rec('DB-CLEAN-UNCHANGED', c1.length === 0, JSON.stringify(c1));
  rec('DB-DEV-UNCHANGED', c2.length === 0, JSON.stringify(c2));

  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`\nINPATIENT LIFECYCLE & NAT-20 RESULTS: ${passed}/${results.length} passed, ${failed} failed`);
  fs.writeFileSync('scripts/inpatient_lifecycle_nat20_results.json', JSON.stringify(results, null, 2));
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => {
  console.error('FATAL:', e);
  process.exit(2);
});

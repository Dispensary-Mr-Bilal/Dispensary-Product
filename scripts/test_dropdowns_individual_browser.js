/**
 * Individual Browser Verification for SearchableSelect & Native <select> Dropdowns
 * Runs against an isolated Next.js instance + isolated DB (port 3150) with synthetic reference data.
 * Never touches dispensary_erp or dispensary_erp_clean_client.
 */
const { createIsolatedEnv, fingerprint, diffFingerprints } = require('./isolated_test_env');
const { launchChrome, delay } = require('./_cdp_helper');
const fs = require('fs');

const results = [];
function rec(page, label, type, pass, detail) {
  results.push({ page, label, type, pass: !!pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${page} | ${type} | ${label} :: ${detail}`);
}

async function seedReferenceData(iso, saCookie) {
  const req = (ep, body) => iso.request('POST', ep, { body, cookie: saCookie });
  // Patients (2 for merge dropdowns too)
  await req('/api/patients', { first_name: 'Zain', last_name: 'Tariq', gender: 'Male', dob: '1990-01-01', phone: '03001110001' });
  await req('/api/patients', { first_name: 'Sara', last_name: 'Khan', gender: 'Female', dob: '1992-05-05', phone: '03001110002' });
  // Doctors
  await req('/api/doctors', { full_name: 'Dr. Ayesha Malik', qualification: 'MBBS, FCPS', department: 'General OPD', specialty: 'Internal Medicine', consultation_fee: 1500, is_active: 1 });
  // Medicines & Batches
  const m = await req('/api/pharmacy', { generic_name: 'Paracetamol', brand_name: 'Panadol ISO', category: 'Analgesic', strength: '500mg', unit: 'Tab', min_reorder_level: 10 });
  if (m.json?.data?.id) {
    await req('/api/pharmacy/batches', { medicine_id: m.json.data.id, batch_number: 'B-ISO-01', expiry_date: '2028-12-31', purchase_rate: 5, selling_price: 10, quantity: 50 });
  }
  // Suppliers, Employees, Rooms, Beds, Services, Theaters (best-effort)
  await iso.db.query(`INSERT INTO suppliers (supplier_name, contact_person, phone) VALUES ('MedSupply ISO','Bilal','03002220001')`).catch(() => {});
  await iso.db.query(`INSERT INTO employees (employee_code, first_name, last_name, designation, department, hire_date, basic_salary, phone, status) VALUES ('EMP-ISO-01','Kamran','Ali','Nurse','General OPD','2024-01-01',45000,'03003330001','active')`).catch(() => {});
  const [rm] = await iso.db.query(`INSERT INTO rooms (room_number, room_name, room_type, floor, charges_per_day, status) VALUES ('R-101','Private Suite 101','private','1st',5000,'available')`).catch(() => [{ insertId: 1 }]);
  const roomId = rm?.insertId || 1;
  await iso.db.query(`INSERT INTO beds (bed_number, room_id, ward_name, status) VALUES ('BED-101',?,'General Ward','available')`, [roomId]).catch(() => {});
  await iso.db.query(`INSERT INTO clinical_services (service_code, service_name, category, standard_charge, is_active) VALUES ('SRV-01','ECG Test','Diagnostics',800,1)`).catch(() => {});
  await iso.db.query(`INSERT INTO operation_theaters (theater_name, theater_code, floor, status) VALUES ('OT-1 Main','OT1','2nd','available')`).catch(() => {});
}

async function waitForPageReady(chrome, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ready = await chrome.evaluate(`(() => {
      const spin = document.querySelector('.animate-spin');
      const btns = document.querySelectorAll('button, select, [role="combobox"]');
      return !spin && btns.length > 0;
    })()`);
    if (ready) return true;
    await delay(400);
  }
  return false;
}

async function testVisibleDropdownsOnPage(chrome, pagePath, triggerButtonsToClick = []) {
  const portUrl = chrome.baseUrl + pagePath;
  await chrome.goto(portUrl, 'body', 60000);
  await waitForPageReady(chrome, 15000);
  await delay(500);

  // Click any modal/tab buttons requested to reveal hidden dropdowns
  for (const btnText of triggerButtonsToClick) {
    await chrome.evaluate(`(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(x => x.offsetParent !== null && x.textContent && x.textContent.includes(${JSON.stringify(btnText)}));
      if (b) b.click();
    })()`);
    await delay(600);
  }

  // Inspect native <select> elements visible on page
  const nativeInfo = await chrome.evaluate(`(() => {
    const sels = Array.from(document.querySelectorAll('select')).filter(s => s.offsetParent !== null);
    return sels.map(s => ({
      name: s.getAttribute('name') || s.getAttribute('aria-label') || s.options[0]?.text || 'select',
      optionCount: s.options.length
    }));
  })()`);
  if (Array.isArray(nativeInfo)) {
    for (const ns of nativeInfo) {
      rec(pagePath, ns.name, 'native', ns.optionCount >= 1, `options=${ns.optionCount}`);
    }
  }

  // Inspect and interact with every visible SearchableSelect trigger (role="combobox" or button with data-searchable / aria-haspopup="listbox")
  const triggers = await chrome.evaluate(`(() => {
    const els = Array.from(document.querySelectorAll('[role="combobox"], button[aria-haspopup="listbox"]')).filter(e => e.offsetParent !== null);
    return els.map((e, idx) => ({ idx, text: (e.textContent || '').trim().slice(0, 50) }));
  })()`);

  if (!Array.isArray(triggers) || triggers.length === 0) return;

  for (const tr of triggers) {
    // Open combobox (skip if covered by an open modal backdrop)
    const rect = await chrome.evaluate(`(() => {
      const els = Array.from(document.querySelectorAll('[role="combobox"], button[aria-haspopup="listbox"]')).filter(e => e.offsetParent !== null);
      const el = els[${tr.idx}];
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const topEl = document.elementFromPoint(cx, cy);
      if (topEl && !el.contains(topEl) && !topEl.contains(el)) return null;
      return { x: cx, y: cy };
    })()`);
    if (!rect) continue;

    await chrome.clickXY(rect.x, rect.y);
    await delay(300);

    const portalState = await chrome.evaluate(`(() => {
      const lb = document.querySelector('[role="listbox"]');
      if (!lb) return { open: false };
      const portal = lb.closest('div[style*="z-index"]') || lb.parentElement;
      const z = portal ? getComputedStyle(portal).zIndex : 'auto';
      const searchInput = (portal || document).querySelector('input[type="text"], input[placeholder*="Search" i]');
      const opts = Array.from(lb.querySelectorAll('[role="option"]'));
      return { open: true, zIndex: z, hasSearch: !!searchInput, optionCount: opts.length, firstOpt: opts[0]?.textContent?.trim()?.slice(0, 40) || null };
    })()`);

    let selectedOk = false;
    if (portalState?.open && portalState.optionCount > 0) {
      // Click first option
      const optRect = await chrome.evaluate(`(() => {
        const opt = document.querySelector('[role="listbox"] [role="option"]');
        if (!opt) return null;
        const r = opt.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (optRect) {
        await chrome.clickXY(optRect.x, optRect.y);
        await delay(200);
        selectedOk = true;
      }
    } else if (portalState?.open) {
      // Close via Escape
      await chrome.key('Escape', 'Escape', 27);
      await delay(150);
    }

    const pass = Boolean(portalState?.open && portalState?.hasSearch && (portalState?.zIndex === '100005' || parseInt(portalState?.zIndex, 10) >= 100000));
    rec(pagePath, tr.text || `combobox#${tr.idx}`, 'SearchableSelect', pass, `open=${portalState?.open} z=${portalState?.zIndex} hasSearch=${portalState?.hasSearch} opts=${portalState?.optionCount} selected=${selectedOk}`);
  }
}

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  const iso = await createIsolatedEnv({ name: 'drop', port: 3150 });
  const chrome = await launchChrome(9333);
  chrome.baseUrl = `http://localhost:${iso.port}`;

  try {
    const sa = await iso.seedUser('SuperAdmin');
    const cookieStr = await iso.cookieFor(sa);
    await seedReferenceData(iso, cookieStr);
    const jwt = cookieStr.replace('dispensary_session=', '');
    await chrome.setCookie('dispensary_session', jwt, iso.port);

    // Test all pages, tabs, and modals that host SearchableSelects + Native <select> elements
    await testVisibleDropdownsOnPage(chrome, '/administration');
    await testVisibleDropdownsOnPage(chrome, '/administration', ['Add New User']);
    await testVisibleDropdownsOnPage(chrome, '/administration', ['Edit']);
    await testVisibleDropdownsOnPage(chrome, '/administration', ['Role Permissions']);
    await testVisibleDropdownsOnPage(chrome, '/administration', ['Org Structure', 'Add Designation']);
    await testVisibleDropdownsOnPage(chrome, '/appointments');
    await testVisibleDropdownsOnPage(chrome, '/appointments', ['Book Appointment']);
    await testVisibleDropdownsOnPage(chrome, '/assets');
    await testVisibleDropdownsOnPage(chrome, '/assets', ['Register Fixed Asset']);
    await testVisibleDropdownsOnPage(chrome, '/billing');
    await testVisibleDropdownsOnPage(chrome, '/billing', ['New Invoice']);
    await testVisibleDropdownsOnPage(chrome, '/consultations', ['New Consultation']);
    await testVisibleDropdownsOnPage(chrome, '/crm', ['Feedback']);
    await testVisibleDropdownsOnPage(chrome, '/crm', ['Complaint']);
    await testVisibleDropdownsOnPage(chrome, '/doctors', ['Register Doctor']);
    await testVisibleDropdownsOnPage(chrome, '/finance', ['Journal']);
    await testVisibleDropdownsOnPage(chrome, '/finance', ['Expense']);
    await testVisibleDropdownsOnPage(chrome, '/hr', ['Add Employee']);
    await testVisibleDropdownsOnPage(chrome, '/hr', ['Attendance']);
    await testVisibleDropdownsOnPage(chrome, '/hr', ['Payroll']);
    await testVisibleDropdownsOnPage(chrome, '/laboratory', ['Add Lab Test']);
    await testVisibleDropdownsOnPage(chrome, '/operations', ['Admit Patient']);
    await testVisibleDropdownsOnPage(chrome, '/operations', ['Book Theater']);
    await testVisibleDropdownsOnPage(chrome, '/operations', ['Rooms', 'Add Room']);
    await testVisibleDropdownsOnPage(chrome, '/operations', ['Rooms', 'Add Bed']);
    await testVisibleDropdownsOnPage(chrome, '/operations', ['Services', 'Add Service']);
    await testVisibleDropdownsOnPage(chrome, '/patients', ['Register']);
    await testVisibleDropdownsOnPage(chrome, '/patients', ['Merge']);
    await testVisibleDropdownsOnPage(chrome, '/pharmacy', ['Dispense']);
    await testVisibleDropdownsOnPage(chrome, '/pharmacy', ['New Medicine Master']);
    await testVisibleDropdownsOnPage(chrome, '/pharmacy', ['Stock Batch Receipt']);
    await testVisibleDropdownsOnPage(chrome, '/procurement', ['Create Purchase Order']);
    await testVisibleDropdownsOnPage(chrome, '/procurement', ['New Supplier']);
    await testVisibleDropdownsOnPage(chrome, '/procurement', ['Process Goods Receipt']);
    await testVisibleDropdownsOnPage(chrome, '/reception', ['Check']);
    await testVisibleDropdownsOnPage(chrome, '/reports');
    await testVisibleDropdownsOnPage(chrome, '/settings', ['Preferences']);
  } finally {
    chrome.close();
    await iso.destroy();
  }

  const after = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };
  const c1 = diffFingerprints(before.clean, after.clean);
  const c2 = diffFingerprints(before.dev, after.dev);
  rec('DB_CHECK', 'clean_client unchanged', 'DB', c1.length === 0, JSON.stringify(c1));
  rec('DB_CHECK', 'dispensary_erp unchanged', 'DB', c2.length === 0, JSON.stringify(c2));

  const passed = results.filter(x => x.pass).length;
  const failed = results.filter(x => !x.pass).length;
  console.log(`\nDROPDOWN BROWSER RESULTS: ${passed}/${results.length} passed, ${failed} failed`);
  fs.writeFileSync('scripts/dropdown_browser_individual_results.json', JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FATAL', e.message, e.stack); process.exit(2); });

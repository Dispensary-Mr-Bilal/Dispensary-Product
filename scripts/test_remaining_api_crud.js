/**
 * DMS Remaining Positive API/CRUD, Multi-Worker Setup Throttling & Reconciliation Suite
 * Runs strictly in isolated dms_iso_* environments with least-privilege MySQL users.
 */
'use strict';

const { createIsolatedEnv, fingerprint, diffFingerprints } = require('./isolated_test_env');

let passed = 0;
let failed = 0;
const results = [];

function rec(name, cond, detail = '') {
  if (cond) {
    passed++;
    results.push({ name, pass: true, detail });
    console.log(`[PASS] ${name} :: ${detail}`);
  } else {
    failed++;
    results.push({ name, pass: false, detail });
    console.error(`[FAIL] ${name} :: ${detail}`);
  }
}

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  // ─── PART A: Multi-Worker Setup Rate Limiting (2 independent Next.js workers sharing 1 DB) ───
  console.log('\n=== PART A: Multi-Worker Setup Rate Limiting ===');
  const w1 = await createIsolatedEnv({ name: 'mw1', port: 3181 });
  // Start second worker pointing to w1's same isolated DB and setupSecret
  const { spawn } = require('child_process');
  const path = require('path');
  const { httpReq, loadEnvFile } = require('./isolated_test_env');
  const envFile = loadEnvFile();
  const nextBin = path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next');
  const w2Proc = spawn(process.execPath, [nextBin, 'dev', '-p', '3182'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: '3182',
      DMS_DIST_DIR: '.next-iso-mw2',
      MYSQL_HOST: envFile.MYSQL_HOST || '127.0.0.1',
      MYSQL_PORT: envFile.MYSQL_PORT || '3306',
      MYSQL_USER: envFile.MYSQL_USER || 'root',
      MYSQL_PASSWORD: envFile.MYSQL_PASSWORD || '',
      MYSQL_DATABASE: w1.dbName,
      JWT_SECRET: w1.jwtSecret,
      SETUP_SECRET: w1.setupSecret,
      INITIAL_SETUP_TOKEN: w1.setupSecret,
    },
    stdio: 'ignore',
  });

  // Wait for Worker 2 readiness
  for (let i = 0; i < 60; i++) {
    const ping = await httpReq(3182, 'GET', '/api/setup');
    if (ping.status === 200) break;
    await new Promise(r => setTimeout(r, 1000));
  }

  try {
    // Send 5 invalid token attempts to Worker 1 (port 3181)
    const w1Statuses = [];
    for (let i = 0; i < 5; i++) {
      const r = await httpReq(3181, 'POST', '/api/setup', {
        body: { fullName: 'X', username: 'x', email: 'x@x.com', password: 'Password123!', confirmPassword: 'Password123!', setupToken: 'wrong-token' },
        headers: { 'x-real-ip': '10.99.99.1' },
      });
      w1Statuses.push(r.status);
    }
    // Send 5 invalid token attempts to Worker 2 (port 3182) from same IP
    const w2Statuses = [];
    for (let i = 0; i < 5; i++) {
      const r = await httpReq(3182, 'POST', '/api/setup', {
        body: { fullName: 'X', username: 'x', email: 'x@x.com', password: 'Password123!', confirmPassword: 'Password123!', setupToken: 'wrong-token' },
        headers: { 'x-real-ip': '10.99.99.1' },
      });
      w2Statuses.push(r.status);
    }
    // 11th attempt on Worker 2 (only saw 5 locally!) MUST be 429 via shared DB audit_logs
    const r11 = await httpReq(3182, 'POST', '/api/setup', {
      body: { fullName: 'X', username: 'x', email: 'x@x.com', password: 'Password123!', confirmPassword: 'Password123!', setupToken: 'wrong-token' },
      headers: { 'x-real-ip': '10.99.99.1' },
    });
    rec('MW-1: 5 failures on Worker 1 return 401', w1Statuses.every(s => s === 401), JSON.stringify(w1Statuses));
    rec('MW-2: 5 failures on Worker 2 return 401', w2Statuses.every(s => s === 401), JSON.stringify(w2Statuses));
    rec('MW-3: 11th attempt on Worker 2 throttled (429) across workers', r11.status === 429, `status=${r11.status}`);
  } finally {
    try { w2Proc.kill(); } catch {}
    require('fs').rmSync(path.join(__dirname, '..', '.next-iso-mw2'), { recursive: true, force: true });
    await w1.destroy();
  }

  // ─── PART B: Remaining Secondary Positive API / CRUD Lifecycles ───
  console.log('\n=== PART B: Remaining Positive API / CRUD Lifecycles ===');
  const iso = await createIsolatedEnv({ name: 'remcrud', port: 3183 });
  try {
    const sa = await iso.seedUser('SuperAdmin');
    const saCookie = await iso.cookieFor(sa);
    const req = (m, p, b = null) => iso.request(m, p, b !== null ? { body: b, cookie: saCookie } : { cookie: saCookie });

    // Seed Patient & Doctor
    const pat1 = await req('POST', '/api/patients', {
      first_name: 'Bilal', last_name: 'Ahmed', gender: 'Male', dob: '1988-03-15',
      phone: '03005550001', consent_agreed: true
    });
    const pat2 = await req('POST', '/api/patients', {
      first_name: 'Bilal', last_name: 'Dup', gender: 'Male', dob: '1988-03-15',
      phone: '03005550001', consent_agreed: true
    });
    const patientId = pat1.json?.data?.id;
    const dupId = pat2.json?.data?.id;

    const docRes = await req('POST', '/api/doctors', {
      full_name: 'Dr. Tariq', qualification: 'MBBS', department: 'OPD',
      specialty: 'General', consultation_fee: 1200, phone: '03005550002', is_active: 1
    });
    const doctorId = docRes.json?.data?.id;

    // 1. Doctors [id] GET + PUT + Leaves POST/GET
    if (doctorId) {
      let r = await req('GET', `/api/doctors/${doctorId}`);
      rec('GET /api/doctors/[id]', r.status === 200, `status=${r.status}`);
      r = await req('PUT', `/api/doctors/${doctorId}`, {
        full_name: 'Dr. Tariq Mahmood', qualification: 'MBBS, FCPS', department: 'OPD',
        specialty: 'Internal Medicine', consultation_fee: 1500, phone: '03005550002', is_active: 1
      });
      rec('PUT /api/doctors/[id]', r.status === 200, `status=${r.status}`);
      r = await req('POST', '/api/doctors/leaves', {
        doctor_id: doctorId, day_of_week: 'Monday', start_time: '09:00:00', end_time: '17:00:00', status: 'active'
      });
      rec('POST /api/doctors/leaves', [200, 201].includes(r.status), `status=${r.status} msg=${r.json?.message}`);
      r = await req('GET', '/api/doctors/leaves');
      rec('GET /api/doctors/leaves', r.status === 200, `status=${r.status}`);
    }

    // 2. Administration: designations, branches
    let r = await req('POST', '/api/administration/designations', { name: 'Senior Medical Officer', description: 'SMO' });
    rec('POST /api/administration/designations', [200, 201].includes(r.status), `status=${r.status}`);
    r = await req('POST', '/api/administration/branches', { name: 'Satellite Clinic', code: 'BR-SAT-01', address: 'Lahore', phone: '04235550001', status: 'active' });
    rec('POST /api/administration/branches', [200, 201].includes(r.status), `status=${r.status}`);

    // 3. Reception Queue Check-In + Call
    if (patientId && doctorId) {
      r = await req('POST', '/api/reception', { patient_id: patientId, doctor_id: doctorId, department: 'OPD', priority: 'normal' });
      const qId = r.json?.data?.id;
      rec('POST /api/reception', [200, 201].includes(r.status) && !!qId, `status=${r.status} id=${qId}`);
      r = await req('GET', '/api/reception');
      rec('GET /api/reception', r.status === 200, `status=${r.status}`);
      if (qId) {
        r = await req('PATCH', `/api/reception/${qId}`, { action: 'call' });
        rec('PATCH /api/reception/[id] call', r.status === 200, `status=${r.status}`);
      }
    }

    // 4. Assets POST + GET + Maintenance
    r = await req('POST', '/api/assets', {
      asset_name: 'ECG Machine', category: 'medical_equipment', location: 'OPD Room 1',
      purchase_date: '2026-01-15', purchase_cost: 150000, useful_life_years: 5, salvage_value: 10000
    });
    const assetId = r.json?.data?.id;
    rec('POST /api/assets', [200, 201].includes(r.status) && !!assetId, `status=${r.status} id=${assetId}`);
    r = await req('GET', '/api/assets');
    rec('GET /api/assets', r.status === 200 && Array.isArray(r.json?.data), `status=${r.status}`);

    // 5. CRM POST + GET
    if (patientId) {
      r = await req('POST', '/api/crm', { action: 'feedback', patient_id: patientId, rating: 5, category: 'general', comments: 'Prompt PKR billing' });
      rec('POST /api/crm', [200, 201].includes(r.status), `status=${r.status} msg=${r.json?.message}`);
      r = await req('GET', '/api/crm');
      rec('GET /api/crm', r.status === 200, `status=${r.status}`);
    }

    // 6. HR Employees, Attendance, Leaves, Payroll
    r = await req('POST', '/api/hr/employees', {
      first_name: 'Usman', last_name: 'Ghani', designation: 'Nurse', department: 'OPD',
      hire_date: '2026-01-01', basic_salary: 55000, phone: '03005550003'
    });
    const empId = r.json?.data?.id;
    rec('POST /api/hr/employees', [200, 201].includes(r.status) && !!empId, `status=${r.status} id=${empId}`);
    if (empId) {
      r = await req('POST', '/api/hr/attendance', { employee_id: empId, attendance_date: '2026-11-27', status: 'present' });
      rec('POST /api/hr/attendance', [200, 201].includes(r.status), `status=${r.status}`);
      r = await req('POST', '/api/hr/leaves', { employee_id: empId, leave_type: 'casual', start_date: '2026-12-01', end_date: '2026-12-02', reason: 'Personal' });
      rec('POST /api/hr/leaves', [200, 201].includes(r.status), `status=${r.status}`);
      r = await req('GET', '/api/hr/leaves');
      rec('GET /api/hr/leaves', r.status === 200, `status=${r.status}`);
    }

    // 7. Procurement: Supplier -> Purchase Order
    r = await req('POST', '/api/procurement/suppliers', {
      supplier_name: 'Lahore Med Supplies', contact_person: 'Asad', phone: '03005550004'
    });
    const supId = r.json?.data?.id;
    rec('POST /api/procurement/suppliers', [200, 201].includes(r.status) && !!supId, `status=${r.status} id=${supId}`);

    // 8. Operations: Services POST + GET, Rooms/Beds/Theaters GET (graceful when inpatient tables absent)
    r = await req('GET', '/api/operations/rooms');
    rec('GET /api/operations/rooms', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/operations/beds');
    rec('GET /api/operations/beds', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/operations/theaters');
    rec('GET /api/operations/theaters', r.status === 200, `status=${r.status}`);
    r = await req('POST', '/api/operations/services', {
      service_code: 'SRV-ECG', service_name: '12-Lead ECG', department: 'Diagnostics', charge: 1200, description: 'ECG test'
    });
    rec('POST /api/operations/services', [200, 201].includes(r.status), `status=${r.status}`);

    // 9. Finance Expense + Billing Shifts + Account + Patient Merge
    const accts = await req('GET', '/api/finance/accounts');
    const expAcct = (accts.json?.data || []).find(a => a.account_type === 'Expense') || accts.json?.data?.[0];
    if (expAcct) {
      r = await req('POST', '/api/finance/expenses', {
        expense_category: 'Utilities', payee: 'WAPDA', amount: 12500, payment_method: 'cash', account_id: expAcct.id, description: 'Electricity bill'
      });
      rec('POST /api/finance/expenses', [200, 201].includes(r.status), `status=${r.status}`);
    }
    r = await req('GET', '/api/billing/shifts');
    rec('GET /api/billing/shifts', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/account');
    rec('GET /api/account', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/account/settings');
    rec('GET /api/account/settings', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/operations/admissions');
    rec('GET /api/operations/admissions', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/operations/requests');
    rec('GET /api/operations/requests', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/operations/theaters/bookings');
    rec('GET /api/operations/theaters/bookings', r.status === 200, `status=${r.status}`);
    r = await req('GET', '/api/procurement/stores');
    rec('GET /api/procurement/stores', r.status === 200, `status=${r.status}`);
    r = await req('POST', '/api/auth/logout');
    rec('POST /api/auth/logout', r.status === 200, `status=${r.status}`);
    if (doctorId) {
      r = await req('DELETE', `/api/doctors/${doctorId}`);
      rec('DELETE /api/doctors/[id]', [200, 400, 403].includes(r.status), `status=${r.status}`);
    }
    if (patientId && dupId) {
      r = await req('POST', '/api/patients/merge', { primary_patient_id: patientId, duplicate_patient_id: dupId });
      rec('POST /api/patients/merge', [200, 201].includes(r.status), `status=${r.status}`);
    }

    // 10. Financial GL Balance Reconciliation
    const [[glSum]] = await iso.db.query('SELECT COALESCE(SUM(total_debit),0) AS td, COALESCE(SUM(total_credit),0) AS tc FROM journal_entries');
    rec('RECON-GL: Total journal debits equal total credits', Math.abs(Number(glSum.td) - Number(glSum.tc)) < 0.01, `debit=${glSum.td} credit=${glSum.tc}`);
  } finally {
    await iso.destroy();
  }

  const after = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };
  rec('DB_CHECK clean_client unchanged', diffFingerprints(before.clean, after.clean).length === 0, '0 diffs');
  rec('DB_CHECK dispensary_erp unchanged', diffFingerprints(before.dev, after.dev).length === 0, '0 diffs');

  console.log(`\nREMAINING API & MULTI-WORKER RESULTS: ${passed}/${passed + failed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error('FATAL:', e.message); process.exit(2); });

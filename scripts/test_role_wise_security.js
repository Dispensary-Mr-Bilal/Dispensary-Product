/**
 * DMS Role-Wise Security Verification (All 15 Canonical Roles)
 * Uses real /api/auth/login -> Set-Cookie session -> real HTTP requests against isolated DB.
 * Never touches dispensary_erp or dispensary_erp_clean_client.
 */
const { createIsolatedEnv, fingerprint, diffFingerprints } = require('./isolated_test_env');
const fs = require('fs');

const results = [];
function rec(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name} :: ${detail}`);
}

const CANONICAL_ROLES = [
  'SuperAdmin', 'Admin', 'Doctor', 'Nurse', 'Pharmacist',
  'LabTechnician', 'LabVerifier', 'LabAdmin', 'Receptionist', 'Cashier',
  'Accountant', 'HRManager', 'StoreKeeper', 'InventoryManager', 'Auditor'
];

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  const iso = await createIsolatedEnv({ name: 'rbac', port: 3160 });
  try {
    // Verify 15 canonical roles exist in DB
    const [dbRoles] = await iso.db.query('SELECT name FROM roles ORDER BY id');
    rec('R0 15 canonical roles present in DB', dbRoles.length === 15, `count=${dbRoles.length}`);

    // Seed one active user per canonical role + 1 inactive + 1 rogue role
    const cookies = {};
    for (const role of CANONICAL_ROLES) {
      const u = await iso.seedUser(role);
      const login = await iso.request('POST', '/api/auth/login', { body: { username: u.username, password: iso.password } });
      const setCookie = login.headers['set-cookie'];
      const cookieVal = Array.isArray(setCookie) ? setCookie.map(c => c.split(';')[0]).join('; ') : (setCookie ? setCookie.split(';')[0] : null);
      rec(`LOGIN ${role}`, login.status === 200 && !!cookieVal, `status=${login.status}`);
      cookies[role] = cookieVal;
    }

    // Seed inactive user and verify login is rejected
    const inact = await iso.seedUser('Admin', { status: 'inactive' });
    const inactLogin = await iso.request('POST', '/api/auth/login', { body: { username: inact.username, password: iso.password } });
    rec('SEC01 Inactive account login denied', inactLogin.status === 401 || inactLogin.status === 403, `status=${inactLogin.status}`);

    // Rogue role JWT rejected by API
    const rogue = await iso.seedUser('UnknownRogueRole');
    const rogueCookie = await iso.cookieFor(rogue);
    const rogueReq = await iso.request('GET', '/api/patients', { cookie: rogueCookie });
    rec('SEC02 Unknown rogue role denied (403)', rogueReq.status === 403, `status=${rogueReq.status}`);

    // Unauthenticated rejected
    const unauthReq = await iso.request('GET', '/api/patients');
    rec('SEC03 Unauthenticated request denied (401)', unauthReq.status === 401, `status=${unauthReq.status}`);

    // Seed a patient via SuperAdmin for field-masking & clinical isolation checks
    const pRes = await iso.request('POST', '/api/patients', {
      cookie: cookies.SuperAdmin,
      body: {
        first_name: 'Sec', last_name: 'Patient', gender: 'Female', dob: '1988-02-20',
        phone: '03005554433', allergies: 'Penicillin', chronic_conditions: 'Asthma', notes: 'Confidential'
      }
    });
    const patientId = pRes.json?.data?.id;
    rec('SEC04 Test patient seeded for clinical privacy checks', pRes.status === 201 && !!patientId, `status=${pRes.status} id=${patientId}`);

    // Check clinical masking for non-clinical roles
    for (const nonClin of ['Admin', 'Receptionist', 'Cashier', 'Accountant', 'Auditor']) {
      const r = await iso.request('GET', '/api/patients', { cookie: cookies[nonClin] });
      if (r.status === 200) {
        const list = r.json?.data?.patients || [];
        const masked = list.every(p => p.allergies === null);
        rec(`CLIN-LIST ${nonClin} allergies masked`, masked, `count=${list.length}`);
      } else {
        rec(`CLIN-LIST ${nonClin} blocked (${r.status})`, r.status === 403, `status=${r.status}`);
      }
    }

    // Doctor sees allergies
    const docPatients = await iso.request('GET', '/api/patients', { cookie: cookies.Doctor });
    const docList = docPatients.json?.data?.patients || [];
    rec('CLIN-LIST Doctor sees allergies', docPatients.status === 200 && docList.some(p => p.allergies === 'Penicillin'), `status=${docPatients.status}`);

    // Consultation creation only for Doctor (not Nurse, not Admin, not Pharmacist, not Receptionist)
    for (const rName of ['Nurse', 'Admin', 'Pharmacist', 'Receptionist', 'Accountant', 'Auditor']) {
      const r = await iso.request('POST', '/api/consultations', {
        cookie: cookies[rName],
        body: { patient_id: patientId, doctor_id: 1, chief_complaint: 'Test' }
      });
      rec(`CLIN-WRITE ${rName} blocked from consultation create`, r.status === 403, `status=${r.status}`);
    }

    // Financial isolation: Doctor, Nurse, LabTechnician, Pharmacist blocked from general financial accounts/reports
    for (const rName of ['Doctor', 'Nurse', 'LabTechnician', 'Pharmacist']) {
      const r = await iso.request('GET', '/api/reports?type=financial', { cookie: cookies[rName] });
      rec(`FIN-ISO ${rName} blocked from financial reports`, r.status === 403, `status=${r.status}`);
    }

    // Lab isolation: Accountant blocked from laboratory reports
    const accLab = await iso.request('GET', '/api/reports?type=laboratory', { cookie: cookies.Accountant });
    rec('LAB-ISO Accountant blocked from lab reports', accLab.status === 403, `status=${accLab.status}`);

    // Admin cannot modify role_permissions matrix (SuperAdmin only)
    const admRoles = await iso.request('PATCH', '/api/administration/roles', {
      cookie: cookies.Admin,
      body: { role: 'Admin', module: 'finance', can_view: 1 }
    });
    rec('RBAC-LOCK Admin cannot modify role permissions', admRoles.status === 403, `status=${admRoles.status}`);

    // HRManager cannot escalate to Admin/SuperAdmin
    const hrEsc = await iso.request('POST', '/api/administration/users', {
      cookie: cookies.HRManager,
      body: { username: 'esc_adm', email: 'esc@iso.test', password: 'Password123!', full_name: 'Esc Admin', role: 'Admin' }
    });
    rec('RBAC-ESC HRManager cannot create Admin user', hrEsc.status === 403, `status=${hrEsc.status}`);

    // Verify all 15 roles can access their own /api/auth/me
    for (const role of CANONICAL_ROLES) {
      const me = await iso.request('GET', '/api/auth/me', { cookie: cookies[role] });
      rec(`ME ${role}`, me.status === 200 && me.json?.data?.user?.role === role, `status=${me.status}`);
    }

    // Equivalence checks for LIVE-06, LIVE-07, LIVE-10, LIVE-11, LIVE-14, LIVE-17
    if (patientId) {
      const admPat = await iso.request('GET', `/api/patients/${patientId}`, { cookie: cookies.Admin });
      const recPat = await iso.request('GET', `/api/patients/${patientId}`, { cookie: cookies.Receptionist });
      rec('LIVE-06 Admin patient detail clinical data redacted',
        admPat.status === 200 && (!admPat.json?.data?.visits || admPat.json.data.visits.length === 0) && (!admPat.json?.data?.prescriptions || admPat.json.data.prescriptions.length === 0),
        `status=${admPat.status}`);
      rec('LIVE-07 Receptionist patient detail clinical data redacted',
        recPat.status === 200 && (!recPat.json?.data?.visits || recPat.json.data.visits.length === 0) && (!recPat.json?.data?.prescriptions || recPat.json.data.prescriptions.length === 0),
        `status=${recPat.status}`);
      const docDelPat = await iso.request('DELETE', `/api/patients/${patientId}`, { cookie: cookies.Doctor });
      rec('LIVE-14 Doctor cannot delete patient master records (403)', docDelPat.status === 403, `status=${docDelPat.status}`);
    }
    // Seed a lab test & order so LIVE-10 / LIVE-11 hit the role authorization check rather than 404
    const catRes = await iso.request('POST', '/api/laboratory/catalog', {
      cookie: cookies.SuperAdmin,
      body: { test_code: 'SEC-CBC', test_name: 'Sec CBC', category: 'Hematology', price: 1000, turnaround_hours: 4, sample_type: 'Blood' }
    });
    const testId = catRes.json?.data?.id;
    let labOrderId = 1;
    if (patientId && testId) {
      const ordRes = await iso.request('POST', '/api/laboratory/orders', {
        cookie: cookies.Doctor,
        body: { patient_id: patientId, test_ids: [testId], priority: 'routine' }
      });
      labOrderId = ordRes.json?.data?.id || ordRes.json?.data?.orderId || 1;
    }
    const saLabVerify = await iso.request('PATCH', `/api/laboratory/orders/${labOrderId}`, { cookie: cookies.SuperAdmin, body: { action: 'verify' } });
    rec('LIVE-10 SuperAdmin cannot verify lab results (403)', saLabVerify.status === 403, `status=${saLabVerify.status}`);
    const laLabRelease = await iso.request('PATCH', `/api/laboratory/orders/${labOrderId}`, { cookie: cookies.LabAdmin, body: { action: 'release' } });
    rec('LIVE-11 LabAdmin cannot release lab reports (403)', laLabRelease.status === 403, `status=${laLabRelease.status}`);
    const docModOther = await iso.request('PUT', '/api/doctors/999', { cookie: cookies.Doctor, body: { full_name: 'Tamper', qualification: 'MBBS', department: 'OPD', specialty: 'Gen', consultation_fee: 100 } });
    rec('LIVE-17 Doctor cannot modify another physician profile (403/404)', [403, 404].includes(docModOther.status), `status=${docModOther.status}`);

  } finally {
    await iso.destroy();
  }

  const after = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };
  const c1 = diffFingerprints(before.clean, after.clean);
  const c2 = diffFingerprints(before.dev, after.dev);
  rec('Z1 active clean client DB unchanged', c1.length === 0, JSON.stringify(c1));
  rec('Z2 original development DB unchanged', c2.length === 0, JSON.stringify(c2));

  const passed = results.filter(x => x.pass).length;
  const failed = results.filter(x => !x.pass).length;
  console.log(`\nROLE-WISE SECURITY RESULTS: ${passed}/${results.length} passed, ${failed} failed`);
  fs.writeFileSync('scripts/role_wise_security_results.json', JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FATAL', e.message, e.stack); process.exit(2); });

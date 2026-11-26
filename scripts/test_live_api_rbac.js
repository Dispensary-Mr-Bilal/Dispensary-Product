/**
 * Live HTTP API RBAC Acceptance Verification Suite
 * Sets up isolated test accounts in MySQL, issues real signed JWT cookies,
 * executes live HTTP requests against port 3000, and cleans up test accounts.
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const { SignJWT } = require('jose');

// Read .env.local
const env = {};
if (fs.existsSync('.env.local')) {
  fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
    const p = l.split('=');
    if (p.length >= 2) env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  });
}

const SECRET_KEY = env.JWT_SECRET || 'f4a7c8d9e2b1456a89c0123456789abcdef0123456789abcdef0123456789abcdef0';
const key = new TextEncoder().encode(SECRET_KEY);
const BASE_URL = 'http://localhost:3000';

async function createToken(payload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(key);
}

const TEST_ROLES = [
  { id: 9101, username: 'live_superadmin', email: 'live_sa@test.com', role: 'SuperAdmin', status: 'active' },
  { id: 9102, username: 'live_admin', email: 'live_adm@test.com', role: 'Admin', status: 'active' },
  { id: 9103, username: 'live_doctor', email: 'live_doc@test.com', role: 'Doctor', status: 'active' },
  { id: 9104, username: 'live_receptionist', email: 'live_rec@test.com', role: 'Receptionist', status: 'active' },
  { id: 9105, username: 'live_nurse', email: 'live_nur@test.com', role: 'Nurse', status: 'active' },
  { id: 9106, username: 'live_accountant', email: 'live_acc@test.com', role: 'Accountant', status: 'active' },
  { id: 9107, username: 'live_pharmacist', email: 'live_phm@test.com', role: 'Pharmacist', status: 'active' },
  { id: 9108, username: 'live_labtech', email: 'live_lt@test.com', role: 'LabTechnician', status: 'active' },
  { id: 9109, username: 'live_labadmin', email: 'live_la@test.com', role: 'LabAdmin', status: 'active' },
  { id: 9110, username: 'live_labverifier', email: 'live_lv@test.com', role: 'LabVerifier', status: 'active' },
  { id: 9111, username: 'live_hrmanager', email: 'live_hr@test.com', role: 'HRManager', status: 'active' },
  { id: 9112, username: 'live_cashier', email: 'live_csh@test.com', role: 'Cashier', status: 'active' },
  { id: 9113, username: 'live_inactive', email: 'live_inact@test.com', role: 'Admin', status: 'inactive' },
  { id: 9114, username: 'live_rogue', email: 'live_rogue@test.com', role: 'UnknownRogueRole', status: 'active' },
];

async function runLiveTests() {
  console.log('='.repeat(80));
  console.log('   DMS LIVE HTTP API ACCEPTANCE TEST SUITE — END-TO-END VERIFICATION');
  console.log('='.repeat(80));

  const conn = await mysql.createConnection({
    host: env.MYSQL_HOST || 'localhost',
    port: parseInt(env.MYSQL_PORT || '3306', 10),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD || '',
    database: env.MYSQL_DATABASE || 'dispensary_erp'
  });

  // 1. Provision isolated test accounts in users table
  for (const u of TEST_ROLES) {
    await conn.execute(
      `INSERT INTO users (id, username, email, password_hash, full_name, role, status, created_at, updated_at)
       VALUES (?, ?, ?, 'HASH_PLACEHOLDER', ?, ?, ?, NOW(), NOW())
       ON DUPLICATE KEY UPDATE role = VALUES(role), status = VALUES(status)`,
      [u.id, u.username, u.email, u.username, u.role, u.status]
    );
  }

  // 2. Ensure test patient exists
  const [patients] = await conn.execute('SELECT id, mrn FROM patients LIMIT 1');
  let testPatientId = patients[0]?.id;
  if (!testPatientId) {
    const uniqueMrn = `MRN-TEST-${Date.now()}`;
    const [ins] = await conn.execute(
      `INSERT INTO patients (mrn, first_name, last_name, gender, dob, phone, allergies, chronic_conditions, notes, is_active, created_at)
       VALUES (?, 'LiveTest', 'Patient', 'male', '1990-01-01', '03001234567', 'Penicillin', 'Hypertension', 'Secret Note', 1, NOW())`,
      [uniqueMrn]
    );
    testPatientId = ins.insertId;
  }

  // 3. Ensure test lab order exists
  const [labOrders] = await conn.execute('SELECT id FROM lab_orders WHERE status = "in_process" LIMIT 1');
  let testLabOrderId = labOrders[0]?.id;
  if (!testLabOrderId) {
    const [insLab] = await conn.execute(
      `INSERT INTO lab_orders (order_number, patient_id, order_date, status, total_amount, created_at)
       VALUES ('LO-TEST-999', ?, NOW(), 'in_process', 500, NOW())`,
      [testPatientId]
    );
    testLabOrderId = insLab.insertId;
  }

  console.log(`Test patient ID: ${testPatientId}, Test lab order ID: ${testLabOrderId}`);

  const liveResults = [];
  function assertLive(id, name, passed, details) {
    liveResults.push({ id, name, passed, details });
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`[${id}] ${status} - ${name}`);
    if (details) console.log(`       ↳ ${details}`);
  }

  // Helper for fetch with cookie
  async function apiFetch(endpoint, testUserObj, options = {}) {
    const headers = options.headers || {};
    if (testUserObj !== null) {
      const token = await createToken({ id: testUserObj.id, username: testUserObj.username, role: testUserObj.role });
      headers['Cookie'] = `dispensary_session=${token}`;
    }
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    });
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    return { status: res.status, data };
  }

  const uSA = TEST_ROLES.find(r => r.role === 'SuperAdmin');
  const uAdm = TEST_ROLES.find(r => r.role === 'Admin');
  const uDoc = TEST_ROLES.find(r => r.role === 'Doctor');
  const uRec = TEST_ROLES.find(r => r.role === 'Receptionist');
  const uNur = TEST_ROLES.find(r => r.role === 'Nurse');
  const uAcc = TEST_ROLES.find(r => r.role === 'Accountant');
  const uPhm = TEST_ROLES.find(r => r.role === 'Pharmacist');
  const uLt = TEST_ROLES.find(r => r.role === 'LabTechnician');
  const uLa = TEST_ROLES.find(r => r.role === 'LabAdmin');
  const uLv = TEST_ROLES.find(r => r.role === 'LabVerifier');
  const uHr = TEST_ROLES.find(r => r.role === 'HRManager');
  const uCsh = TEST_ROLES.find(r => r.role === 'Cashier');
  const uInact = TEST_ROLES.find(r => r.status === 'inactive');
  const uRogue = TEST_ROLES.find(r => r.role === 'UnknownRogueRole');

  try {
    // 1. Unauthenticated Request Guard
    const r1 = await apiFetch('/api/patients', null);
    assertLive('LIVE-01', 'Unauthenticated request denied with 401 Unauthorized', r1.status === 401, `Status: ${r1.status}`);

    // 2. Disabled Account Authentication Lockout
    const r2 = await apiFetch('/api/patients', uInact);
    assertLive('LIVE-02', 'Disabled/inactive account denied with 401 Unauthorized', r2.status === 401, `Status: ${r2.status}`);

    // 3. Unknown Rogue Role Identifier Guard
    const r3 = await apiFetch('/api/patients', uRogue);
    assertLive('LIVE-03', 'Unknown role identifier denied access with 403 Forbidden', r3.status === 403, `Status: ${r3.status}`);

    // 4. Receptionist Patient List Field Masking
    const r4 = await apiFetch('/api/patients', uRec);
    const pListRec = r4.data?.data?.patients || [];
    const recAllergiesMasked = pListRec.every(p => p.allergies === null);
    assertLive('LIVE-04', 'Receptionist patient listing allergies masked', r4.status === 200 && recAllergiesMasked, `Status: ${r4.status}, Count: ${pListRec.length}`);

    // 5. Admin Patient List Field Masking
    const r5 = await apiFetch('/api/patients', uAdm);
    const pListAdm = r5.data?.data?.patients || [];
    const admAllergiesMasked = pListAdm.every(p => p.allergies === null);
    assertLive('LIVE-05', 'Admin patient listing allergies masked', r5.status === 200 && admAllergiesMasked, `Status: ${r5.status}, Count: ${pListAdm.length}`);

    // 6. Admin Patient Detail Clinical Redaction
    const r6 = await apiFetch(`/api/patients/${testPatientId}`, uAdm);
    const admDetail = r6.data?.data;
    const admClinicalBlocked = (
      admDetail?.patient?.allergies === null &&
      admDetail?.patient?.chronic_conditions === null &&
      admDetail?.patient?.medical_history === null &&
      admDetail?.patient?.notes === null &&
      admDetail?.visits?.length === 0 &&
      admDetail?.prescriptions?.length === 0 &&
      admDetail?.labOrders?.length === 0
    );
    assertLive('LIVE-06', 'Admin patient details clinical data strictly redacted', r6.status === 200 && admClinicalBlocked, `Status: ${r6.status}, Visits: ${admDetail?.visits?.length}, Rx: ${admDetail?.prescriptions?.length}`);

    // 7. Receptionist Patient Detail Clinical Redaction
    const r7 = await apiFetch(`/api/patients/${testPatientId}`, uRec);
    const recDetail = r7.data?.data;
    const recClinicalBlocked = (
      recDetail?.patient?.allergies === null &&
      recDetail?.patient?.chronic_conditions === null &&
      recDetail?.visits?.length === 0 &&
      recDetail?.prescriptions?.length === 0
    );
    assertLive('LIVE-07', 'Receptionist patient details clinical data redacted', r7.status === 200 && recClinicalBlocked, `Status: ${r7.status}`);

    // 8. Nurse Consultation Creation Guard
    const r8 = await apiFetch('/api/consultations', uNur, {
      method: 'POST',
      body: JSON.stringify({
        patient_id: testPatientId,
        doctor_id: 1,
        chief_complaint: 'Fever and chills'
      })
    });
    assertLive('LIVE-08', 'Nurse cannot create clinical consultations (403 Forbidden)', r8.status === 403, `Status: ${r8.status}`);

    // 9. Admin Consultation Creation Guard
    const r9 = await apiFetch('/api/consultations', uAdm, {
      method: 'POST',
      body: JSON.stringify({
        patient_id: testPatientId,
        doctor_id: 1,
        chief_complaint: 'Routine checkup'
      })
    });
    assertLive('LIVE-09', 'Admin cannot create clinical consultations (403 Forbidden)', r9.status === 403, `Status: ${r9.status}`);

    // 10. SuperAdmin Lab Result Verification Guard
    const r10 = await apiFetch(`/api/laboratory/orders/${testLabOrderId}`, uSA, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'verify' })
    });
    assertLive('LIVE-10', 'SuperAdmin cannot verify laboratory results without verifier credentials (403 Forbidden)', r10.status === 403, `Status: ${r10.status}`);

    // 11. LabAdmin Lab Result Release Guard
    const r11 = await apiFetch(`/api/laboratory/orders/${testLabOrderId}`, uLa, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'release' })
    });
    assertLive('LIVE-11', 'LabAdmin cannot release lab reports without verifier credentials (403 Forbidden)', r11.status === 403, `Status: ${r11.status}`);

    // 12. Accountant Laboratory Report Isolation Guard
    const r12 = await apiFetch('/api/reports?type=laboratory', uAcc);
    assertLive('LIVE-12', 'Accountant blocked from clinical laboratory reports (403 Forbidden)', r12.status === 403, `Status: ${r12.status}`);

    // 13. Doctor Financial Report Isolation Guard
    const r13 = await apiFetch('/api/reports?type=financial', uDoc);
    assertLive('LIVE-13', 'Doctor blocked from general financial ledger reports (403 Forbidden)', r13.status === 403, `Status: ${r13.status}`);

    // 14. Doctor Master Patient Delete Guard
    const r14 = await apiFetch(`/api/patients/${testPatientId}`, uDoc, { method: 'DELETE' });
    assertLive('LIVE-14', 'Doctor cannot delete patient master records (403 Forbidden)', r14.status === 403, `Status: ${r14.status}`);

    // 15. HR Manager Privilege Escalation Guard
    const r15 = await apiFetch('/api/administration/users', uHr, {
      method: 'POST',
      body: JSON.stringify({
        username: 'rogueadmin',
        email: 'rogueadmin@example.com',
        password: 'Password123!',
        full_name: 'Rogue Admin',
        role: 'Admin'
      })
    });
    assertLive('LIVE-15', 'HR Manager cannot create Admin accounts (403 Forbidden)', r15.status === 403, `Status: ${r15.status}`);

    // 16. Admin Role Permission Matrix Modification Lock
    const r16 = await apiFetch('/api/administration/roles', uAdm, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'Admin', module: 'finance', can_view: 1 })
    });
    assertLive('LIVE-16', 'Admin cannot modify role permissions matrix (403 Forbidden)', r16.status === 403, `Status: ${r16.status}`);

    // 17. Doctor Foreign Profile Edit Lock
    const r17 = await apiFetch('/api/doctors/999', uDoc, {
      method: 'PUT',
      body: JSON.stringify({ full_name: 'Dr. Hack', consultation_fee: 500, specialty: 'General' })
    });
    assertLive('LIVE-17', 'Doctor cannot modify another physician profile (403 or 404)', [403, 404].includes(r17.status), `Status: ${r17.status}`);

    // 18. Pharmacist Prescription Modification Lock
    const r18 = await apiFetch('/api/consultations', uPhm, {
      method: 'POST',
      body: JSON.stringify({ patient_id: testPatientId, chief_complaint: 'Rx rewrite' })
    });
    assertLive('LIVE-18', 'Pharmacist cannot create or overwrite consultations (403 Forbidden)', r18.status === 403, `Status: ${r18.status}`);

  } finally {
    // Clean up test accounts, test lab orders, and test patient
    if (testLabOrderId) {
      await conn.execute('DELETE FROM lab_orders WHERE id = ?', [testLabOrderId]).catch(() => {});
    }
    if (testPatientId) {
      await conn.execute('DELETE FROM patients WHERE id = ?', [testPatientId]).catch(() => {});
    }
    const testIds = TEST_ROLES.map(r => r.id);
    await conn.execute(`DELETE FROM users WHERE id IN (${testIds.join(',')})`).catch(() => {});
    console.log('Cleaned up isolated test accounts, test patient, and test lab order.');
  }

  console.log('='.repeat(80));
  const passCount = liveResults.filter(t => t.passed).length;
  console.log(`LIVE HTTP TESTS: ${liveResults.length} | PASSED: ${passCount} | FAILED: ${liveResults.length - passCount}`);
  console.log('='.repeat(80));

  await conn.end();
  return { total: liveResults.length, passed: passCount, failed: liveResults.length - passCount, results: liveResults };
}

runLiveTests()
  .then(res => {
    fs.writeFileSync('scripts/live_api_test_results.json', JSON.stringify(res, null, 2));
    process.exit(res.failed === 0 ? 0 : 1);
  })
  .catch(err => {
    console.error('Live API test execution error:', err);
    process.exit(1);
  });

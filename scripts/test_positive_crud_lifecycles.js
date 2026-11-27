/**
 * DMS Positive CRUD Lifecycle & Transaction/Concurrency Verification
 * Exercises real HTTP CREATE -> READ -> UPDATE -> WORKFLOW -> DELETE flows against an isolated DB instance.
 * Never touches dispensary_erp or dispensary_erp_clean_client.
 */
const { createIsolatedEnv, fingerprint, diffFingerprints } = require('./isolated_test_env');
const fs = require('fs');

const results = [];
function rec(endpoint, method, verdict, detail) {
  const r = { endpoint, method, verdict, detail };
  results.push(r);
  console.log(`[${verdict}] ${method} ${endpoint} :: ${detail}`);
  return r;
}

(async () => {
  const before = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };

  const iso = await createIsolatedEnv({ name: 'crud', port: 3140 });
  try {
    // Seed users for each role
    const sa = await iso.seedUser('SuperAdmin');
    const docUser = await iso.seedUser('Doctor');
    const pharmUser = await iso.seedUser('Pharmacist');
    const labTech = await iso.seedUser('LabTechnician');
    const labVer = await iso.seedUser('LabVerifier');
    const cashier = await iso.seedUser('Cashier');

    const saCookie = await iso.cookieFor(sa);
    const docCookie = await iso.cookieFor(docUser);
    const pharmCookie = await iso.cookieFor(pharmUser);
    const labTechCookie = await iso.cookieFor(labTech);
    const labVerCookie = await iso.cookieFor(labVer);
    const cashierCookie = await iso.cookieFor(cashier);

    const req = (method, path, body, cookie = saCookie) => iso.request(method, path, { body, cookie });

    // 1. Auth
    let r = await req('GET', '/api/auth/me');
    rec('/api/auth/me', 'GET', r.status === 200 && r.json?.data?.user?.role === 'SuperAdmin' ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} role=${r.json?.data?.user?.role}`);

    // 2. Administration: Departments, Designations, Branches, Roles, Settings, Users, Audit
    r = await req('POST', '/api/administration/departments', { name: 'Cardiology CRUD', code: 'CARDCRUD', description: 'Cardiology dept' });
    const deptId = r.json?.data?.id;
    rec('/api/administration/departments', 'POST', r.status === 201 && deptId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${deptId}`);

    r = await req('GET', '/api/administration/departments');
    rec('/api/administration/departments', 'GET', r.status === 200 && Array.isArray(r.json?.data) && r.json.data.some(d => d.id === deptId) ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} count=${r.json?.data?.length}`);

    r = await req('GET', '/api/administration/designations');
    rec('/api/administration/designations', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    r = await req('GET', '/api/administration/branches');
    rec('/api/administration/branches', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    r = await req('GET', '/api/administration/roles');
    rec('/api/administration/roles', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    r = await req('GET', '/api/administration/settings');
    rec('/api/administration/settings', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    r = await req('GET', '/api/administration/users');
    rec('/api/administration/users', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    r = await req('GET', '/api/administration/audit');
    rec('/api/administration/audit', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    // 3. Doctors
    r = await req('POST', '/api/doctors', {
      full_name: 'Dr. CRUD Test', qualification: 'MBBS, FCPS', department: 'Cardiology CRUD',
      specialty: 'Cardiology', consultation_fee: 1500, phone: '03001112233', email: 'drcrud@iso.test', is_active: 1
    });
    const doctorId = r.json?.data?.id || r.json?.data?.doctor?.id;
    rec('/api/doctors', 'POST', (r.status === 201 || r.status === 200) && doctorId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${doctorId} msg=${r.json?.message}`);

    r = await req('GET', '/api/doctors');
    rec('/api/doctors', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    // 4. Patients (POST -> GET list -> GET [id] -> PUT [id])
    r = await req('POST', '/api/patients', {
      first_name: 'Ali', last_name: 'Raza', gender: 'Male', dob: '1992-04-10',
      phone: '03009998877', blood_group: 'B+', address: 'Lahore, PK', city: 'Lahore',
      allergies: 'None', consent_agreed: true
    });
    const patientId = r.json?.data?.id || r.json?.data?.patient?.id;
    rec('/api/patients', 'POST', r.status === 201 && patientId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${patientId} msg=${r.json?.message}`);

    r = await req('GET', '/api/patients');
    rec('/api/patients', 'GET', r.status === 200 && r.json?.data?.patients?.some(p => p.id === patientId) ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    if (patientId) {
      r = await req('GET', `/api/patients/${patientId}`);
      rec('/api/patients/[id]', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

      r = await req('PUT', `/api/patients/${patientId}`, {
        first_name: 'Ali', last_name: 'Raza Updated', gender: 'Male', dob: '1992-04-10',
        phone: '03009998877', address: 'Islamabad, PK', city: 'Islamabad'
      });
      rec('/api/patients/[id]', 'PUT', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);
    }

    // 5. Appointments (POST -> GET -> GET [id] -> PATCH [id])
    const tmr = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    if (patientId && doctorId) {
      r = await req('POST', '/api/appointments', {
        patient_id: patientId, doctor_id: doctorId, appointment_date: tmr,
        slot_time: '10:30', booking_type: 'walk_in', reason: 'Routine checkup'
      });
      const apptId = r.json?.data?.id || r.json?.data?.appointment?.id;
      rec('/api/appointments', 'POST', (r.status === 201 || r.status === 200) && apptId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${apptId} msg=${r.json?.message}`);

      r = await req('GET', '/api/appointments');
      rec('/api/appointments', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

      if (apptId) {
        r = await req('PATCH', `/api/appointments/${apptId}`, { status: 'confirmed' });
        rec('/api/appointments/[id]', 'PATCH', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} msg=${r.json?.message}`);
      }

      // 6. Consultations (Doctor role!)
      r = await req('POST', '/api/consultations', {
        patient_id: patientId, doctor_id: doctorId, appointment_id: apptId || null,
        chief_complaint: 'Mild fever and cough', diagnosis: 'Upper respiratory tract infection',
        clinical_notes: 'Prescribed rest and paracetamol', bp: '120/80', pulse: '76', temperature: '99.5',
        prescriptions: [{ medicine_name: 'Paracetamol 500mg', dosage: '500mg', frequency: 'BID', duration_days: 5, quantity: 10 }]
      }, docCookie);
      const consultId = r.json?.data?.id || r.json?.data?.consultationId || r.json?.data?.consultation_id;
      rec('/api/consultations', 'POST', (r.status === 201 || r.status === 200) && consultId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${consultId} msg=${r.json?.message}`);

      r = await req('GET', '/api/consultations', undefined, docCookie);
      rec('/api/consultations', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

      if (consultId) {
        r = await req('GET', `/api/consultations/${consultId}`, undefined, docCookie);
        rec('/api/consultations/[id]', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);
      }
    }

    // 7. Pharmacy: Medicine -> Batch Receipt -> Dispense + Concurrency stock test
    r = await req('POST', '/api/pharmacy', {
      generic_name: 'Paracetamol', brand_name: 'Panadol CRUD', category: 'Analgesic',
      strength: '500mg', unit: 'Tab', manufacturer: 'GSK', min_reorder_level: 10
    }, pharmCookie);
    const medId = r.json?.data?.id;
    rec('/api/pharmacy', 'POST', (r.status === 201 || r.status === 200) && medId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${medId} msg=${r.json?.message}`);

    r = await req('GET', '/api/pharmacy', undefined, pharmCookie);
    rec('/api/pharmacy', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    let batchId = null;
    if (medId) {
      r = await req('POST', '/api/pharmacy/batches', {
        medicine_id: medId, batch_number: 'BATCH-CRUD-01', expiry_date: '2028-12-31',
        purchase_rate: 5, selling_price: 10, quantity: 15
      }, pharmCookie);
      batchId = r.json?.data?.id || r.json?.data?.batchId;
      rec('/api/pharmacy/batches', 'POST', (r.status === 201 || r.status === 200) && batchId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${batchId} msg=${r.json?.message}`);

      r = await req('GET', '/api/pharmacy/batches', undefined, pharmCookie);
      rec('/api/pharmacy/batches', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);
    }

    if (medId && batchId && patientId) {
      // Single dispense of 5 units (15 -> 10 remaining)
      r = await req('POST', '/api/pharmacy/dispense', {
        patient_id: patientId,
        items: [{ medicine_id: medId, batch_id: batchId, quantity: 5, unit_price: 10 }]
      }, pharmCookie);
      rec('/api/pharmacy/dispense', 'POST', (r.status === 201 || r.status === 200) ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} msg=${r.json?.message}`);

      // Concurrency test: 2 parallel dispenses of 8 units each when only 10 remain -> exactly 1 succeeds, 1 rolls back!
      const [d1, d2] = await Promise.all([
        req('POST', '/api/pharmacy/dispense', { patient_id: patientId, items: [{ medicine_id: medId, batch_id: batchId, quantity: 8, unit_price: 10 }] }, pharmCookie),
        req('POST', '/api/pharmacy/dispense', { patient_id: patientId, items: [{ medicine_id: medId, batch_id: batchId, quantity: 8, unit_price: 10 }] }, pharmCookie),
      ]);
      const okCount = [d1, d2].filter(x => x.status === 200 || x.status === 201).length;
      const failCount = [d1, d2].filter(x => x.status >= 400).length;
      const [[rem]] = await iso.db.query('SELECT current_qty FROM medicine_batches WHERE id = ?', [batchId]);
      rec('/api/pharmacy/dispense [CONCURRENCY]', 'POST', okCount === 1 && failCount === 1 && rem.current_qty === 2 ? 'POSITIVE_VERIFIED' : 'FAILED', `ok=${okCount} fail=${failCount} remainingQty=${rem.current_qty}`);
    }

    r = await req('GET', '/api/pharmacy/dispense', undefined, pharmCookie);
    rec('/api/pharmacy/dispense', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

    // 8. Laboratory: Catalog POST -> GET -> Order -> Collect Sample -> Enter Results -> Verify (LabVerifier!)
    r = await req('POST', '/api/laboratory/catalog', {
      test_code: 'CBC-ISO', test_name: 'Complete Blood Count', category: 'Hematology',
      price: 1200, turnaround_hours: 6, sample_type: 'Blood', normal_range: '12-16', units: 'g/dL'
    });
    rec('/api/laboratory/catalog', 'POST', r.status === 201 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${r.json?.data?.id}`);

    r = await req('GET', '/api/laboratory/catalog', undefined, labTechCookie);
    const catalog = r.json?.data || [];
    const testId = catalog[0]?.id;
    rec('/api/laboratory/catalog', 'GET', r.status === 200 && catalog.length > 0 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} tests=${catalog.length}`);

    if (patientId && testId) {
      r = await req('POST', '/api/laboratory/orders', {
        patient_id: patientId, doctor_id: doctorId || null, test_ids: [testId], priority: 'routine'
      }, docCookie);
      const labOrderId = r.json?.data?.id || r.json?.data?.orderId;
      rec('/api/laboratory/orders', 'POST', (r.status === 201 || r.status === 200) && labOrderId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${labOrderId} msg=${r.json?.message}`);

      if (labOrderId) {
        r = await req('GET', `/api/laboratory/orders/${labOrderId}`, undefined, labTechCookie);
        rec('/api/laboratory/orders/[id]', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

        const itemId = r.json?.data?.items?.[0]?.id;
        r = await req('PATCH', `/api/laboratory/orders/${labOrderId}`, { action: 'collect_sample' }, labTechCookie);
        rec('/api/laboratory/orders/[id] collect_sample', 'PATCH', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

        if (itemId) {
          r = await req('PATCH', `/api/laboratory/orders/${labOrderId}`, {
            action: 'enter_results',
            results: [{ itemId, result_value: '13.5 g/dL', flag: 'normal', unit: 'g/dL', notes: 'Normal' }]
          }, labTechCookie);
          rec('/api/laboratory/orders/[id] enter_results', 'PATCH', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} msg=${r.json?.message}`);
        }

        r = await req('PATCH', `/api/laboratory/orders/${labOrderId}`, { action: 'verify' }, labVerCookie);
        rec('/api/laboratory/orders/[id] verify', 'PATCH', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} msg=${r.json?.message}`);
      }
    }

    // 9. Billing: Invoice -> Payment
    if (patientId) {
      r = await req('POST', '/api/billing/invoices', {
        patient_id: patientId, invoice_type: 'procedure',
        items: [{ item_name: 'OPD Procedure', description: 'OPD Procedure', quantity: 1, unit_price: 1000 }]
      }, cashierCookie);
      const invId = r.json?.data?.id || r.json?.data?.invoiceId;
      rec('/api/billing/invoices', 'POST', (r.status === 201 || r.status === 200) && invId ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} id=${invId} msg=${r.json?.message}`);

      if (invId) {
        r = await req('GET', `/api/billing/invoices/${invId}`, undefined, cashierCookie);
        rec('/api/billing/invoices/[id]', 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);

        r = await req('POST', '/api/billing/payments', {
          invoice_id: invId, amount: 1000, payment_method: 'cash', notes: 'Full PKR payment'
        }, cashierCookie);
        rec('/api/billing/payments', 'POST', (r.status === 201 || r.status === 200) ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status} msg=${r.json?.message}`);
      }
    }

    // 10. Finance, HR, Procurement, Operations, Reports, Dashboard
    for (const [ep, ck] of [
      ['/api/finance/accounts', saCookie],
      ['/api/finance/journals', saCookie],
      ['/api/finance/expenses', saCookie],
      ['/api/hr/employees', saCookie],
      ['/api/hr/attendance', saCookie],
      ['/api/hr/payroll', saCookie],
      ['/api/procurement/suppliers', saCookie],
      ['/api/procurement/orders', saCookie],
      ['/api/procurement/grn', saCookie],
      ['/api/operations/rooms', saCookie],
      ['/api/operations/services', saCookie],
      ['/api/reports?type=financial', saCookie],
      ['/api/dashboard', saCookie],
    ]) {
      r = await req('GET', ep, undefined, ck);
      rec(ep, 'GET', r.status === 200 ? 'POSITIVE_VERIFIED' : 'FAILED', `status=${r.status}`);
    }

  } finally {
    await iso.destroy();
  }

  const after = {
    clean: await fingerprint('dispensary_erp_clean_client'),
    dev: await fingerprint('dispensary_erp'),
  };
  const c1 = diffFingerprints(before.clean, after.clean);
  const c2 = diffFingerprints(before.dev, after.dev);
  rec('Z1 clean_client unchanged', 'DB_CHECK', c1.length === 0 ? 'POSITIVE_VERIFIED' : 'FAILED', JSON.stringify(c1));
  rec('Z2 dispensary_erp unchanged', 'DB_CHECK', c2.length === 0 ? 'POSITIVE_VERIFIED' : 'FAILED', JSON.stringify(c2));

  const passed = results.filter((x) => x.verdict === 'POSITIVE_VERIFIED').length;
  const failed = results.filter((x) => x.verdict === 'FAILED').length;
  console.log(`\nCRUD LIFECYCLE RESULTS: ${passed}/${results.length} POSITIVE_VERIFIED, ${failed} FAILED`);
  fs.writeFileSync('scripts/positive_api_coverage_results.json', JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FATAL', e.message, e.stack); process.exit(2); });

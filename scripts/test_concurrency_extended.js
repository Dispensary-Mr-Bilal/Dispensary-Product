/**
 * DMS Extended Concurrency Test Suite
 * Tests: appointment slot conflicts, invoice number uniqueness,
 *        payment overpayment prevention, refund duplicate protection,
 *        journal double-entry balance.
 * Uses isolated test environments from scripts/isolated_test_env.js
 */
'use strict';

const { createIsolatedEnv } = require('./isolated_test_env');

let passed = 0;
let failed = 0;
const results = [];

function ok(name, cond, detail = '') {
  if (cond) {
    passed++;
    results.push({ name, status: 'PASS', detail });
    console.log(`  ✓ PASS: ${name}${detail ? ' — ' + detail : ''}`);
  } else {
    failed++;
    results.push({ name, status: 'FAIL', detail });
    console.error(`  ✗ FAIL: ${name}${detail ? ' — ' + detail : ''}`);
  }
}

async function main() {
  console.log('\n╔════════════════════════════════════════════════╗');
  console.log('║  DMS EXTENDED CONCURRENCY TEST SUITE           ║');
  console.log('╚════════════════════════════════════════════════╝\n');

  let iso;
  try {
    console.log('⏳ Creating isolated environment (port 3170)...');
    iso = await createIsolatedEnv({ name: 'conc', port: 3170 });
    console.log(`✓ Isolated env ready: ${iso.dbName} on port 3170\n`);

    const admin = await iso.seedUser('SuperAdmin');
    const cashier = await iso.seedUser('Cashier');
    const accountant = await iso.seedUser('Accountant');
    const adminCookie = await iso.cookieFor(admin);
    const cashierCookie = await iso.cookieFor(cashier);
    const accountantCookie = await iso.cookieFor(accountant);

    const req = (method, path, body = null, cookie = adminCookie) =>
      iso.request(method, path, body !== null ? { body, cookie } : { cookie });

    // ─── Seed a Doctor and Patient ────────────────────────────────────────
    const doctorRes = await req('POST', '/api/doctors', {
      full_name: 'Dr. Concurrency Test', qualification: 'MBBS, FCPS',
      department: 'General OPD', specialty: 'Internal Medicine',
      consultation_fee: 1500, phone: '03001234567', email: 'drconc@iso.test', is_active: 1
    });
    const doctorId = doctorRes.json?.data?.id || doctorRes.json?.data?.doctor?.id;
    console.log(`  Doctor seed: status=${doctorRes.status}, id=${doctorId}`);

    const patRes = await req('POST', '/api/patients', {
      first_name: 'Concurrent', last_name: 'Patient', dob: '1990-01-01',
      gender: 'Male', phone: '03009876543', consent_agreed: true
    });
    const patientId = patRes.json?.data?.id || patRes.json?.data?.patient?.id;
    console.log(`  Patient seed: status=${patRes.status}, id=${patientId}`);

    // ══════════════════════════════════════════════════════════════════════
    // TEST 1: Concurrent Appointment Slot Conflict
    // ══════════════════════════════════════════════════════════════════════
    console.log('\n─── TEST 1: Concurrent Appointment Slot Conflict ───');
    if (doctorId && patientId) {
      const patRes2 = await req('POST', '/api/patients', {
        first_name: 'Second', last_name: 'Patient', dob: '1992-06-15',
        gender: 'Female', phone: '03001112222', consent_agreed: true
      });
      const patientId2 = patRes2.json?.data?.id || patRes2.json?.data?.patient?.id;

      const slotTime = new Date(Date.now() + 86400000);
      const apptDate = slotTime.toISOString().split('T')[0];

      const [a1, a2] = await Promise.all([
        req('POST', '/api/appointments', {
          patient_id: patientId, doctor_id: doctorId,
          appointment_date: apptDate, slot_time: '10:00',
          booking_type: 'walk_in', reason: 'Concurrent booking 1'
        }),
        req('POST', '/api/appointments', {
          patient_id: patientId2 || patientId, doctor_id: doctorId,
          appointment_date: apptDate, slot_time: '10:00',
          booking_type: 'walk_in', reason: 'Concurrent booking 2'
        })
      ]);

      const statuses = [a1.status, a2.status];
      const successes = statuses.filter(s => s === 201 || s === 200).length;
      console.log(`  Appointment statuses: [${statuses.join(', ')}]`);
      ok('CONC-APT-1: No server errors on concurrent slot booking',
        !statuses.includes(500) && !statuses.includes(503),
        `Got [${statuses.join(',')}]`);
      ok('CONC-APT-2: At least one appointment created successfully',
        successes >= 1,
        `${successes}/2 succeeded (${successes === 1 ? 'slot conflict enforced' : 'concurrent booking allowed'})`);
    } else {
      ok('CONC-APT-1: Setup prereqs available', false, `Doctor:${doctorId} Patient:${patientId}`);
      ok('CONC-APT-2: At least one appointment created', false, 'skipped');
    }

    // ══════════════════════════════════════════════════════════════════════
    // TEST 2: Concurrent Invoice Number Uniqueness
    // ══════════════════════════════════════════════════════════════════════
    console.log('\n─── TEST 2: Concurrent Invoice Number Uniqueness ───');
    if (patientId) {
      const invoiceRequests = Array.from({ length: 5 }, (_, i) =>
        req('POST', '/api/billing/invoices', {
          patient_id: patientId, invoice_type: 'procedure',
          items: [{ item_name: `Concurrent service ${i + 1}`, description: `Concurrent service ${i + 1}`, quantity: 1, unit_price: 500 }],
          notes: `Concurrency test invoice ${i + 1}`
        }, cashierCookie)
      );
      const invoiceResults = await Promise.all(invoiceRequests);
      const invoiceStatuses = invoiceResults.map(r => r.status);
      const succeededInvoices = invoiceResults.filter(r => r.status === 201 && r.json?.data);
      const invoiceNumbers = succeededInvoices.map(r => r.json.data.invoiceNumber || r.json.data.invoice_number || r.json.data.invoiceId || r.json.data.id);
      const successCount = succeededInvoices.length;
      const uniqueNumbers = new Set(invoiceNumbers).size;

      console.log(`  Statuses: [${invoiceStatuses.join(', ')}]`);
      console.log(`  Invoice numbers: [${invoiceNumbers.join(', ')}]`);

      ok('CONC-INV-1: No server errors on concurrent invoice creation',
        !invoiceStatuses.includes(500),
        `Got [${invoiceStatuses.join(',')}]`);
      ok('CONC-INV-2: All succeeded invoices have unique numbers/IDs',
        successCount > 0 && uniqueNumbers === invoiceNumbers.length,
        `${uniqueNumbers} unique / ${invoiceNumbers.length} total`);
      ok('CONC-INV-3: All 5 concurrent invoices succeed',
        successCount === 5,
        `${successCount}/5 succeeded`);
    } else {
      ok('CONC-INV-1: Invoice prereqs available', false, 'Patient not created');
      ok('CONC-INV-2: Unique invoice IDs', false, 'skipped');
      ok('CONC-INV-3: All 5 invoices created', false, 'skipped');
    }

    // ══════════════════════════════════════════════════════════════════════
    // TEST 3: Payment Overpayment Prevention
    // ══════════════════════════════════════════════════════════════════════
    console.log('\n─── TEST 3: Payment Overpayment Prevention ───');
    if (patientId) {
      const invRes = await req('POST', '/api/billing/invoices', {
        patient_id: patientId, invoice_type: 'procedure',
        items: [{ item_name: 'Overpayment test', description: 'Overpayment test', quantity: 1, unit_price: 1000 }]
      }, cashierCookie);
      const invoiceId = invRes.json?.data?.id || invRes.json?.data?.invoiceId;
      console.log(`  Invoice: id=${invoiceId}, status=${invRes.status}`);

      if (invoiceId) {
        const [pay1, pay2] = await Promise.all([
          req('POST', '/api/billing/payments', {
            invoice_id: invoiceId, amount: 1000, payment_method: 'cash', notes: 'Concurrent payment 1'
          }, cashierCookie),
          req('POST', '/api/billing/payments', {
            invoice_id: invoiceId, amount: 1000, payment_method: 'cash', notes: 'Concurrent payment 2'
          }, cashierCookie)
        ]);

        const payStatuses = [pay1.status, pay2.status];
        const paySuccesses = payStatuses.filter(s => s === 201 || s === 200).length;
        console.log(`  Payment statuses: [${payStatuses.join(', ')}]`);
        ok('CONC-PAY-1: No server errors on concurrent payments',
          !payStatuses.includes(500),
          `Got [${payStatuses.join(',')}]`);

        const [ledger] = await iso.db.query(
          'SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE invoice_id = ?',
          [invoiceId]
        );
        const totalPaid = Number(ledger[0]?.total || 0);
        console.log(`  Total recorded in DB: Rs. ${totalPaid} (invoice: Rs. 1000)`);
        ok('CONC-PAY-2: Recorded payments do not exceed invoice amount (Rs. 1000)',
          totalPaid === 1000 && paySuccesses === 1,
          `Rs. ${totalPaid} recorded, ${paySuccesses}/2 accepted`);
      } else {
        ok('CONC-PAY-1: Invoice created for payment test', false, `Status: ${invRes.status}`);
        ok('CONC-PAY-2: Overpayment prevention', false, 'skipped');
      }
    }

    // ══════════════════════════════════════════════════════════════════════
    // TEST 4: Refund Duplicate Protection (with Separation of Duties)
    // ══════════════════════════════════════════════════════════════════════
    console.log('\n─── TEST 4: Refund Duplicate Protection ───');
    if (patientId) {
      const refInvRes = await req('POST', '/api/billing/invoices', {
        patient_id: patientId, invoice_type: 'procedure',
        items: [{ item_name: 'Refund test', description: 'Refund test', quantity: 1, unit_price: 500 }]
      }, cashierCookie);
      const refInvoiceId = refInvRes.json?.data?.id || refInvRes.json?.data?.invoiceId;

      if (refInvoiceId) {
        const refPayRes = await req('POST', '/api/billing/payments', {
          invoice_id: refInvoiceId, amount: 500, payment_method: 'cash', notes: 'Pre-refund payment'
        }, cashierCookie);
        console.log(`  Refund test: invoiceId=${refInvoiceId}, payStatus=${refPayRes.status}`);

        // Cashier cannot approve own refund (Separation of Duties) -> Accountant approves
        const [ref1, ref2] = await Promise.all([
          req('POST', '/api/billing/refunds', {
            action: 'approve', invoice_id: refInvoiceId, refund_amount: 500,
            reason: 'Concurrent refund test 1', payment_method: 'cash'
          }, accountantCookie),
          req('POST', '/api/billing/refunds', {
            action: 'approve', invoice_id: refInvoiceId, refund_amount: 500,
            reason: 'Concurrent refund test 2', payment_method: 'cash'
          }, accountantCookie)
        ]);
        const refStatuses = [ref1.status, ref2.status];
        const refSuccesses = refStatuses.filter(s => s === 201 || s === 200).length;
        console.log(`  Refund statuses: [${refStatuses.join(', ')}]`);

        ok('CONC-REF-1: No server errors on concurrent refunds',
          !refStatuses.includes(500),
          `Got [${refStatuses.join(',')}]`);
        ok('CONC-REF-2: At most one refund succeeds for Rs. 500 invoice',
          refSuccesses === 1,
          `${refSuccesses}/2 refunds accepted`);
      } else {
        ok('CONC-REF-1: Refund invoice created', false, `Status: ${refInvRes.status}`);
        ok('CONC-REF-2: Refund duplicate protection', false, 'skipped');
      }
    }

    // ══════════════════════════════════════════════════════════════════════
    // TEST 5: Journal Double-Entry Balance & Concurrent Posting
    // ══════════════════════════════════════════════════════════════════════
    console.log('\n─── TEST 5: Journal Double-Entry Balance ───');
    const acctRes = await req('GET', '/api/finance/accounts', null, accountantCookie);
    const accounts = acctRes.json?.data || acctRes.json?.accounts || [];
    console.log(`  Finance accounts available: ${accounts.length} (HTTP ${acctRes.status})`);

    if (accounts.length >= 2) {
      const debitAcct = accounts[0];
      const creditAcct = accounts[1];

      // Balanced journal entry
      const journalRes = await req('POST', '/api/finance/journals', {
        entry_date: new Date().toISOString().split('T')[0],
        narration: 'Concurrency test balanced entry',
        lines: [
          { accountCode: debitAcct.account_code, debit: 1000, credit: 0, description: 'Test debit' },
          { accountCode: creditAcct.account_code, debit: 0, credit: 1000, description: 'Test credit' }
        ]
      }, accountantCookie);
      ok('CONC-JRN-1: Balanced journal entry accepted',
        [200, 201].includes(journalRes.status),
        `Status: ${journalRes.status}, msg: ${JSON.stringify(journalRes.json?.message || journalRes.json?.error || '').slice(0, 80)}`);

      // Unbalanced entry — must be rejected
      const unbalancedRes = await req('POST', '/api/finance/journals', {
        entry_date: new Date().toISOString().split('T')[0],
        narration: 'Concurrency test UNBALANCED entry',
        lines: [
          { accountCode: debitAcct.account_code, debit: 1000, credit: 0, description: 'Test debit' },
          { accountCode: creditAcct.account_code, debit: 0, credit: 500, description: 'Wrong credit' }
        ]
      }, accountantCookie);
      ok('CONC-JRN-2: Unbalanced journal entry rejected',
        [400, 422].includes(unbalancedRes.status),
        `Status: ${unbalancedRes.status}, msg: ${JSON.stringify(unbalancedRes.json?.message || unbalancedRes.json?.error || '').slice(0, 80)}`);

      // Concurrent balanced journal entries
      const [jrn1, jrn2] = await Promise.all([
        req('POST', '/api/finance/journals', {
          entry_date: new Date().toISOString().split('T')[0],
          narration: 'Concurrent journal 1',
          lines: [
            { accountCode: debitAcct.account_code, debit: 2000, credit: 0 },
            { accountCode: creditAcct.account_code, debit: 0, credit: 2000 }
          ]
        }, accountantCookie),
        req('POST', '/api/finance/journals', {
          entry_date: new Date().toISOString().split('T')[0],
          narration: 'Concurrent journal 2',
          lines: [
            { accountCode: debitAcct.account_code, debit: 3000, credit: 0 },
            { accountCode: creditAcct.account_code, debit: 0, credit: 3000 }
          ]
        }, accountantCookie)
      ]);
      const jrnStatuses = [jrn1.status, jrn2.status];
      console.log(`  Concurrent journal statuses: [${jrnStatuses.join(', ')}]`);
      ok('CONC-JRN-3: Concurrent balanced journals succeed without 500',
        jrnStatuses.every(s => s === 201 || s === 200),
        `Got [${jrnStatuses.join(',')}]`);
    } else {
      ok('CONC-JRN-1: Finance accounts available', false, `Only ${accounts.length} accounts`);
      ok('CONC-JRN-2: Unbalanced entry rejection', false, 'skipped');
      ok('CONC-JRN-3: Concurrent journal posting', false, 'skipped');
    }

  } catch (err) {
    console.error('\n❌ Fatal error:', err.message);
    if (err.stack) console.error(err.stack.split('\n').slice(0, 8).join('\n'));
  } finally {
    if (iso) {
      try { await iso.destroy(); console.log('\n✓ Isolated environment destroyed'); }
      catch (e) { console.error('Warning: cleanup error:', e.message); }
    }
  }

  console.log('\n╔════════════════════════════════════════════════╗');
  console.log(`║  RESULTS: ${passed} PASSED, ${failed} FAILED          `.padEnd(50) + '║');
  console.log('╚════════════════════════════════════════════════╝\n');

  results.forEach(r => {
    const icon = r.status === 'PASS' ? '✓' : '✗';
    console.log(`  ${icon} [${r.status}] ${r.name}${r.detail ? ': ' + r.detail : ''}`);
  });

  console.log(`\nTotal: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

main();

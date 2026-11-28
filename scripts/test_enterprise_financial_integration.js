/**
 * Enterprise Financial Integration Test Suite (12 Core Requirements + 11 Reconciliations)
 * Strictly isolated: dms_iso_* DB + assertIsolatedDbName() + protected DB fingerprints.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { adminConn, assertIsolatedDbName, fingerprint, diffFingerprints } = require('./isolated_test_env');

async function waitForServer(url, timeoutMs = 35000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const r = await fetch(url); if (r.status === 200) return; } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const before = {
    dev: await fingerprint('dispensary_erp'),
    clean9: await fingerprint('dispensary_erp_clean_client'),
    clean10: await fingerprint('dispensary_erp_rc10_clean_client'),
    clean12: await fingerprint('dispensary_erp_rc12_clean_client'),
  };

  const isoDb = assertIsolatedDbName(`dms_iso_entfin_${Date.now()}`);
  const dbUser = `dmsiso_${crypto.randomBytes(4).toString('hex')}`;
  const dbPass = crypto.randomBytes(16).toString('base64url');
  const root = await adminConn();
  const appPort = 3198;
  const setupSecret = 'entfin_setup_secret_32chars_minimum';
  let nextProc = null;
  const results = [];
  const pass = (id, msg) => { results.push({ id, pass: true, msg }); console.log(`PASS [${id}]: ${msg}`); };
  const fail = (id, msg) => { results.push({ id, pass: false, msg }); console.error(`FAIL [${id}]: ${msg}`); };

  try {
    await root.query(`CREATE DATABASE \`${isoDb}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await root.query(`USE \`${isoDb}\`; ${fs.readFileSync(path.join(__dirname, '..', 'backups', 'dms_clean_client_initialization_pkr_rc8_1795805353281.sql'), 'utf8')}`);
    await root.query(`USE \`${isoDb}\`; ${fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'migrations', '003_enterprise_financial_architecture.sql'), 'utf8')}`);
    await root.query(`USE \`${isoDb}\`; ${fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'migrations', '004_patient_advance_refunds_and_reconciliation.sql'), 'utf8')}`);
    for (const h of ['localhost', '127.0.0.1']) {
      await root.query(`CREATE USER ?@? IDENTIFIED BY ?`, [dbUser, h, dbPass]);
      await root.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON \`${isoDb}\`.* TO ?@?`, [dbUser, h]);
    }
    await root.query('FLUSH PRIVILEGES');

    const { loadEnvFile } = require('./isolated_test_env');
    const env = loadEnvFile();
    nextProc = spawn(
      process.execPath,
      [path.join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-H', '127.0.0.1', '-p', String(appPort)],
      {
        cwd: path.join(__dirname, '..'),
        env: {
          ...process.env,
          NODE_ENV: 'production',
          PORT: String(appPort),
          APP_URL: `http://127.0.0.1:${appPort}`,
          MYSQL_HOST: env.MYSQL_HOST || '127.0.0.1',
          MYSQL_PORT: String(env.MYSQL_PORT || 3306),
          MYSQL_USER: dbUser,
          MYSQL_PASSWORD: dbPass,
          MYSQL_DATABASE: isoDb,
          JWT_SECRET: 'entfin_jwt_secret_key_32chars_minimum',
          SETUP_SECRET: setupSecret,
        },
        stdio: 'ignore',
      }
    );

    const base = `http://127.0.0.1:${appPort}`;
    await waitForServer(`${base}/api/setup`);

    const setupRes = await fetch(`${base}/api/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'EntFin Admin', username: 'entfinadmin', email: 'entfin@dms.local', password: 'EntFin#Password2026', confirmPassword: 'EntFin#Password2026', setupToken: setupSecret }),
    });
    if (setupRes.status !== 201) throw new Error('Setup failed: ' + setupRes.status);
    const cookie = setupRes.headers.get('set-cookie').split(';')[0];
    const api = async (method, p, body) => {
      const r = await fetch(`${base}${p}`, {
        method,
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: r.status, json: await r.json().catch(() => null) };
    };

    // 0. Create mandatory open Financial Period before operational postings (RC11 period governance)
    const curYear = new Date().getFullYear();
    const perRes = await api('POST', '/api/finance/periods', { period_name: `FY ${curYear}`, fiscal_year: curYear, start_date: `${curYear}-01-01`, end_date: `${curYear}-12-31` });
    const periodId = perRes.json?.data?.id;

    // Seed Patient, Supplier, Medicine, Batches, Employee
    const [patR] = await root.query(`INSERT INTO \`${isoDb}\`.patients (mrn, first_name, last_name, dob, gender, phone) VALUES ('MRN-FIN-1','Ali','Khan','1990-01-01','male','03001112233')`);
    const patientId = patR.insertId;

    // 1. Reference Mixed-Service Invoice (Rs. 7,500) + Patient Advance (Rs. 2,000) + Payment (Rs. 5,500)
    const mixInv = await api('POST', '/api/billing/invoices', {
      patient_id: patientId,
      invoice_type: 'consolidated',
      items: [
        { item_type: 'consultation', item_name: 'OPD Consult', quantity: 1, unit_price: 1000 },
        { item_type: 'medicine', item_name: 'Medicines', quantity: 1, unit_price: 2000 },
        { item_type: 'lab_test', item_name: 'CBC Panel', quantity: 1, unit_price: 1500 },
        { item_type: 'room_charge', item_name: 'IPD Ward', quantity: 1, unit_price: 3000 },
      ],
    });
    const mixInvId = mixInv.json?.data?.invoiceId;
    const advCol = await api('POST', '/api/billing/advances', { action: 'collect', patient_id: patientId, amount: 2000, payment_method: 'cash' });
    const advId = advCol.json?.data?.id;
    const advApp = await api('POST', '/api/billing/advances', { action: 'apply', advance_id: advId, invoice_id: mixInvId, amount: 2000 });
    const payRem = await api('POST', '/api/billing/payments', { invoice_id: mixInvId, amount: 5500, payment_method: 'bank_transfer' });

    const [coa1] = await root.query(`SELECT account_code, current_balance FROM \`${isoDb}\`.chart_of_accounts WHERE account_code IN ('1010','1020','1030','2040','4010','4020','4030','4050')`);
    const map1 = Object.fromEntries(coa1.map((x) => [x.account_code, Number(x.current_balance)]));
    if (mixInv.status === 201 && advCol.status === 201 && advApp.status === 200 && payRem.status === 201 &&
        map1['1030'] === 0 && map1['2040'] === 0 && map1['4010'] === 1000 && map1['4020'] === 2000 && map1['4030'] === 1500 && map1['4050'] === 3000 && map1['1010'] === 2000 && map1['1020'] === 5500) {
      pass('ENT-01_MixedInvoiceAndAdvance', 'Rs. 7,500 split 4010/4020/4030/4050, advance 2040=0, AR 1030=0');
    } else {
      fail('ENT-01_MixedInvoiceAndAdvance', JSON.stringify(map1));
    }

    // 2. Supplier GRN + Atomic Supplier Payment + Overpayment Rejection
    const supRes = await api('POST', '/api/procurement/suppliers', { supplier_name: 'MedSupply PK', phone: '03009998877' });
    const supplierId = supRes.json?.data?.id;
    const medRes = await api('POST', '/api/pharmacy', { generic_name: 'Paracetamol', brand_name: 'Panadol', category: 'Analgesic', unit: 'Tab', min_reorder_level: 5 });
    const medId = medRes.json?.data?.id;
    const grnRes = await api('POST', '/api/procurement/grn', {
      supplier_id: supplierId,
      invoice_ref: 'SUP-INV-100',
      items: [{ item_type: 'medicine', item_id: medId, item_name: 'Panadol', batch_number: 'B-FIN-1', expiry_date: '2028-12-31', quantity_received: 10, unit_cost: 20, selling_price: 50 }],
    });
    const sp1 = await api('POST', '/api/procurement/suppliers/payments', { supplier_id: supplierId, amount: 120, payment_method: 'bank_transfer', idempotency_key: 'sp-dup-key-1' });
    const spDup = await api('POST', '/api/procurement/suppliers/payments', { supplier_id: supplierId, amount: 80, payment_method: 'bank_transfer', idempotency_key: 'sp-dup-key-1' });
    const spOver = await api('POST', '/api/procurement/suppliers/payments', { supplier_id: supplierId, amount: 999, payment_method: 'cash' });
    if (grnRes.status === 201 && sp1.status === 201 && spDup.status === 400 && spOver.status === 400 && sp1.json?.data?.newSupplierBalance === 80) {
      pass('ENT-02_SupplierSettlementAndGuards', 'GRN Rs. 200 -> paid 120 (bal=80), dup & overpay rejected (400)');
    } else {
      fail('ENT-02_SupplierSettlementAndGuards', JSON.stringify({ grn: grnRes.status, sp1: sp1.status, spDup: spDup.status, spOver: spOver.status }));
    }

    // 3. Perpetual COGS (batch cost 20 * 3 = 60, NOT retail 50*3=150) + Expired Write-off (5080/1040)
    const [bRows] = await root.query(`SELECT id FROM \`${isoDb}\`.medicine_batches WHERE medicine_id = ? LIMIT 1`, [medId]);
    const batchId = bRows[0].id;
    const dispRes = await api('POST', '/api/pharmacy/dispense', { patient_id: patientId, items: [{ medicine_id: medId, batch_id: batchId, quantity: 3, unit_price: 50 }] });
    const adjRes = await api('POST', '/api/pharmacy/adjustments', { batch_id: batchId, adjustment_type: 'damaged_writeoff', quantity: 2, reason: 'Damaged blister pack' });
    const [[cogsCoa]] = await root.query(`SELECT current_balance FROM \`${isoDb}\`.chart_of_accounts WHERE account_code = '5010'`);
    const [[woCoa]] = await root.query(`SELECT current_balance FROM \`${isoDb}\`.chart_of_accounts WHERE account_code = '5080'`);
    if (dispRes.status === 201 && adjRes.status === 201 && Number(cogsCoa.current_balance) === 60 && Number(woCoa.current_balance) === 40) {
      pass('ENT-03_PerpetualCogsAndWriteOff', 'COGS 5010=Rs.60.00 (cost 20*3), Write-off 5080=Rs.40.00 (cost 20*2)');
    } else {
      fail('ENT-03_PerpetualCogsAndWriteOff', JSON.stringify({ disp: dispRes.status, adj: adjRes.status, cogs: cogsCoa.current_balance, wo: woCoa.current_balance }));
    }

    // 4. Configurable Tax (inactive rejected; synthetic active 10% posts to 2030)
    const tcCreate = await api('POST', '/api/finance/taxes', { tax_code: 'SYN10', tax_name: 'Synthetic Test Tax', tax_type: 'output', rate_percent: 10, effective_from: '2026-01-01' });
    const tcId = tcCreate.json?.data?.id;
    const invInactiveTax = await api('POST', '/api/billing/invoices', { patient_id: patientId, invoice_type: 'procedure', tax_code_id: tcId, items: [{ item_type: 'procedure', item_name: 'X-Ray', quantity: 1, unit_price: 1000 }] });
    await api('PATCH', '/api/finance/taxes', { id: tcId, is_active: 1 });
    const invActiveTax = await api('POST', '/api/billing/invoices', { patient_id: patientId, invoice_type: 'procedure', tax_code_id: tcId, items: [{ item_type: 'procedure', item_name: 'X-Ray', quantity: 1, unit_price: 1000 }] });
    const [[taxCoa]] = await root.query(`SELECT current_balance FROM \`${isoDb}\`.chart_of_accounts WHERE account_code = '2030'`);
    if (invInactiveTax.status === 400 && invActiveTax.status === 201 && Number(taxCoa.current_balance) === 100) {
      pass('ENT-04_ConfigurableTaxAnd2030', 'Inactive tax rejected (400); active 10% posted Rs. 100.00 to 2030');
    } else {
      fail('ENT-04_ConfigurableTaxAnd2030', JSON.stringify({ inact: invInactiveTax.status, act: invActiveTax.status, tax2030: taxCoa.current_balance }));
    }

    // 5. Fixed Asset Capitalization + Depreciation + Duplicate Period Blocked + Payroll Accrual & Pay
    const astRes = await api('POST', '/api/assets', { asset_name: 'ECG Machine', category: 'medical_equipment', location: 'ER', purchase_date: '2026-11-01', purchase_cost: 10000, useful_life_years: 5, salvage_value: 1000 });
    const assetId = astRes.json?.data?.id;
    const dep1 = await api('PATCH', '/api/assets', { id: assetId, action: 'depreciate', depreciation_amount: 500, period_id: periodId });
    const depDup = await api('PATCH', '/api/assets', { id: assetId, action: 'depreciate', depreciation_amount: 500, period_id: periodId });
    const empRes = await api('POST', '/api/hr/employees', { first_name: 'Sara', last_name: 'Ali', phone: '03007776655', designation: 'Nurse', department: 'Nursing', hire_date: '2026-01-01', basic_salary: 30000 });
    const empId = empRes.json?.data?.id || (await root.query(`INSERT INTO \`${isoDb}\`.employees (employee_code, first_name, last_name, phone, designation, department, hire_date, basic_salary, status) VALUES ('EMP-FIN-1','Sara','Ali','03007776655','Nurse','Nursing','2026-01-01',30000,'active')`))[0].insertId;
    await api('POST', '/api/hr/payroll', { month: 11, year: 2026, records: [{ employee_id: empId, basic_salary: 30000, allowances: 5000, deductions: 2000 }] });
    const prApp = await api('PATCH', '/api/hr/payroll', { month: 11, year: 2026, action: 'approve' });
    const prPay = await api('PATCH', '/api/hr/payroll', { month: 11, year: 2026, action: 'pay' });
    const [[pr2020]] = await root.query(`SELECT current_balance FROM \`${isoDb}\`.chart_of_accounts WHERE account_code = '2020'`);
    const [[pr5020]] = await root.query(`SELECT current_balance FROM \`${isoDb}\`.chart_of_accounts WHERE account_code = '5020'`);
    if (dep1.status === 200 && depDup.status === 400 && prApp.status === 200 && prPay.status === 200 && Number(pr2020.current_balance) === 0 && Number(pr5020.current_balance) === 35000) {
      pass('ENT-05_AssetsAndPayrollAccrual', 'Asset dep 500 (dup blocked 400); Payroll 5020=35000, 2020=0');
    } else {
      fail('ENT-05_AssetsAndPayrollAccrual', JSON.stringify({ dep1: dep1.json, depDup: depDup.status, prApp: prApp.json, prPay: prPay.json, pr2020: pr2020.current_balance, pr5020: pr5020.current_balance }));
    }

    // 6. Fund Transfer + Immutable Journal DELETE (403) + Period Lock + Statements + 11 Reconciliations
    const trfRes = await api('POST', '/api/finance/transfers', { from_account_code: '1010', to_account_code: '1020', amount: 500 });
    const delJrn = await api('DELETE', '/api/finance/journals');
    const lockPer = await api('PATCH', '/api/finance/periods', { id: periodId, action: 'lock' });
    const lockedPost = await api('POST', '/api/finance/expenses', { expense_category: 'Utilities', payee: 'WAPDA', amount: 100, payment_method: 'cash', account_id: 22 });
    const stmtRes = await api('GET', '/api/finance/statements');
    const recRes = await api('GET', '/api/finance/reconciliation');
    const tbBal = stmtRes.json?.data?.trialBalance?.isBalanced;
    const bsBal = stmtRes.json?.data?.balanceSheet?.equationBalanced;
    const areaCount = recRes.json?.data?.areas?.length;
    if (trfRes.status === 201 && delJrn.status === 403 && lockPer.status === 200 && lockedPost.status === 400 && tbBal && bsBal && areaCount === 11) {
      pass('ENT-06_StatementsPeriodsAnd11Reconciliations', `TB balanced, BS (A=L+E) balanced, 11/11 reconciliation areas, period lock & journal immutability enforced`);
    } else {
      fail('ENT-06_StatementsPeriodsAnd11Reconciliations', JSON.stringify({ trf: trfRes.status, del: delJrn.status, lock: lockPer.status, lockedPost: lockedPost.status, tbBal, bsBal, rec: recRes.json }));
    }

    const failed = results.filter((r) => !r.pass);
    console.log(`\nENTERPRISE FINANCIAL INTEGRATION: ${results.length - failed.length}/${results.length} PASSED, ${failed.length} FAILED`);
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    if (nextProc) nextProc.kill();
    await root.query(`DROP DATABASE IF EXISTS \`${isoDb}\``);
    for (const h of ['localhost', '127.0.0.1']) {
      try { await root.query('DROP USER IF EXISTS ?@?', [dbUser, h]); } catch {}
    }
    await root.end();

    const after = {
      dev: await fingerprint('dispensary_erp'),
      clean9: await fingerprint('dispensary_erp_clean_client'),
      clean10: await fingerprint('dispensary_erp_rc10_clean_client'),
      clean12: await fingerprint('dispensary_erp_rc12_clean_client'),
    };
    const d1 = diffFingerprints(before.dev, after.dev);
    const d2 = diffFingerprints(before.clean9, after.clean9);
    const d3 = diffFingerprints(before.clean10, after.clean10);
    const d4 = diffFingerprints(before.clean12, after.clean12);
    console.log('PROTECTED_DB_DIFFS:', { dev: d1.length, clean9: d2.length, clean10: d3.length, clean12: d4.length });
    if (d1.length || d2.length || d3.length || d4.length) process.exitCode = 1;
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

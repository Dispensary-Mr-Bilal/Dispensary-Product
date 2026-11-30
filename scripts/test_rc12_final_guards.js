// RC12 Final Guards Verification (isolated dms_iso_* only; clean RC12 artifact restored fresh)
// Verifies: protected-DB safeguards include rc12, clean RC12 baseline has no fake records,
// reconciliation N/A approval + tax activation require authorized roles and leave audit evidence.
const path = require('path');
const { createIsolatedEnv, adminConn, fingerprint, diffFingerprints, assertIsolatedDbName, PROTECTED_DBS } = require(path.join(__dirname, 'isolated_test_env'));

(async () => {
  const results = [];
  const rec = (id, pass, detail) => { results.push({ id, pass: Boolean(pass) }); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${detail}`); };
  const before = {
    dev: await fingerprint('dispensary_erp'),
    clean9: await fingerprint('dispensary_erp_clean_client'),
    clean10: await fingerprint('dispensary_erp_rc10_clean_client'),
    clean12: await fingerprint('dispensary_erp_rc12_clean_client'),
  };

  // G1: safeguards
  let guardThrows = false;
  try { assertIsolatedDbName('dispensary_erp_rc12_clean_client'); } catch { guardThrows = true; }
  rec('G1-PROTECTED-LIST', PROTECTED_DBS.includes('dispensary_erp_rc12_clean_client') && guardThrows, `protected=${JSON.stringify(PROTECTED_DBS)}, assertIsolatedDbName(rc12) throws=${guardThrows}`);

  // G2: clean RC12 DB baseline (read-only SELECTs as root)
  const root = await adminConn();
  const [tables] = await root.query(`SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA='dispensary_erp_rc12_clean_client' AND TABLE_TYPE='BASE TABLE'`);
  const populated = {};
  let total = 0;
  for (const { t } of tables) {
    const [[r]] = await root.query(`SELECT COUNT(*) AS c FROM \`dispensary_erp_rc12_clean_client\`.\`${t}\``);
    if (r.c > 0) { populated[t] = r.c; total += r.c; }
  }
  const [[act]] = await root.query(`SELECT COUNT(*) AS c FROM dispensary_erp_rc12_clean_client.tax_codes WHERE is_active=1`);
  const [[usr]] = await root.query(`SELECT COUNT(*) AS c FROM dispensary_erp_rc12_clean_client.users`);
  const [[je]] = await root.query(`SELECT COUNT(*) AS c FROM dispensary_erp_rc12_clean_client.journal_entries`);
  const [[nz]] = await root.query(`SELECT COUNT(*) AS c FROM dispensary_erp_rc12_clean_client.chart_of_accounts WHERE current_balance <> 0`);
  const baselinePopulated = { ...populated };
  delete baselinePopulated.audit_logs;
  const baselineTotal = total - (populated.audit_logs || 0);
  rec('G2-CLEAN-BASELINE', tables.length === 75 && Object.keys(baselinePopulated).length === 5 && baselineTotal === 458 && act.c === 0 && usr.c === 0 && je.c === 0 && nz.c === 0,
    `tables=${tables.length}, populatedBaselineTables=${Object.keys(baselinePopulated).length} ${JSON.stringify(baselinePopulated)}, baselineRows=${baselineTotal}, auditLogs=${populated.audit_logs || 0}, users=${usr.c}, journals=${je.c}, activeTax=${act.c}, nonZeroCOA=${nz.c}`);
  await root.end();

  // G3+: authorization & audit evidence in isolated DB restored from the RC12 artifact
  const iso = await createIsolatedEnv({ name: 'rc12guards', port: 3199 + 40, useRc12Artifact: true });
  try {
    rec('G3-ISO-PRIVILEGES', iso.evidence.allDenied === true && iso.dbName.startsWith('dms_iso_'), `db=${iso.dbName}, allDenied=${iso.evidence.allDenied}`);
    const base = `http://localhost:${iso.port}`;
    const j = async (method, p, cookie, body) => {
      const r = await fetch(`${base}${p}`, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
      let json = null; try { json = await r.json(); } catch {}
      return { status: r.status, json, headers: r.headers };
    };
    const ck = (r) => { const m = (r.headers.get('set-cookie') || '').match(/([^=;\s]+)=([^;]+)/); return m ? `${m[1]}=${m[2]}` : ''; };
    const setup = await j('POST', '/api/setup', null, { fullName: 'RC12 Guard Admin', username: 'rc12guard', email: 'rc12guard@dms.local', password: 'GuardPass!2026', confirmPassword: 'GuardPass!2026', setupToken: iso.setupSecret });
    const admin = ck({ headers: setup.headers });
    const mk = async (username, role) => {
      const c = await j('POST', '/api/administration/users', admin, { username, email: `${username}@dms.local`, password: 'UserPass!2026', full_name: `${role} U`, role, branch_id: 1 });
      const l = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'UserPass!2026' }) });
      return { created: c.status, cookie: ck(l) };
    };
    const acct = await mk('g12acct', 'Accountant');
    const cash = await mk('g12cash', 'Cashier');
    const aud = await mk('g12aud', 'Auditor');
    rec('G4-SETUP-USERS', setup.status === 201 && acct.created === 201 && cash.created === 201 && aud.created === 201, `setup=${setup.status}, acct=${acct.created}, cash=${cash.created}, aud=${aud.created}`);

    const na = { account_code: '1050', area_name: 'General Consumables', reason: 'Accountant confirmed consumables are expensed at purchase (test evidence)' };
    const noAuth = await j('PUT', '/api/finance/reconciliation', null, na);
    const cashPut = await j('PUT', '/api/finance/reconciliation', cash.cookie, na);
    const audPut = await j('PUT', '/api/finance/reconciliation', aud.cookie, na);
    rec('G5-RECON-NA-AUTHZ', noAuth.status === 401 && cashPut.status === 403 && audPut.status === 403, `anon=${noAuth.status}, cashier=${cashPut.status}, auditor=${audPut.status}`);

    const noReason = await j('PUT', '/api/finance/reconciliation', acct.cookie, { account_code: '1050', area_name: 'General Consumables' });
    const shortReason = await j('PUT', '/api/finance/reconciliation', acct.cookie, { account_code: '1050', reason: 'no' });
    const [[cntMid]] = await iso.db.query(`SELECT COUNT(*) AS c FROM reconciliation_approvals`);
    rec('G6-RECON-NA-REASON', noReason.status === 400 && shortReason.status === 400 && cntMid.c === 0, `noReason=${noReason.status}, short=${shortReason.status}, rows=${cntMid.c}`);

    const g0 = await j('GET', '/api/finance/reconciliation', acct.cookie);
    const ok = await j('PUT', '/api/finance/reconciliation', acct.cookie, na);
    const g1 = await j('GET', '/api/finance/reconciliation', acct.cookie);
    const [apr] = await iso.db.query(`SELECT ra.account_code, ra.status, ra.reason, ra.is_active, u.username FROM reconciliation_approvals ra JOIN users u ON u.id = ra.approved_by`);
    const [aud1] = await iso.db.query(`SELECT user_name, action FROM audit_logs WHERE action = 'RECONCILIATION_NA_APPROVED'`);
    const a4 = (g1.json?.data?.areas || []).find((a) => a.accountCode === '1050');
    rec('G7-RECON-NA-APPROVED-AUDITED', ok.status === 200 && g0.json.data.statusCounts.notConfigured === 1 && g1.json.data.statusCounts.approvedNotApplicable === 1 && a4?.status === 'APPROVED_NOT_APPLICABLE' && g1.json.data.allReconciled === false && apr.length === 1 && apr[0].username === 'g12acct' && aud1.length === 1 && aud1[0].user_name === 'g12acct',
      `counts0=${JSON.stringify(g0.json?.data?.statusCounts)}, counts1=${JSON.stringify(g1.json?.data?.statusCounts)}, allReconciled=${g1.json?.data?.allReconciled}, approvedBy=${apr[0]?.username}, audit=${aud1.length}`);

    const cashRevoke = await j('PUT', '/api/finance/reconciliation', cash.cookie, { account_code: '1050', revoke: true });
    const rev = await j('PUT', '/api/finance/reconciliation', acct.cookie, { account_code: '1050', revoke: true });
    const g2 = await j('GET', '/api/finance/reconciliation', acct.cookie);
    const [aud2] = await iso.db.query(`SELECT user_name FROM audit_logs WHERE action = 'RECONCILIATION_NA_REVOKED'`);
    rec('G8-RECON-NA-REVOKE', cashRevoke.status === 403 && rev.status === 200 && g2.json.data.statusCounts.notConfigured === 1 && g2.json.data.statusCounts.approvedNotApplicable === 0 && aud2.length === 1, `cashierRevoke=${cashRevoke.status}, revoke=${rev.status}, counts=${JSON.stringify(g2.json?.data?.statusCounts)}, audit=${aud2.length}`);

    const tax = { tax_code: 'G12T', tax_name: 'Guard Tax', tax_type: 'output', rate_percent: 5, effective_from: '2026-11-01' };
    const tCash = await j('POST', '/api/finance/taxes', cash.cookie, tax);
    const tAud = await j('POST', '/api/finance/taxes', aud.cookie, tax);
    const tAcct = await j('POST', '/api/finance/taxes', acct.cookie, tax);
    const taxId = tAcct.json?.data?.id;
    const [[tInactive]] = await iso.db.query(`SELECT is_active FROM tax_codes WHERE id = ?`, [taxId]);
    const actCash = await j('PATCH', '/api/finance/taxes', cash.cookie, { id: taxId, is_active: 1 });
    const actAud = await j('PATCH', '/api/finance/taxes', aud.cookie, { id: taxId, is_active: 1 });
    const [[stillInactive]] = await iso.db.query(`SELECT is_active FROM tax_codes WHERE id = ?`, [taxId]);
    const actAcct = await j('PATCH', '/api/finance/taxes', acct.cookie, { id: taxId, is_active: 1 });
    const [[nowActive]] = await iso.db.query(`SELECT is_active FROM tax_codes WHERE id = ?`, [taxId]);
    const [taxAudit] = await iso.db.query(`SELECT user_name FROM audit_logs WHERE action = 'TAX_CODE_ACTIVATED'`);
    rec('G9-TAX-ACTIVATION-AUTHZ', tCash.status === 403 && tAud.status === 403 && tAcct.status === 201 && tInactive.is_active === 0 && actCash.status === 403 && actAud.status === 403 && stillInactive.is_active === 0 && actAcct.status === 200 && nowActive.is_active === 1 && taxAudit.length === 1 && taxAudit[0].user_name === 'g12acct',
      `create(c/a/acct)=${tCash.status}/${tAud.status}/${tAcct.status}, createdInactive=${tInactive.is_active === 0}, activate(c/a/acct)=${actCash.status}/${actAud.status}/${actAcct.status}, audit=${taxAudit.length}`);

    // Inactive tax cannot be used on an invoice (server-side)
    const [pat] = await iso.db.query(`INSERT INTO patients (mrn, first_name, last_name, dob, gender, phone) VALUES ('MRN-G12','Guard','Patient','1990-01-01','male','03000000012')`);
    await j('PATCH', '/api/finance/taxes', acct.cookie, { id: taxId, is_active: 0 });
    const per = await j('POST', '/api/finance/periods', acct.cookie, { period_name: 'FY2026-G12', fiscal_year: '2026', start_date: '2026-01-01', end_date: '2026-12-31' });
    const inv = await j('POST', '/api/billing/invoices', acct.cookie, { patient_id: pat.insertId, invoice_type: 'consultation', tax_code_id: taxId, items: [{ item_type: 'consultation', item_name: 'OPD', quantity: 1, unit_price: 1000 }] });
    const [[taxLiab]] = await iso.db.query(`SELECT current_balance FROM chart_of_accounts WHERE account_code='2030'`);
    rec('G10-INACTIVE-TAX-REJECTED', per.status === 201 && (inv.status === 400 || Number(taxLiab.current_balance) === 0), `period=${per.status}, invoiceWithInactiveTax=${inv.status}, 2030=${taxLiab.current_balance}`);
  } finally {
    await iso.destroy();
  }

  const after = {
    dev: await fingerprint('dispensary_erp'),
    clean9: await fingerprint('dispensary_erp_clean_client'),
    clean10: await fingerprint('dispensary_erp_rc10_clean_client'),
    clean12: await fingerprint('dispensary_erp_rc12_clean_client'),
  };
  const d = Object.fromEntries(Object.keys(before).map((k) => [k, diffFingerprints(before[k], after[k]).length]));
  rec('G11-PROTECTED-DB-UNCHANGED', Object.values(d).every((v) => v === 0), JSON.stringify(d));
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nRC12_FINAL_GUARDS: ${results.length - failed}/${results.length} PASSED, ${failed} FAILED`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });

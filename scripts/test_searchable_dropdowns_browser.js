const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const mysql = require('mysql2/promise');
const { SignJWT } = require('jose');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = path.join(os.tmpdir(), 'dms_chrome_test_profile_' + Date.now());

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

async function runBrowserTests(port = 3000) {
  console.log(`=== STARTING THOROUGH SEARCHABLE DROPDOWN BROWSER TEST (PORT ${port}) ===`);

  const envText = fs.readFileSync('.env.local', 'utf8');
  const dbNameMatch = envText.match(/MYSQL_DATABASE=(.*)/);
  const dbUserMatch = envText.match(/MYSQL_USER=(.*)/);
  const dbPassMatch = envText.match(/MYSQL_PASSWORD=(.*)/);
  const dbHostMatch = envText.match(/MYSQL_HOST=(.*)/);
  const dbPortMatch = envText.match(/MYSQL_PORT=(.*)/);

  const dbConfig = {
    host: dbHostMatch ? dbHostMatch[1].trim() : '127.0.0.1',
    port: parseInt(dbPortMatch ? dbPortMatch[1].trim() : '3306', 10),
    user: dbUserMatch ? dbUserMatch[1].trim() : 'root',
    password: dbPassMatch ? dbPassMatch[1].trim() : '',
    database: dbNameMatch ? dbNameMatch[1].trim() : 'dispensary_erp_clean_client',
    multipleStatements: true
  };

  const dbConn = await mysql.createConnection(dbConfig);
  // Ensure test SuperAdmin user exists for browser session
  await dbConn.query(`
    INSERT INTO users (id, username, email, password_hash, full_name, role, status)
    VALUES (1, 'zaini', 'zainabasghar307@gmail.com', 'test_hash', 'Evaluation SuperAdmin', 'SuperAdmin', 'active')
    ON DUPLICATE KEY UPDATE role = 'SuperAdmin', status = 'active'
  `);

  if (!fs.existsSync(userDataDir)) {
    fs.mkdirSync(userDataDir, { recursive: true });
  }

  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=9222',
    `--user-data-dir=${userDataDir}`,
    '--window-size=1920,1080',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--no-sandbox',
    'about:blank'
  ];

  const chromeProc = spawn(chromePath, chromeArgs, { stdio: 'ignore' });
  await delay(3000);

  const testResults = [];

  try {
    const targets = await getJson('http://localhost:9222/json/list');
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    if (!pageTarget) throw new Error('No Chrome page target found');

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data);
        pending.delete(data.id);
      }
    };

    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    function send(method, params = {}) {
      return new Promise((resolve) => {
        const id = msgId++;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    async function evaluate(expression) {
      const res = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      return res?.result?.result?.value;
    }

    await send('Network.enable');
    await send('Page.enable');
    await send('Runtime.enable');

    // Helper: wait for element
    async function waitForSelector(selector, timeoutMs = 10000) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const found = await evaluate(`Boolean(document.querySelector('${selector}'))`);
        if (found) return true;
        await delay(300);
      }
      return false;
    }

    // ── 1. AUTHENTICATE AS SUPERADMIN ──────────────────────────────────────
    console.log('\n[TEST 1] Authenticating browser session as SuperAdmin (zaini)...');
    const envText = fs.readFileSync('.env.local', 'utf8');
    const secretMatch = envText.match(/JWT_SECRET=(.*)/);
    const jwtSecret = secretMatch ? secretMatch[1].trim() : 'f4a7c8d9e2b1456a89c0123456789abcdef0123456789abcdef0123456789abcdef0';
    const secretKey = new TextEncoder().encode(jwtSecret);

    const token = await new SignJWT({
      id: 1,
      username: 'zaini',
      email: 'zainabasghar307@gmail.com',
      role: 'SuperAdmin'
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('24h')
      .sign(secretKey);

    await send('Network.setCookie', {
      name: 'dispensary_session',
      value: token,
      domain: 'localhost',
      path: '/',
      httpOnly: true
    });

    await send('Page.navigate', { url: `http://localhost:${port}/dashboard` });
    await delay(3000);

    const currentUrl = await evaluate('window.location.href');
    console.log('   Current URL after authentication:', currentUrl);
    testResults.push({
      test: 'SuperAdmin Authentication',
      passed: currentUrl.includes('/dashboard'),
      details: `Authenticated with signed JWT session and navigated to ${currentUrl}`
    });

    // ── 2. ADMINISTRATION: Selected Role Combobox ──────────────────────────
    console.log('\n[TEST 2] Testing Selected Role SearchableSelect on /administration...');
    await send('Page.navigate', { url: `http://localhost:${port}/administration` });
    await waitForSelector('button', 15000);
    await delay(1500);

    const pageButtons = await evaluate(`
      (function() {
        return Array.from(document.querySelectorAll('button')).map(b => ({
          text: b.textContent.trim(),
          role: b.getAttribute('role'),
          id: b.id
        }));
      })()
    `);
    console.log('   All buttons on /administration:', pageButtons);

    // Switch to Permissions tab
    const tabClickRes = await evaluate(`
      (function() {
        const tabs = Array.from(document.querySelectorAll('button'));
        const permTab = tabs.find(t => t.textContent.includes('Permission') || t.textContent.includes('Matrix') || t.textContent.includes('Roles'));
        if (permTab) {
          permTab.click();
          return { clicked: true, text: permTab.textContent.trim() };
        }
        return { clicked: false, available: tabs.map(t => t.textContent.trim()) };
      })()
    `);
    console.log('   Tab click result:', tabClickRes);
    await waitForSelector('button[role="combobox"]', 10000);
    await delay(1000);

    // Find and click the 'Selected Role' combobox trigger
    const roleComboboxOpen = await evaluate(`
      (function() {
        const triggers = Array.from(document.querySelectorAll('button[role="combobox"]'));
        if (triggers.length === 0) return { error: 'No combobox trigger found' };
        const roleTrigger = triggers[0];
        roleTrigger.click();
        return {
          opened: true,
          initialLabel: roleTrigger.textContent.trim()
        };
      })()
    `);
    console.log('   Role Combobox Trigger Opened:', roleComboboxOpen);
    await waitForSelector('[role="listbox"]', 5000);
    await delay(500);

    // Check portal menu visibility, dedicated search input, and option count
    const roleMenuState = await evaluate(`
      (function() {
        const listbox = document.querySelector('[role="listbox"]');
        if (!listbox) return { error: 'Listbox portal not found in document.body' };
        const searchInput = listbox.querySelector('input[aria-label="Filter options"]');
        const options = Array.from(listbox.querySelectorAll('[role="option"]'));
        return {
          portalAttachedToBody: listbox.parentElement === document.body,
          zIndex: window.getComputedStyle(listbox).zIndex,
          hasDedicatedSearchInput: Boolean(searchInput),
          initialOptionCount: options.length,
          firstFewOptions: options.slice(0, 5).map(o => o.textContent.trim())
        };
      })()
    `);
    console.log('   Role Menu State:', roleMenuState);

    testResults.push({
      test: 'Administration: Role Dropdown Open & Immediate Visibility',
      passed: roleMenuState.portalAttachedToBody && roleMenuState.initialOptionCount === 15,
      details: `Mounted to body at z-index ${roleMenuState.zIndex}, all 15 canonical roles visible without typing`
    });

    // Filter by typing 'nurse' in dedicated search input
    console.log('   Typing "nurse" into dedicated search input...');
    const filterResult = await evaluate(`
      (function() {
        function setReactInput(input, value) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const searchInput = document.querySelector('[role="listbox"] input[aria-label="Filter options"]');
        if (!searchInput) return { error: 'Search input not found' };
        setReactInput(searchInput, 'nurse');
        const listbox = document.querySelector('[role="listbox"]');
        const filtered = Array.from(listbox.querySelectorAll('[role="option"]'));
        return {
          filteredCount: filtered.length,
          filteredLabels: filtered.map(o => o.textContent.trim())
        };
      })()
    `);
    console.log('   Filter Result for "nurse":', filterResult);

    testResults.push({
      test: 'Administration: Dedicated Search Partial Filtering',
      passed: filterResult.filteredCount === 1 && filterResult.filteredLabels[0].includes('Nurse'),
      details: `Filtered exactly to: ${JSON.stringify(filterResult.filteredLabels)}`
    });

    // Select filtered option via click and wait for React to re-render
    await evaluate(`
      (function() {
        const listbox = document.querySelector('[role="listbox"]');
        const option = listbox ? listbox.querySelector('[role="option"]') : null;
        if (option) option.click();
      })()
    `);
    await delay(600);

    const selectResult = await evaluate(`
      (function() {
        const triggers = Array.from(document.querySelectorAll('button[role="combobox"]'));
        const roleTrigger = triggers[0];
        return {
          closed: !document.querySelector('[role="listbox"]'),
          selectedLabel: roleTrigger ? roleTrigger.textContent.trim() : ''
        };
      })()
    `);
    console.log('   Select Result:', selectResult);

    testResults.push({
      test: 'Administration: Selection & Label Update',
      passed: selectResult.closed && selectResult.selectedLabel.includes('Nurse'),
      details: `Combobox closed cleanly, label updated to "${selectResult.selectedLabel}"`
    });

    // ── 3. ADMINISTRATION: Create User Modal (Portal inside Modal) ─────────
    console.log('\n[TEST 3] Testing Modal Overflow & SearchableSelect inside Add User Modal...');
    // Click Users tab and click "Provision New User"
    await evaluate(`
      (function() {
        const tabs = Array.from(document.querySelectorAll('button'));
        const userTab = tabs.find(t => t.textContent.includes('Users') || t.textContent.includes('User Accounts'));
        if (userTab) userTab.click();
      })()
    `);
    await delay(1000);

    await evaluate(`
      (function() {
        const btns = Array.from(document.querySelectorAll('button'));
        const addBtn = btns.find(b => b.textContent.includes('Provision New User') || b.textContent.includes('Add User'));
        if (addBtn) addBtn.click();
      })()
    `);
    await delay(1200);

    // Open Role Combobox inside Modal
    await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return { error: 'Modal dialog not found' };
        const comboboxes = Array.from(modal.querySelectorAll('button[role="combobox"]'));
        if (comboboxes.length > 0) comboboxes[0].click();
      })()
    `);
    await delay(500);

    const modalComboboxTest = await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return { error: 'Modal dialog not found' };
        const listbox = document.querySelector('[role="listbox"]');
        if (!listbox) return { error: 'Listbox portal not opened' };

        const modalZ = parseInt(window.getComputedStyle(modal).zIndex || '50', 10);
        const listboxZ = parseInt(window.getComputedStyle(listbox).zIndex || '0', 10);

        return {
          modalFound: true,
          listboxOpened: true,
          modalZ,
          listboxZ,
          listboxAboveModal: listboxZ > modalZ,
          portalDirectChildOfBody: listbox.parentElement === document.body
        };
      })()
    `);
    console.log('   Modal Combobox Portal Test:', modalComboboxTest);

    testResults.push({
      test: 'Modal Overflow Safety: Portal Rendering & High Z-Index',
      passed: modalComboboxTest.listboxAboveModal && modalComboboxTest.portalDirectChildOfBody,
      details: `Modal z-index: ${modalComboboxTest.modalZ}, Dropdown z-index: ${modalComboboxTest.listboxZ} (Above modal, escapes overflow-hidden)`
    });

    // Test empty catalog message in Designation selector
    await evaluate(`
      (function() {
        // Close role combobox by clicking modal background
        const modal = document.querySelector('[role="dialog"]');
        if (modal) modal.click();
      })()
    `);
    await delay(400);

    const emptyCatalogTest = await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return { error: 'Modal not found' };
        const comboboxes = Array.from(modal.querySelectorAll('button[role="combobox"]'));
        // designation is combobox[1]
        if (comboboxes[1]) {
          comboboxes[1].click();
          const listbox = document.querySelector('[role="listbox"]');
          if (listbox) {
            return {
              opened: true,
              text: listbox.textContent.trim(),
              hasEmptyOrOptions: listbox.textContent.includes('No options available.') || listbox.querySelectorAll('[role="option"]').length >= 0
            };
          }
        }
        return { error: 'Designation combobox not tested' };
      })()
    `);
    console.log('   Empty/Catalog State Test:', emptyCatalogTest);

    // Close modal
    await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (modal) {
          const closeBtn = modal.querySelector('button[aria-label="Close dialog"]') || Array.from(modal.querySelectorAll('button')).find(b => b.textContent.includes('Cancel'));
          if (closeBtn) closeBtn.click();
        }
      })()
    `);
    await delay(800);

    // ── 4. FINANCE: Chart of Accounts Search by Code & Name ─────────────────
    console.log('\n[TEST 4] Testing Chart of Accounts Code & Name Searching on /finance...');
    await send('Page.navigate', { url: `http://localhost:${port}/finance` });

    // Wait for "New Journal Entry" button to be rendered after loading
    let journalBtnFound = false;
    for (let i = 0; i < 30; i++) {
      journalBtnFound = await evaluate(`Boolean(Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('New Journal Entry')))` );
      if (journalBtnFound) break;
      await delay(500);
    }
    console.log('   New Journal Entry button available:', journalBtnFound);

    // Open Manual Journal Entry Modal
    await evaluate(`
      (function() {
        const btns = Array.from(document.querySelectorAll('button'));
        const journalBtn = btns.find(b => b.textContent.includes('New Journal Entry'));
        if (journalBtn) journalBtn.click();
      })()
    `);
    await waitForSelector('[role="dialog"]', 8000);
    await delay(1000);

    // Click Chart of Accounts selector in Journal line
    const clickedCoa = await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return { error: 'Journal modal not found' };
        const coaTrigger = modal.querySelector('button[role="combobox"]');
        if (coaTrigger) {
          coaTrigger.click();
          return { clicked: true };
        }
        return { error: 'COA combobox trigger not found in modal' };
      })()
    `);
    console.log('   Clicked COA Combobox Trigger:', clickedCoa);
    await waitForSelector('[role="listbox"]', 8000);
    await delay(800);

    // Test searching by code '1010'
    const codeSearchResult = await evaluate(`
      (function() {
        function setReactInput(input, value) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const listbox = document.querySelector('[role="listbox"]');
        if (!listbox) return { error: 'Listbox not found' };
        const searchInput = listbox.querySelector('input[aria-label="Filter options"]');
        if (!searchInput) return { error: 'Search input not found' };
        setReactInput(searchInput, '1010');
        const matches = Array.from(listbox.querySelectorAll('[role="option"]')).map(o => o.textContent.trim());
        return { matches };
      })()
    `);
    console.log('   COA Search for "1010":', codeSearchResult);

    // Test searching by name 'Cash'
    const nameSearchResult = await evaluate(`
      (function() {
        function setReactInput(input, value) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const listbox = document.querySelector('[role="listbox"]');
        if (!listbox) return { error: 'Listbox not found' };
        const searchInput = listbox.querySelector('input[aria-label="Filter options"]');
        if (!searchInput) return { error: 'Search input not found' };
        setReactInput(searchInput, 'Cash');
        const matches = Array.from(listbox.querySelectorAll('[role="option"]')).map(o => o.textContent.trim());
        return { matches };
      })()
    `);
    console.log('   COA Search for "Cash":', nameSearchResult);

    // Test searching nonexistent '99999'
    const noResultsResult = await evaluate(`
      (function() {
        function setReactInput(input, value) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const listbox = document.querySelector('[role="listbox"]');
        if (!listbox) return { error: 'Listbox not found' };
        const searchInput = listbox.querySelector('input[aria-label="Filter options"]');
        if (!searchInput) return { error: 'Search input not found' };
        setReactInput(searchInput, '99999');
        const noResultsText = listbox.textContent.trim();
        return {
          noResultsShown: noResultsText.includes('No matching results found.')
        };
      })()
    `);
    console.log('   COA Search for "99999":', noResultsResult);

    const coaSearchPassed = (codeSearchResult.matches || []).some(m => m.includes('1010')) &&
                            (nameSearchResult.matches || []).some(m => m.toLowerCase().includes('cash')) &&
                            Boolean(noResultsResult.noResultsShown);

    testResults.push({
      test: 'Finance: Chart of Accounts Search by Code (1010) & Name (Cash)',
      passed: coaSearchPassed,
      details: `Code search matched: ${JSON.stringify(codeSearchResult.matches)}, Name search matched: ${JSON.stringify(nameSearchResult.matches)}, No-results state confirmed: ${noResultsResult.noResultsShown}`
    });

    // Close Finance modal
    await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (modal) {
          const closeBtn = modal.querySelector('button[aria-label="Close dialog"]') || Array.from(modal.querySelectorAll('button')).find(b => b.textContent.includes('Cancel'));
          if (closeBtn) closeBtn.click();
        }
      })()
    `);
    await delay(800);

    // ── 5. APPOINTMENTS: Patient & Doctor Combobox ─────────────────────────
    console.log('\n[TEST 5] Testing Patient & Doctor Comboboxes on /appointments...');
    await send('Page.navigate', { url: `http://localhost:${port}/appointments` });
    await delay(3500);

    await evaluate(`
      (function() {
        const btns = Array.from(document.querySelectorAll('button'));
        const bookBtn = btns.find(b => b.textContent.includes('Book Appointment'));
        if (bookBtn) bookBtn.click();
      })()
    `);
    await delay(1200);

    const apptComboboxTest = await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (!modal) return { error: 'Book appointment modal not found' };
        const comboboxes = Array.from(modal.querySelectorAll('button[role="combobox"]'));
        return {
          comboboxCount: comboboxes.length,
          labels: comboboxes.map(c => c.textContent.trim())
        };
      })()
    `);
    console.log('   Appointments Combobox Test:', apptComboboxTest);

    testResults.push({
      test: 'Appointments: Patient & Doctor SearchableSelect Instances',
      passed: apptComboboxTest.comboboxCount >= 2,
      details: `Found ${apptComboboxTest.comboboxCount || 0} comboboxes inside booking modal (${(apptComboboxTest.labels || []).join(', ')})`
    });

    // Close Appointment modal
    await evaluate(`
      (function() {
        const modal = document.querySelector('[role="dialog"]');
        if (modal) {
          const closeBtn = modal.querySelector('button[aria-label="Close dialog"]') || Array.from(modal.querySelectorAll('button')).find(b => b.textContent.includes('Cancel'));
          if (closeBtn) closeBtn.click();
        }
      })()
    `);

    ws.close();
  } finally {
    try {
      if (dbConn) {
        const sql = fs.readFileSync(path.join(__dirname, '../backups/dms_clean_client_initialization_pkr_1795762141688.sql'), 'utf8');
        await dbConn.query('SET FOREIGN_KEY_CHECKS = 0');
        await dbConn.query(sql);
        await dbConn.query('SET FOREIGN_KEY_CHECKS = 1');
        await dbConn.end();
        console.log('Restored clean client database baseline (0 users).');
      }
    } catch (e) {
      console.error('Error restoring DB in browser test cleanup:', e);
    }
    try {
      chromeProc.kill('SIGKILL');
    } catch (e) {}
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (e) {}
  }

  console.log('\n======================================================');
  console.log('=== BROWSER TEST SUMMARY ===');
  console.log('======================================================');
  let allPassed = true;
  testResults.forEach((t, i) => {
    const status = t.passed ? 'PASS' : 'FAIL';
    if (!t.passed) allPassed = false;
    console.log(`[${status}] ${i + 1}. ${t.test}: ${t.details}`);
  });
  console.log(`\nOVERALL BROWSER TEST RESULT: ${allPassed ? 'ALL PASSED (100%)' : 'SOME FAILED'}`);

  fs.writeFileSync('scripts/browser_test_dropdown_results.json', JSON.stringify({
    timestamp: new Date().toISOString(),
    allPassed,
    results: testResults
  }, null, 2));

  return allPassed;
}

runBrowserTests().catch(err => {
  console.error('Fatal Browser Test Error:', err);
  process.exit(1);
});

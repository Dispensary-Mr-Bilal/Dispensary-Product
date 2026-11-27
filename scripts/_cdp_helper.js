// Minimal CDP helper: own headless Chrome (isolated profile), no shared browser.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execSync } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => { try { resolve(JSON.parse(b)); } catch (e) { reject(e); } }); }).on('error', reject);
  });
}

async function launchChrome(debugPort = 9333) {
  const dir = path.join(os.tmpdir(), 'dms_cdp_profile_' + Date.now());
  fs.mkdirSync(dir, { recursive: true });
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${dir}`, '--window-size=1440,900', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--no-sandbox', 'about:blank'], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 30 && !targets; i++) { await delay(500); try { targets = await getJson(`http://127.0.0.1:${debugPort}/json/list`); } catch (_) {} }
  if (!targets) throw new Error('chrome did not start');
  const t = targets.find((x) => x.type === 'page') || targets[0];
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 1; const pending = new Map(); const listeners = [];
  ws.onmessage = (ev) => {
    const d = JSON.parse(ev.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    else if (d.method) listeners.forEach((l) => l(d));
  };
  const send = (method, params = {}) => new Promise((resolve) => { const i = id++; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) return { __error: (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description) || r.result.exceptionDetails.text };
    return r.result && r.result.result && r.result.result.value;
  };
  await send('Network.enable'); await send('Page.enable'); await send('Runtime.enable');
  const api = {
    send, evaluate, delay, listeners,
    onEvent: (fn) => listeners.push(fn),
    viewport: (w, h, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }),
    goto: async (url, waitSel, timeout = 90000) => {
      await send('Page.navigate', { url });
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        await delay(250);
        const ok = await evaluate(waitSel ? `Boolean(document.querySelector(${JSON.stringify(waitSel)}))` : `document.readyState==='complete'`);
        if (ok === true) return true;
      }
      return false;
    },
    waitFor: async (expr, timeout = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { if ((await evaluate(expr)) === true) return true; await delay(100); } return false; },
    setCookie: (name, value, port) => send('Network.setCookie', { name, value, domain: 'localhost', path: '/', httpOnly: true }),
    screenshot: async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); return file; },
    clickXY: async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, buttons: type === 'mousePressed' ? 1 : 0 }); },
    key: async (key, code, vk) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: code || key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); },
    type: (text) => send('Input.insertText', { text }),
    close: () => { try { ws.close(); } catch (_) {} try { execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: 'ignore' }); } catch (_) {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {} },
  };
  return api;
}
module.exports = { launchChrome, delay };

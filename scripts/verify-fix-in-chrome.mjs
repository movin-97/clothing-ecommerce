import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

const env = {};
for (const line of fs.readFileSync(path.join(rootDir, '.env.local'), 'utf8').split('\n')) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const idx = t.indexOf('=');
  if (idx !== -1) env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
}

const routes = process.argv.slice(2);
if (routes.length === 0) {
  console.error('Usage: node scripts/verify-fix-in-chrome.mjs <route1> [route2...]');
  process.exit(1);
}

const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9222;

async function run() {
  let targets;
  try {
    targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  } catch {
    spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
      `--remote-debugging-port=${CDP_PORT}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--user-data-dir=C:\\temp\\chrome-e2e-phase1',
      '--window-size=1440,900',
    ], { detached: true, stdio: 'ignore' }).unref();
    await new Promise((r) => setTimeout(r, 2500));
    targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  }

  const target = targets.find((t) => t.type === 'page') || targets[0];
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));

  let id = 1;
  const pending = new Map();
  const events = [];
  let currentRoute = '';

  ws.onmessage = (evt) => {
    const msg = JSON.parse(evt.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(msg.error);
      else res(msg.result);
    } else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
      events.push({ route: currentRoute, type: 'HTTP_ERROR', status: msg.params.response.status, url: msg.params.response.url });
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const txt = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ');
      events.push({ route: currentRoute, type: 'CONSOLE_ERROR', message: txt.slice(0, 300) });
    }
  };

  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = id++;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r.result?.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  // Ensure auth
  await send('Page.navigate', { url: `${BASE_URL}/admin` });
  await new Promise((r) => setTimeout(r, 2000));
  const curUrl = await evalJs('window.location.href');
  if (curUrl && curUrl.includes('/admin/login')) {
    const pass = env.ADMIN_E2E_PASSWORD || 'movin@gmail.com';
    await evalJs(`
      (function() {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        const em = document.querySelector('#staff-email') || document.querySelector('input[type="email"]');
        const pw = document.querySelector('#staff-password') || document.querySelector('input[type="password"]');
        if (em && pw) {
          setter.call(em, 'movin@gmail.com'); em.dispatchEvent(new Event('input', { bubbles: true }));
          setter.call(pw, ${JSON.stringify(pass)}); pw.dispatchEvent(new Event('input', { bubbles: true }));
          document.querySelector('button[type="submit"]')?.click();
        }
      })()
    `);
    await new Promise((r) => setTimeout(r, 3500));
  }

  for (const r of routes) {
    currentRoute = r;
    await send('Page.navigate', { url: `${BASE_URL}${r}` });
    await new Promise((r2) => setTimeout(r2, 3000));
    const dom = await evalJs(`
      (function() {
        const h1 = document.querySelector('h1')?.innerText?.trim() || '';
        const alerts = Array.from(document.querySelectorAll('[role="alert"], div[class*="FEF2F2"], div[class*="amber-50"], div[class*="red-50"]')).map(e => e.innerText.trim()).filter(Boolean);
        return { h1, alerts, url: window.location.href };
      })()
    `);
    const routeEvs = events.filter((e) => e.route === r);
    console.log(`Route ${r} -> h1: "${dom.h1}" | alerts: ${dom.alerts.length} | network/console errs: ${routeEvs.length}`);
    if (dom.alerts.length) console.log('  Alerts:', dom.alerts);
    if (routeEvs.length) console.log('  Errors:', routeEvs);
  }

  ws.close();
}

run().catch((e) => { console.error(e); process.exit(1); });

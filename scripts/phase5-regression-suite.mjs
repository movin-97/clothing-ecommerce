import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

const env = {};
for (const line of fs.readFileSync(path.join(rootDir, '.env.local'), 'utf8').split('\n')) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const idx = t.indexOf('=');
  if (idx !== -1) env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9222;
const SHOT_DIR = path.join(rootDir, 'docs', 'e2e', 'screenshots', 'phase5');
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function run() {
  const { data: cat } = await supabase.from('categories').select('id').limit(1).maybeSingle();
  const { data: prod } = await supabase.from('products').select('id, sku').limit(1).maybeSingle();
  const { data: ord } = await supabase.from('orders').select('id').limit(1).maybeSingle();

  const categoryId = cat?.id || '2982e481-d671-4a23-9d55-f7e4caf29bd4';
  const productId = prod?.id || 'cb2d6210-30c1-47b9-a77b-04b47936b911';
  const sku = prod?.sku || 'SKU-AW-MSA-834513';
  const orderId = ord?.id || '7458101d-e760-446e-9a93-aa4b78106da5';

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
    } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
      const txt = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ');
      if (txt.includes('Download the React DevTools') || txt.includes('[Fast Refresh]')) return;
      events.push({ route: currentRoute, type: msg.params.type === 'error' ? 'CONSOLE_ERROR' : 'CONSOLE_WARNING', message: txt.slice(0, 300) });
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

  // Auth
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

  const routesToTest = [
    '/admin',
    '/admin/analytics',
    '/admin/audit-logs',
    '/admin/categories',
    `/admin/categories/${categoryId}`,
    `/admin/categories/${categoryId}/edit`,
    '/admin/categories/new',
    '/admin/collections',
    '/admin/collections/new',
    '/admin/customers',
    '/admin/inventory',
    `/admin/inventory/${sku}/adjust`,
    '/admin/inventory/adjustments',
    '/admin/inventory/low-stock',
    '/admin/orders',
    `/admin/orders/${orderId}`,
    '/admin/payments',
    '/admin/products',
    `/admin/products/${productId}`,
    `/admin/products/${productId}/edit`,
    '/admin/products/new',
    '/admin/refunds',
    '/admin/roles',
    '/admin/settings',
    '/admin/staff',
    '/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit',
  ];

  const routeResults = [];
  for (const r of routesToTest) {
    currentRoute = r;
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${BASE_URL}${r}` });
    await new Promise((res) => setTimeout(res, 2500));

    const dom = await evalJs(`
      (function() {
        const h1 = document.querySelector('h1')?.innerText?.trim() || '';
        const alerts = Array.from(document.querySelectorAll('[role="alert"], div[class*="FEF2F2"], div[class*="red-50"]')).map(e => e.innerText.trim()).filter(Boolean);
        const searchEl = document.querySelector('input[placeholder*="Search" i], input[placeholder*="Filter" i]');
        const searchHasLabel = searchEl ? Boolean(searchEl.getAttribute('aria-label') || searchEl.getAttribute('id')) : true;
        return { h1, alerts, searchHasLabel, overflow: document.documentElement.scrollWidth > window.innerWidth };
      })()
    `);

    const routeEvs = events.filter((e) => e.route === r);
    const shotName = `reg_${r.replace(/[^a-z0-9]/gi, '_').replace(/^_+|_+$/g, '')}.png`;
    if (['/admin', '/admin/products', '/admin/refunds', '/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit'].includes(r)) {
      const png = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SHOT_DIR, shotName), Buffer.from(png.data, 'base64'));
    }

    routeResults.push({
      route: r,
      h1: dom.h1,
      alerts: dom.alerts,
      searchHasLabel: dom.searchHasLabel,
      overflow: dom.overflow,
      errors: routeEvs,
    });
    console.log(`[REGRESSION] ${r} -> h1: "${dom.h1}" | alerts: ${dom.alerts.length} | searchLabeled: ${dom.searchHasLabel} | evs: ${routeEvs.length}`);
  }

  // 9-viewport responsive check on /admin and /admin/products
  const viewports = [
    { w: 320, h: 568, mobile: true },
    { w: 375, h: 667, mobile: true },
    { w: 390, h: 844, mobile: true },
    { w: 430, h: 932, mobile: true },
    { w: 768, h: 1024, mobile: true },
    { w: 1024, h: 768, mobile: false },
    { w: 1280, h: 800, mobile: false },
    { w: 1440, h: 900, mobile: false },
    { w: 1920, h: 1080, mobile: false },
  ];
  const responsiveResults = [];
  currentRoute = '/admin (responsive)';
  await send('Page.navigate', { url: `${BASE_URL}/admin` });
  await new Promise((r) => setTimeout(r, 1500));
  for (const vp of viewports) {
    await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: vp.mobile ? 2 : 1, mobile: vp.mobile });
    await new Promise((r) => setTimeout(r, 300));
    const ov = await evalJs('document.documentElement.scrollWidth > window.innerWidth');
    responsiveResults.push({ viewport: `${vp.w}x${vp.h}`, overflow: ov, passed: !ov });
  }

  const outPath = path.join(rootDir, 'docs', 'e2e', 'admin-regression-results.json');
  fs.writeFileSync(outPath, JSON.stringify({ executedAt: new Date().toISOString(), routeResults, responsiveResults }, null, 2));
  console.log('\nRegression suite complete. Saved to docs/e2e/admin-regression-results.json');
  ws.close();
}

run().catch((e) => { console.error(e); process.exit(1); });

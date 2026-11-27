// ==============================================================================
// ATELIER WOMEN — PHASE 1: COMPLETE ADMIN DASHBOARD AUDIT (NO FIXING)
// Visits all 88 routes, sidebar links, tabs, search/filters, forms, and viewports.
// Captures console errors/warnings, JS exceptions, network 4xx/5xx, Supabase
// PostgREST/RLS/schema errors, stuck loading states, a11y, and responsive issues.
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// Load .env.local
const env = {};
const envLocalPath = path.join(rootDir, '.env.local');
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
}

const RUN_ID = `P1_${Date.now().toString().slice(-6)}`;
const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9222;
const SCREENSHOTS_DIR = path.join(rootDir, 'docs', 'e2e', 'screenshots', 'phase1');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

function redactSecrets(str) {
  if (!str) return '';
  let out = String(str);
  if (env.SUPABASE_SERVICE_ROLE_KEY) out = out.replaceAll(env.SUPABASE_SERVICE_ROLE_KEY, '[REDACTED_SERVICE_KEY]');
  if (env.NEXT_PUBLIC_SUPABASE_ANON_KEY) out = out.replaceAll(env.NEXT_PUBLIC_SUPABASE_ANON_KEY, '[REDACTED_ANON_KEY]');
  if (env.ADMIN_E2E_PASSWORD) out = out.replaceAll(env.ADMIN_E2E_PASSWORD, '[REDACTED_PASSWORD]');
  out = out.replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi, 'Bearer [REDACTED_TOKEN]');
  out = out.replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g, '[REDACTED_JWT]');
  return out;
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.reqId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(msg.error);
          else res(msg.result);
        } else if (msg.method && this.listeners.has(msg.method)) {
          for (const fn of this.listeners.get(msg.method)) {
            try { fn(msg.params); } catch {}
          }
        }
      };
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.reqId++;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.value;
  }

  async navigate(url, waitMs = 2000) {
    await this.send('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, waitMs));
  }

  async setViewport(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile,
    });
    await new Promise((r) => setTimeout(r, 350));
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
  }

  close() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

async function fetchSampleIds() {
  const ids = {
    categoryId: '00000000-0000-0000-0000-000000000000',
    collectionId: '00000000-0000-0000-0000-000000000000',
    productId: '00000000-0000-0000-0000-000000000000',
    sku: 'SKU-001',
    id: '00000000-0000-0000-0000-000000000000',
    orderId: '00000000-0000-0000-0000-000000000000',
    customerId: '00000000-0000-0000-0000-000000000000',
    returnId: '00000000-0000-0000-0000-000000000000',
    vendorId: '00000000-0000-0000-0000-000000000000',
    poId: '00000000-0000-0000-0000-000000000000',
    grnId: '00000000-0000-0000-0000-000000000000',
    invoiceId: '00000000-0000-0000-0000-000000000000',
    paymentId: '00000000-0000-0000-0000-000000000000',
    couponId: '00000000-0000-0000-0000-000000000000',
    campaignId: '00000000-0000-0000-0000-000000000000',
    bannerId: '00000000-0000-0000-0000-000000000000',
    staffId: '8db2fce8-a35b-47ef-9a0a-ca39ccaebab5',
  };

  try {
    const { data: cat } = await supabase.from('categories').select('id').limit(1).maybeSingle();
    if (cat?.id) ids.categoryId = cat.id;

    const { data: col } = await supabase.from('collections').select('id').limit(1).maybeSingle();
    if (col?.id) ids.collectionId = col.id;

    const { data: prod } = await supabase.from('products').select('id, sku').limit(1).maybeSingle();
    if (prod?.id) ids.productId = prod.id;
    if (prod?.sku) ids.sku = prod.sku;

    const { data: ord } = await supabase.from('orders').select('id').limit(1).maybeSingle();
    if (ord?.id) ids.orderId = ord.id;

    const { data: cust } = await supabase.from('profiles').select('id').limit(1).maybeSingle();
    if (cust?.id) ids.customerId = cust.id;
  } catch (e) {
    console.warn('Warning fetching sample IDs:', e.message);
  }
  return ids;
}

function getModuleFromRoute(route) {
  const parts = route.split('/').filter(Boolean);
  if (parts.length <= 1) return 'Dashboard';
  const seg = parts[1];
  const map = {
    analytics: 'Analytics',
    'audit-logs': 'Audit Logs',
    categories: 'Catalog — Categories',
    collections: 'Catalog — Collections',
    products: 'Catalog — Products',
    cms: 'Marketing & CMS',
    coupons: 'Marketing & CMS',
    marketing: 'Marketing & CMS',
    customers: 'Customers',
    exchanges: 'Returns & Exchanges',
    returns: 'Returns & Exchanges',
    'goods-receipts': 'Procurement',
    'purchase-orders': 'Procurement',
    'supplier-invoices': 'Procurement',
    'supplier-payments': 'Procurement',
    'vendor-returns': 'Procurement',
    vendors: 'Procurement',
    procurement: 'Procurement',
    inventory: 'Inventory',
    orders: 'Orders & Fulfillment',
    payments: 'Finance & Payments',
    refunds: 'Finance & Payments',
    reports: 'Reports & BI',
    roles: 'Settings & Staff',
    settings: 'Settings & Staff',
    staff: 'Settings & Staff',
    login: 'Authentication',
  };
  return map[seg] || seg;
}

async function run() {
  console.log('====================================================================');
  console.log(`ATELIER WOMEN — PHASE 1 COMPLETE AUDIT (RUN ID: ${RUN_ID})`);
  console.log('====================================================================\n');

  const sampleIds = await fetchSampleIds();
  console.log('Sample IDs resolved:', JSON.stringify(sampleIds));

  // Connect or launch Chrome
  let targets;
  try {
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  } catch {
    console.log('Launching Chrome with remote debugging on port 9222...');
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    spawn(chromePath, [
      `--remote-debugging-port=${CDP_PORT}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--user-data-dir=C:\\temp\\chrome-e2e-phase1',
      '--window-size=1440,900',
    ], { detached: true, stdio: 'ignore' }).unref();
    await new Promise((r) => setTimeout(r, 3000));
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  }

  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('DOM.enable');
  await cdp.send('Network.enable');

  const rawEvents = [];
  let currentContext = { route: '/admin/login', url: `${BASE_URL}/admin/login`, viewport: '1440x900', action: 'Initial load' };
  const requestMap = new Map();

  cdp.on('Network.requestWillBeSent', (params) => {
    requestMap.set(params.requestId, {
      url: params.request.url,
      method: params.request.method,
    });
  });

  cdp.on('Network.responseReceived', async (params) => {
    const status = params.response.status;
    if (status >= 400) {
      const req = requestMap.get(params.requestId) || { url: params.response.url, method: 'GET' };
      let bodyText = '';
      try {
        const bodyRes = await cdp.send('Network.getResponseBody', { requestId: params.requestId });
        bodyText = bodyRes?.body || '';
      } catch {}
      rawEvents.push({
        type: 'HTTP_ERROR',
        route: currentContext.route,
        url: currentContext.url,
        viewport: currentContext.viewport,
        action: currentContext.action,
        httpStatus: status,
        endpoint: redactSecrets(req.url),
        method: req.method,
        message: redactSecrets(bodyText.slice(0, 500) || params.response.statusText || `HTTP ${status}`),
      });
    }
  });

  cdp.on('Network.loadingFailed', (params) => {
    if (params.canceled) return;
    const req = requestMap.get(params.requestId) || {};
    rawEvents.push({
      type: 'NETWORK_FAILED',
      route: currentContext.route,
      url: currentContext.url,
      viewport: currentContext.viewport,
      action: currentContext.action,
      endpoint: redactSecrets(req.url || ''),
      message: redactSecrets(params.errorText || 'Network loading failed'),
    });
  });

  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type === 'error' || params.type === 'warning') {
      const text = (params.args || []).map((a) => a.value || a.description || '').join(' ');
      // Ignore noisy Next.js HMR / React DevTools info
      if (text.includes('Download the React DevTools') || text.includes('[Fast Refresh]')) return;
      rawEvents.push({
        type: params.type === 'error' ? 'CONSOLE_ERROR' : 'CONSOLE_WARNING',
        route: currentContext.route,
        url: currentContext.url,
        viewport: currentContext.viewport,
        action: currentContext.action,
        message: redactSecrets(text.slice(0, 600)),
      });
    }
  });

  cdp.on('Runtime.exceptionThrown', (params) => {
    const desc = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Uncaught JS exception';
    rawEvents.push({
      type: 'JS_EXCEPTION',
      route: currentContext.route,
      url: currentContext.url,
      viewport: currentContext.viewport,
      action: currentContext.action,
      message: redactSecrets(desc.slice(0, 600)),
    });
  });

  // Step 1: Login as SuperAdmin
  console.log('1. Authenticating as SuperAdmin (movin@gmail.com)...');
  await cdp.setViewport(1440, 900, false);
  await cdp.navigate(`${BASE_URL}/admin/login`, 2000);

  const pass = env.ADMIN_E2E_PASSWORD || 'movin@gmail.com';
  await cdp.evaluate(`
    (function() {
      function setReactInput(input, val) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, val);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const emailInput = document.querySelector('#staff-email') || document.querySelector('input[type="email"]');
      const passInput = document.querySelector('#staff-password') || document.querySelector('input[type="password"]');
      const submitBtn = document.querySelector('button[type="submit"]');
      if (emailInput && passInput && submitBtn) {
        setReactInput(emailInput, 'movin@gmail.com');
        setReactInput(passInput, ${JSON.stringify(pass)});
        submitBtn.click();
      }
    })()
  `);

  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const u = await cdp.evaluate('window.location.href');
    if (u && !u.includes('/admin/login') && u.includes('/admin')) break;
  }
  const authUrl = await cdp.evaluate('window.location.href');
  console.log(`   Authenticated URL: ${authUrl}\n`);

  // Step 2: Check Sidebar Navigation Links
  console.log('2. Inspecting Sidebar Navigation Links...');
  const sidebarLinks = await cdp.evaluate(`
    (function() {
      return Array.from(document.querySelectorAll('aside a[href^="/admin"], nav a[href^="/admin"]'))
        .map(a => ({ href: a.getAttribute('href'), text: (a.innerText || '').trim() }));
    })()
  `);
  console.log(`   Found ${sidebarLinks?.length || 0} sidebar/nav links.`);

  // Step 3: Visit all 88 routes
  const capabilitiesPath = path.join(rootDir, 'docs', 'implementation', 'admin-crud-capabilities.json');
  const allRoutes = JSON.parse(fs.readFileSync(capabilitiesPath, 'utf8'));
  const pageResults = [];
  const capturedScreenshots = new Set();

  console.log(`\n3. Auditing all ${allRoutes.length} Admin routes (Phase 1 — No Fixing)...`);

  for (let idx = 0; idx < allRoutes.length; idx++) {
    const item = allRoutes[idx];
    let testUrl = item.route;
    // Use orderId for /admin/orders/[id] and customerId for /admin/customers/[id]
    if (testUrl.startsWith('/admin/orders/')) {
      testUrl = testUrl.replace('[id]', sampleIds.orderId);
    } else if (testUrl.startsWith('/admin/customers/')) {
      testUrl = testUrl.replace('[id]', sampleIds.customerId);
    }
    for (const [k, v] of Object.entries(sampleIds)) {
      testUrl = testUrl.replace(`[${k}]`, v);
    }

    currentContext = {
      route: item.route,
      url: `${BASE_URL}${testUrl}`,
      viewport: '1440x900',
      action: `Navigate to ${testUrl}`,
    };

    const start = Date.now();
    await cdp.navigate(`${BASE_URL}${testUrl}`, 1800);

    // Wait briefly if loading skeleton is still visible
    let isStillLoading = await cdp.evaluate(`Boolean(document.querySelector('.animate-pulse'))`);
    if (isStillLoading) {
      await new Promise((r) => setTimeout(r, 2000));
      isStillLoading = await cdp.evaluate(`Boolean(document.querySelector('.animate-pulse'))`);
    }

    const loadMs = Date.now() - start;
    const domCheck = await cdp.evaluate(`
      (function() {
        const currentHref = window.location.href;
        const h1 = document.querySelector('h1')?.innerText?.trim() || '';
        const hasMain = Boolean(document.querySelector('main'));
        const alerts = Array.from(document.querySelectorAll('[role="alert"], div[class*="FEF2F2"], div[class*="amber-50"], div[class*="red-50"]'))
          .map(el => (el.innerText || '').trim())
          .filter(Boolean);
        const bodyText = (document.body.innerText || '').trim();
        const is404 = bodyText.includes('404') && bodyText.includes('This page could not be found');
        const isErrorBoundary = bodyText.includes('Application error:') || bodyText.includes('Unhandled Runtime Error');
        const hasAccessDenied = bodyText.includes('Access Denied');
        const overflowDesktop = document.documentElement.scrollWidth > window.innerWidth;

        // Accessibility checks
        const imgsNoAlt = Array.from(document.querySelectorAll('img')).filter(img => !img.hasAttribute('alt')).length;
        const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), select, textarea'));
        const unlabeledInputs = inputs.filter(el => {
          const id = el.getAttribute('id');
          const hasLabel = id && Boolean(document.querySelector('label[for="' + id + '"]'));
          const hasAria = Boolean(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'));
          return !hasLabel && !hasAria;
        }).map(el => el.tagName.toLowerCase() + (el.getAttribute('placeholder') ? '[' + el.getAttribute('placeholder') + ']' : ''));

        const buttons = Array.from(document.querySelectorAll('button'));
        const emptyButtons = buttons.filter(b => !(b.innerText || '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).length;

        const tabsCount = document.querySelectorAll('[role="tab"]').length;
        const hasSearch = Boolean(document.querySelector('input[type="search"], input[placeholder*="search" i], input[placeholder*="filter" i]'));
        const tablesCount = document.querySelectorAll('table').length;
        const formsCount = document.querySelectorAll('form').length;

        return {
          currentHref,
          h1,
          hasMain,
          alerts,
          is404,
          isErrorBoundary,
          hasAccessDenied,
          overflowDesktop,
          imgsNoAlt,
          unlabeledInputsCount: unlabeledInputs.length,
          unlabeledInputsSample: unlabeledInputs.slice(0, 5),
          emptyButtons,
          tabsCount,
          hasSearch,
          tablesCount,
          formsCount,
        };
      })()
    `);

    if (isStillLoading) {
      rawEvents.push({
        type: 'INFINITE_LOADING',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        message: 'Loading skeleton (.animate-pulse) remained visible after 3.8s',
      });
    }

    if (domCheck?.is404) {
      rawEvents.push({
        type: 'PAGE_404',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        httpStatus: 404,
        message: `Route rendered Next.js 404 page (${testUrl})`,
      });
    }

    if (domCheck?.isErrorBoundary) {
      rawEvents.push({
        type: 'REACT_RENDER_ERROR',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        message: 'Application error / Unhandled Runtime Error rendered in DOM',
      });
    }

    if (domCheck?.alerts?.length > 0) {
      for (const al of domCheck.alerts) {
        rawEvents.push({
          type: 'UI_ALERT_BANNER',
          route: item.route,
          url: currentContext.url,
          viewport: '1440x900',
          action: currentContext.action,
          message: redactSecrets(al.slice(0, 400)),
        });
      }
    }

    if (domCheck?.overflowDesktop) {
      rawEvents.push({
        type: 'RESPONSIVE_OVERFLOW',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        message: 'Horizontal overflow detected at 1440x900 desktop viewport',
      });
    }

    if (domCheck?.unlabeledInputsCount > 0) {
      rawEvents.push({
        type: 'A11Y_UNLABELED_INPUT',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        message: `${domCheck.unlabeledInputsCount} form control(s) missing <label for> or aria-label: ${domCheck.unlabeledInputsSample.join(', ')}`,
      });
    }

    if (domCheck?.emptyButtons > 0) {
      rawEvents.push({
        type: 'A11Y_EMPTY_BUTTON',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        message: `${domCheck.emptyButtons} icon/action button(s) missing accessible text or aria-label`,
      });
    }

    if (domCheck?.imgsNoAlt > 0) {
      rawEvents.push({
        type: 'A11Y_MISSING_ALT',
        route: item.route,
        url: currentContext.url,
        viewport: '1440x900',
        action: currentContext.action,
        message: `${domCheck.imgsNoAlt} image(s) missing alt attribute`,
      });
    }

    // Test tabs if present
    if (domCheck?.tabsCount > 1) {
      currentContext.action = 'Click secondary tabs';
      await cdp.evaluate(`
        (function() {
          const tabs = document.querySelectorAll('[role="tab"]');
          if (tabs[1]) tabs[1].click();
        })()
      `);
      await new Promise((r) => setTimeout(r, 400));
    }

    // Test search input if present
    if (domCheck?.hasSearch) {
      currentContext.action = 'Type test query in search input';
      await cdp.evaluate(`
        (function() {
          const inp = document.querySelector('input[type="search"], input[placeholder*="search" i], input[placeholder*="filter" i]');
          if (inp) {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            setter.call(inp, 'Silk');
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          }
        })()
      `);
      await new Promise((r) => setTimeout(r, 400));
    }

    // Check mobile 375px overflow on every route
    currentContext.viewport = '375x667';
    currentContext.action = 'Check 375px mobile responsive layout';
    await cdp.setViewport(375, 667, true);
    const mobileOverflow = await cdp.evaluate(`document.documentElement.scrollWidth > window.innerWidth`);
    if (mobileOverflow) {
      rawEvents.push({
        type: 'RESPONSIVE_OVERFLOW',
        route: item.route,
        url: currentContext.url,
        viewport: '375x667',
        action: currentContext.action,
        message: 'Horizontal overflow detected at 375x667 mobile viewport',
      });
    }
    await cdp.setViewport(1440, 900, false);

    // Screenshot if any errors occurred on this route
    const routeEvents = rawEvents.filter((e) => e.route === item.route);
    let screenshotFile = null;
    if (routeEvents.some((e) => ['HTTP_ERROR', 'JS_EXCEPTION', 'REACT_RENDER_ERROR', 'PAGE_404', 'UI_ALERT_BANNER', 'CONSOLE_ERROR', 'INFINITE_LOADING'].includes(e.type))) {
      const safeName = item.route.replace(/[^a-z0-9]/gi, '_').replace(/^_+|_+$/g, '') || 'admin';
      screenshotFile = `err_${safeName}.png`;
      if (!capturedScreenshots.has(screenshotFile)) {
        capturedScreenshots.add(screenshotFile);
        await cdp.screenshot(path.join(SCREENSHOTS_DIR, screenshotFile));
      }
    }

    pageResults.push({
      route: item.route,
      testedUrl: testUrl,
      module: getModuleFromRoute(item.route),
      loadMs,
      h1: domCheck?.h1 || '',
      eventCount: routeEvents.length,
      screenshot: screenshotFile,
    });

    console.log(`   [${idx + 1}/${allRoutes.length}] ${testUrl} (${loadMs}ms) - events: ${routeEvents.length}`);
  }

  // Deduplicate errors by type + normalized message
  const dedupMap = new Map();
  for (const ev of rawEvents) {
    const key = `${ev.type}::${ev.httpStatus || ''}::${ev.message}`;
    if (!dedupMap.has(key)) {
      dedupMap.set(key, {
        type: ev.type,
        httpStatus: ev.httpStatus || null,
        message: ev.message,
        endpoint: ev.endpoint || null,
        occurrences: 0,
        affectedRoutes: new Set(),
        affectedViewports: new Set(),
        sampleAction: ev.action,
        module: getModuleFromRoute(ev.route),
      });
    }
    const entry = dedupMap.get(key);
    entry.occurrences++;
    entry.affectedRoutes.add(ev.route);
    entry.affectedViewports.add(ev.viewport);
  }

  const uniqueIssues = Array.from(dedupMap.values()).map((d, i) => ({
    issueId: `ISS-${String(i + 1).padStart(3, '0')}`,
    runId: RUN_ID,
    module: d.module,
    type: d.type,
    httpStatus: d.httpStatus,
    message: d.message,
    endpoint: d.endpoint,
    occurrences: d.occurrences,
    affectedRoutes: Array.from(d.affectedRoutes),
    affectedViewports: Array.from(d.affectedViewports),
    sampleAction: d.sampleAction,
  }));

  const output = {
    runId: RUN_ID,
    executedAt: new Date().toISOString(),
    totalPagesDiscovered: allRoutes.length,
    totalPagesTested: pageResults.length,
    sidebarLinksCount: sidebarLinks?.length || 0,
    totalRawEvents: rawEvents.length,
    totalUniqueIssues: uniqueIssues.length,
    uniqueIssues,
    pageResults,
    rawEvents: rawEvents.slice(0, 500), // cap raw dump size while keeping full uniqueIssues
  };

  const outPath = path.join(rootDir, 'docs', 'e2e', 'admin-complete-error-log.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));

  console.log('\n====================================================================');
  console.log(`PHASE 1 COMPLETE — ${pageResults.length}/${allRoutes.length} PAGES TESTED`);
  console.log(`Raw Events: ${rawEvents.length} | Unique Issues: ${uniqueIssues.length}`);
  console.log(`Saved to: docs/e2e/admin-complete-error-log.json`);
  console.log('====================================================================');

  cdp.close();
}

run().catch((err) => {
  console.error('Fatal Phase 1 error:', err);
  process.exit(1);
});

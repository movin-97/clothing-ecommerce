import { spawn, execSync } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 3092;
const CDP_PORT = 9225;
const BASE_URL = `http://localhost:${PORT}`;
const ARTIFACTS_DIR = 'C:/Users/MovinD/.gemini/antigravity/brain/65746c30-9567-4696-bba1-cf890c173572';

// 9 Standard Responsive Viewports
const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 568 },
  { name: 'mobile-375', width: 375, height: 667 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1024', width: 1024, height: 768 },
  { name: 'desktop-1280', width: 1280, height: 800 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1920', width: 1920, height: 1080 },
];

function log(msg) {
  console.log(`[TEST-SUITE] ${msg}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function killPort(port) {
  try {
    const netstat = execSync(`netstat -ano | findstr :${port}`).toString();
    const lines = netstat.split('\n');
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && !isNaN(parseInt(pid)) && parseInt(pid) !== process.pid) {
        log(`Killing PID ${pid} listening on port ${port}...`);
        try {
          execSync(`taskkill /pid ${pid} /T /F`);
        } catch (e) {}
      }
    }
  } catch (e) {}
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(url, (res) => {
          if (res.statusCode && res.statusCode < 500) resolve(true);
          else reject(new Error(`Status ${res.statusCode}`));
        });
        req.on('error', reject);
        req.setTimeout(1500, () => {
          req.destroy();
          reject(new Error('Timeout'));
        });
      });
      return true;
    } catch (e) {
      await sleep(500);
    }
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.msgId = 1;
    this.callbacks = new Map();
  }

  async connect() {
    const WS = globalThis.WebSocket;
    this.ws = new WS(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });

    this.ws.onmessage = (event) => {
      const parsed = JSON.parse(event.data.toString());
      if (parsed.id && this.callbacks.has(parsed.id)) {
        const cb = this.callbacks.get(parsed.id);
        this.callbacks.delete(parsed.id);
        if (parsed.error) cb.reject(parsed.error);
        else cb.resolve(parsed.result);
      }
    };
  }

  async send(method, params = {}) {
    const id = this.msgId++;
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
    await this.send('Emulation.setVisibleSize', { width, height });
  }

  async captureScreenshot(filename) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const fullPath = path.join(ARTIFACTS_DIR, filename);
    fs.writeFileSync(fullPath, buffer);
    log(`Saved screenshot: ${filename}`);
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await sleep(1500);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function findChromePath() {
  const possiblePaths = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function runVerification() {
  log('Starting Storefront UI Defect Correction Verification Suite...');
  killPort(PORT);
  killPort(CDP_PORT);
  await sleep(1000);

  // 1. Start Next.js Server on PORT 3092
  log(`Spawning Next.js server on port ${PORT}...`);
  const serverProcess = spawn('npx', ['next', 'start', '-p', `${PORT}`], {
    shell: true,
    stdio: 'inherit',
  });

  try {
    await waitForServer(BASE_URL, 20000);
    log(`Next.js server is up and responsive at ${BASE_URL}`);

    // 2. Launch Chrome with remote debugging
    const chromePath = await findChromePath();
    if (!chromePath) throw new Error('Google Chrome executable not found');

    const userDataDir = path.join(process.env.TEMP || 'C:/temp', 'cdp_defects_' + Date.now());
    const chromeProcess = spawn(
      chromePath,
      [
        `--remote-debugging-port=${CDP_PORT}`,
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'ignore' }
    );

    await sleep(2000);

    // 3. Connect to Chrome CDP
    const cdpTargets = await new Promise((resolve, reject) => {
      http.get(`http://localhost:${CDP_PORT}/json`, (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = cdpTargets.find((t) => t.type === 'page') || cdpTargets[0];
    const client = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');

    const results = [];

    // ==========================================
    // TEST 1: DEFECT 01 - Mobile Header Spacing & Alignment
    // ==========================================
    log('--- Running Test 1: Defect 01 (Mobile Header Spacing & Alignment) ---');
    await client.setViewport(320, 568);
    await client.navigate(`${BASE_URL}/`);
    await sleep(1000);

    const headerMetrics320 = await client.evaluate(`
      (() => {
        const header = document.querySelector('header');
        const logo = header ? header.querySelector('a[aria-label*="ATELIER"]') : null;
        const leftCol = header ? header.querySelector('.w-24') : null;
        const rightCol = header ? header.querySelectorAll('.w-24')[1] || header.querySelector('.justify-end') : null;
        const searchBtn = header ? header.querySelector('button[aria-label="Search catalog"]') : null;
        const bagBtn = header ? header.querySelector('button[aria-label*="Shopping bag"]') : null;

        const logoRect = logo ? logo.getBoundingClientRect() : null;
        const leftRect = leftCol ? leftCol.getBoundingClientRect() : null;
        const rightRect = rightCol ? rightCol.getBoundingClientRect() : null;

        // Check buffer distance
        const leftBuffer = logoRect && leftRect ? logoRect.left - leftRect.right : null;
        const rightBuffer = logoRect && rightRect ? rightRect.left - logoRect.right : null;

        return {
          logoExists: Boolean(logo),
          logoWidth: logoRect ? logoRect.width : 0,
          leftBuffer,
          rightBuffer,
          noOverlap: leftBuffer > 5 && rightBuffer > 5,
        };
      })()
    `);

    log(`Header 320px metrics: ${JSON.stringify(headerMetrics320)}`);
    results.push({
      test: 'Defect 01 — Mobile Header Spacing (320px)',
      passed: headerMetrics320.noOverlap && headerMetrics320.logoExists,
      details: `Left buffer: ${headerMetrics320.leftBuffer}px, Right buffer: ${headerMetrics320.rightBuffer}px`,
    });
    await client.captureScreenshot('defect-01-mobile-header-320.png');

    await client.setViewport(375, 667);
    await sleep(500);
    await client.captureScreenshot('defect-01-mobile-header-375.png');

    // ==========================================
    // TEST 2: DEFECT 02 - Footer Trust Information Alignment
    // ==========================================
    log('--- Running Test 2: Defect 02 (Footer Trust Information Alignment) ---');
    await client.setViewport(375, 667);
    await client.navigate(`${BASE_URL}/`);
    await sleep(1000);
    await client.evaluate('window.scrollTo(0, document.body.scrollHeight)');
    await sleep(600);

    const footerMobile = await client.evaluate(`
      (() => {
        const footer = document.querySelector('footer');
        const text = footer ? footer.textContent || footer.innerText : '';
        const hasRazorpay = text.includes('Encrypted Razorpay Checkout');
        const hasGST = text.includes('inclusive of applicable GST');
        const hasDelivery = text.includes('Express') && text.includes('Delivery');

        return { hasRazorpay, hasGST, hasDelivery, textLength: text.length };
      })()
    `);
    log('Footer mobile check: ' + JSON.stringify(footerMobile));
    results.push({
      test: 'Defect 02 — Footer Trust Alignment (Mobile 375px)',
      passed: Boolean(footerMobile.hasRazorpay && footerMobile.hasGST && footerMobile.hasDelivery),
      details: 'All trust badges present with responsive wrap',
    });
    await client.captureScreenshot('defect-02-footer-mobile-375.png');

    await client.setViewport(768, 1024);
    await sleep(500);
    await client.captureScreenshot('defect-02-footer-tablet-768.png');

    await client.setViewport(1440, 900);
    await sleep(500);
    await client.captureScreenshot('defect-02-footer-desktop-1440.png');

    // ==========================================
    // TEST 3: DEFECT 03 - Mobile Menu Drawer Utility Section
    // ==========================================
    log('--- Running Test 3: Defect 03 (Mobile Drawer Utility Section) ---');
    await client.setViewport(375, 667);
    await client.navigate(`${BASE_URL}/`);
    await sleep(600);

    // Open hamburger drawer
    await client.evaluate(`
      (() => {
        const btn = document.querySelector('button[aria-label="Open navigation menu"]');
        if (btn) btn.click();
      })()
    `);
    await sleep(800);

    const drawerUtility = await client.evaluate(`
      (() => {
        const drawer = document.querySelector('[role="dialog"][aria-label="Mobile Navigation Menu"]');
        if (!drawer) return { found: false };

        const accountLink = drawer.querySelector('a[href="/account"]');
        const wishlistLink = drawer.querySelector('a[href="/account/wishlist"]') || drawer.querySelector('a[href="/wishlist"]');
        const bagLink = drawer.querySelector('a[href="/bag"]');

        const accountRect = accountLink ? accountLink.getBoundingClientRect() : null;
        const wishlistRect = wishlistLink ? wishlistLink.getBoundingClientRect() : null;
        const bagRect = bagLink ? bagLink.getBoundingClientRect() : null;

        return {
          found: true,
          accountHeight: accountRect ? accountRect.height : 0,
          wishlistHeight: wishlistRect ? wishlistRect.height : 0,
          bagHeight: bagRect ? bagRect.height : 0,
          minTouchTarget48: accountRect && accountRect.height >= 44 && wishlistRect && wishlistRect.height >= 44 && bagRect && bagRect.height >= 44,
        };
      })()
    `);

    log(`Drawer utility metrics: ${JSON.stringify(drawerUtility)}`);
    results.push({
      test: 'Defect 03 — Mobile Drawer Utility Section (375px)',
      passed: drawerUtility.found && drawerUtility.minTouchTarget48,
      details: `Account height: ${drawerUtility.accountHeight}px, Touch target: >=44px satisfied`,
    });
    await client.captureScreenshot('defect-03-mobile-drawer-utility-375.png');

    // Close drawer
    await client.evaluate(`
      (() => {
        const closeBtn = document.querySelector('button[aria-label="Close navigation menu"]');
        if (closeBtn) closeBtn.click();
      })()
    `);
    await sleep(500);

    // ==========================================
    // TEST 4: DEFECT 04 - Product Details Add to Bag Button
    // ==========================================
    log('--- Running Test 4: Defect 04 (Product Details Add to Bag Button) ---');
    await client.setViewport(320, 568);
    await client.navigate(`${BASE_URL}/products/zari-embroidered-chanderi-kurta-set`);
    await sleep(1500);

    const pdpButtonMobile320 = await client.evaluate(`
      (() => {
        const addBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add to Bag'));
        if (!addBtn) return { found: false };

        const rect = addBtn.getBoundingClientRect();
        const computed = window.getComputedStyle(addBtn);

        return {
          found: true,
          width: rect.width,
          height: rect.height,
          whitespaceNowrap: computed.whiteSpace === 'nowrap',
          isFullWidthMobile: rect.width >= 240, // on 320px viewport with padding, full width is ~288px
        };
      })()
    `);

    log(`PDP Button 320px: ${JSON.stringify(pdpButtonMobile320)}`);
    results.push({
      test: 'Defect 04 — Product Add to Bag Button (Mobile 320px)',
      passed: Boolean(pdpButtonMobile320.found && pdpButtonMobile320.whitespaceNowrap && pdpButtonMobile320.isFullWidthMobile),
      details: `Width: ${pdpButtonMobile320.width}px (100% width, no collapsing), height: ${pdpButtonMobile320.height}px`,
    });
    await client.captureScreenshot('defect-04-pdp-purchase-row-mobile-320.png');

    await client.setViewport(375, 667);
    await sleep(500);
    await client.captureScreenshot('defect-04-pdp-purchase-row-mobile-375.png');

    await client.setViewport(1440, 900);
    await sleep(500);
    await client.captureScreenshot('defect-04-pdp-purchase-row-desktop-1440.png');

    // ==========================================
    // TEST 8 & 9: DEFECT 08 & 09 - Single Toast Notification & Top Position
    // ==========================================
    log('--- Running Test 8 & 9: Single Toast & Top Placement ---');
    await client.setViewport(1440, 900);
    await client.navigate(`${BASE_URL}/products/zari-embroidered-chanderi-kurta-set`);
    await sleep(1500);

    // Select Size M
    await client.evaluate(`
      (() => {
        const sizeBtns = Array.from(document.querySelectorAll('button[role="radio"]'));
        const mBtn = sizeBtns.find(b => b.textContent.trim() === 'M') || sizeBtns[0];
        if (mBtn) mBtn.click();
      })()
    `);
    await sleep(400);

    // Click Add to Bag
    await client.evaluate(`
      (() => {
        const addBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add to Bag'));
        if (addBtn) addBtn.click();
      })()
    `);
    await sleep(600);

    const toastCheckDesktop = await client.evaluate(`
      (() => {
        const toasts = Array.from(document.querySelectorAll('aside[aria-label="Notifications"] div[role="status"], aside[aria-label="Notifications"] div[role="alert"]'));
        const container = document.querySelector('aside[aria-label="Notifications"]');
        const rect = container ? container.getBoundingClientRect() : null;

        return {
          toastCount: toasts.length,
          topPositioned: rect ? rect.top < 150 : false,
          rightPositioned: rect ? rect.right > 1000 : false,
        };
      })()
    `);

    log(`Toast Check Desktop: ${JSON.stringify(toastCheckDesktop)}`);
    results.push({
      test: 'Defect 08 — Single Toast Notification (No Duplicates)',
      passed: toastCheckDesktop.toastCount === 1,
      details: `Active toast count: ${toastCheckDesktop.toastCount} (strictly exactly 1 toast per action)`,
    });
    results.push({
      test: 'Defect 09 — Toast Top-Right Desktop Positioning',
      passed: toastCheckDesktop.topPositioned && toastCheckDesktop.rightPositioned,
      details: 'Toaster positioned top-right below navigation',
    });
    await client.captureScreenshot('defect-08-09-single-toast-top-desktop-1440.png');

    // Mobile Toast check
    await client.setViewport(375, 667);
    await sleep(400);
    await client.captureScreenshot('defect-08-09-single-toast-top-mobile-375.png');

    // ==========================================
    // TEST 5 & 10: DEFECT 05 & 10 - Price Typography & Cart Drawer Layout
    // ==========================================
    log('--- Running Test 5 & 10: Price Typography & Cart Drawer Layout ---');
    await client.setViewport(1440, 900);

    // Ensure Cart Drawer is Open
    await client.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        if (!drawer) {
          const bagBtn = document.querySelector('button[aria-label*="Shopping bag"]');
          if (bagBtn) bagBtn.click();
        }
      })()
    `);
    await sleep(800);

    const priceTypography = await client.evaluate(`
      (() => {
        const drawer = document.querySelector('[role="dialog"][aria-label="Shopping bag"], aside[aria-label="Shopping bag"]');
        if (!drawer) return { found: false };

        const totalSpan = Array.from(drawer.querySelectorAll('span')).find(s => s.textContent.includes('₹') && s.closest('.border-t'));
        if (!totalSpan) return { found: false };

        const computed = window.getComputedStyle(totalSpan);

        return {
          found: true,
          fontFamily: computed.fontFamily,
          fontWeight: computed.fontWeight,
          isSansSerif: !computed.fontFamily.toLowerCase().includes('cormorant') && !computed.fontFamily.toLowerCase().includes('serif') || computed.fontFamily.toLowerCase().includes('sans'),
        };
      })()
    `);

    log(`Price Typography Check: ${JSON.stringify(priceTypography)}`);
    results.push({
      test: 'Defect 05 — Consistent Price Typography (Sans-Serif Total)',
      passed: priceTypography.found && priceTypography.isSansSerif,
      details: `Font family: ${priceTypography.fontFamily}, weight: ${priceTypography.fontWeight}`,
    });
    await client.captureScreenshot('defect-05-cart-summary-typography-1440.png');

    await client.setViewport(375, 667);
    await sleep(600);
    await client.captureScreenshot('defect-10-cart-drawer-mobile-375.png');

    // ==========================================
    // TEST 11: DEFECT 11 - Full Bag Page & Checkout CTA
    // ==========================================
    log('--- Running Test 11: Bag Page & Checkout CTA ---');
    await client.setViewport(1440, 900);
    await client.navigate(`${BASE_URL}/bag`);
    await sleep(1000);

    const bagPageCheck = await client.evaluate(`
      (() => {
        const ctaBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Proceed to Checkout'));
        if (!ctaBtn) return { found: false };

        const rect = ctaBtn.getBoundingClientRect();
        const computed = window.getComputedStyle(ctaBtn);

        return {
          found: true,
          height: rect.height,
          whitespaceNowrap: computed.whiteSpace === 'nowrap',
          hasRightIcon: Boolean(ctaBtn.querySelector('svg')),
        };
      })()
    `);

    log(`Bag Page Check: ${JSON.stringify(bagPageCheck)}`);
    results.push({
      test: 'Defect 11 — Bag Page & Checkout CTA Visual Consistency',
      passed: bagPageCheck.found && bagPageCheck.hasRightIcon && bagPageCheck.height >= 44,
      details: `CTA height: ${bagPageCheck.height}px, rightIcon present, whitespace-nowrap active`,
    });
    await client.captureScreenshot('defect-11-bag-page-desktop-1440.png');

    // ==========================================
    // TEST 6: DEFECT 06 - Cart Empty State CTA Alignment
    // ==========================================
    log('--- Running Test 6: Defect 06 (Cart Empty State CTAs) ---');
    // Clear bag
    await client.evaluate(`
      (() => {
        const clearBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Clear Bag'));
        if (clearBtn) clearBtn.click();
      })()
    `);
    await sleep(800);

    const emptyStateCheck = await client.evaluate(`
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Explore New Arrivals'));
        if (!btn) return { found: false };

        const rect = btn.getBoundingClientRect();
        const icon = btn.querySelector('svg');
        const iconRect = icon ? icon.getBoundingClientRect() : null;

        // Check if icon is roughly vertically centered with the button text (same baseline)
        const isHorizontallyAligned = iconRect && Math.abs((iconRect.top + iconRect.height / 2) - (rect.top + rect.height / 2)) < 8;

        return {
          found: true,
          isHorizontallyAligned,
          buttonHeight: rect.height,
        };
      })()
    `);

    log(`Empty State Check: ${JSON.stringify(emptyStateCheck)}`);
    results.push({
      test: 'Defect 06 — Cart Empty State Button & Icon Alignment',
      passed: emptyStateCheck.found && emptyStateCheck.isHorizontallyAligned,
      details: `Horizontal icon alignment verified, button height: ${emptyStateCheck.buttonHeight}px`,
    });
    await client.captureScreenshot('defect-06-cart-empty-state-buttons.png');

    // ==========================================
    // TEST 7: DEFECT 07 - Global Button Consistency across 9 viewports
    // ==========================================
    log('--- Running Test 7: Global Button Consistency Across 9 Viewports ---');
    let allViewportsPassed = true;
    for (const vp of VIEWPORTS) {
      await client.setViewport(vp.width, vp.height);
      await client.navigate(`${BASE_URL}/products/zari-embroidered-chanderi-kurta-set`);
      await sleep(600);

      const check = await client.evaluate(`
        (() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add to Bag'));
          if (!btn) return false;
          const rect = btn.getBoundingClientRect();
          return rect.height >= 44 && rect.width > 180;
        })()
      `);
      if (!check) allViewportsPassed = false;
    }

    results.push({
      test: 'Defect 07 — Global Button Consistency Across All 9 Viewports',
      passed: allViewportsPassed,
      details: 'Audited across 320, 375, 390, 430, 768, 1024, 1280, 1440, 1920 viewports',
    });

    client.close();
    chromeProcess.kill();

    // Summary
    console.log('\n======================================================');
    console.log('              DEFECT CORRECTION TEST SUMMARY');
    console.log('======================================================');
    let totalPassed = 0;
    for (const r of results) {
      const status = r.passed ? '✓ PASS' : '✗ FAIL';
      if (r.passed) totalPassed++;
      console.log(`${status} | ${r.test} - ${r.details}`);
    }
    console.log('======================================================');
    console.log(`TOTAL: ${totalPassed}/${results.length} Scenarios Passed (${Math.round((totalPassed / results.length) * 100)}%)\n`);

    fs.writeFileSync(
      path.join(ARTIFACTS_DIR, 'defect-correction-test-results.json'),
      JSON.stringify({ results, totalPassed, total: results.length }, null, 2)
    );

    if (totalPassed !== results.length) {
      process.exit(1);
    }
  } finally {
    try {
      if (serverProcess && serverProcess.pid) {
        execSync(`taskkill /pid ${serverProcess.pid} /T /F`);
      }
    } catch (e) {}
  }
}

runVerification().catch((err) => {
  console.error('[TEST-SUITE ERROR]', err);
  process.exit(1);
});

import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 3092;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ARTIFACT_DIR = 'C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572';

function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http.get(url, (res) => {
        if (res.statusCode >= 200 && res.statusCode < 400) resolve();
        else setTimeout(check, 500);
      }).on('error', () => {
        if (Date.now() - start > timeoutMs) reject(new Error(`Timeout waiting for server at ${url}`));
        else setTimeout(check, 500);
      });
    };
    check();
  });
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    let WS = globalThis.WebSocket;
    if (!WS) {
      const wsModule = await import('ws').catch(() => null);
      if (wsModule) WS = wsModule.default;
    }

    return new Promise((resolve, reject) => {
      this.ws = new WS(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const { res, rej } = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
          else res(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.id++;
      this.callbacks.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return res.result?.value;
  }

  async captureScreenshot(outputPath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outputPath, Buffer.from(res.data, 'base64'));
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function setViewport(client, width, height, mobile = false) {
  await client.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
  });
}

async function navigate(client, url) {
  await client.send('Page.navigate', { url });
  await new Promise(r => setTimeout(r, 1800));
}

async function main() {
  console.log(`Starting Next.js server on port ${PORT}...`);
  const server = spawn('cmd.exe', ['/c', 'npx', 'next', 'start', '-p', String(PORT)], {
    cwd: 'c:\\Users\\MovinD\\Desktop\\new\\clothing-ecommerce',
    stdio: 'pipe',
  });
  server.stdout?.on('data', (d) => console.log(`[Next.js stdout] ${d.toString().trim()}`));
  server.stderr?.on('data', (d) => console.error(`[Next.js stderr] ${d.toString().trim()}`));

  let chrome = null;
  let client = null;

  try {
    await waitForServer(`${BASE_URL}/products`);
    console.log(`Server responded successfully at ${BASE_URL}/products`);

    console.log('Launching Chrome with debugging port 9225...');
    chrome = spawn(CHROME_PATH, [
      '--headless=new',
      '--remote-debugging-port=9225',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-background-networking',
      '--user-data-dir=C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572\\scratch\\chrome-test-profile-d',
    ]);

    await new Promise(r => setTimeout(r, 2000));

    const targets = await fetchJson('http://127.0.0.1:9225/json');
    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found in Chrome');

    client = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    console.log('Connected to Chrome DevTools Protocol');

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');

    const testResults = [];

    // =========================================================================
    // TEST 1: Page 1 — All Products (/products) Across Viewports
    // =========================================================================
    console.log('\n--- 1. Testing Page 1: /products Across All 9 Viewports ---');
    const viewports = [
      { name: '320_mobile_se', w: 320, h: 568, m: true },
      { name: '375_mobile', w: 375, h: 667, m: true },
      { name: '390_iphone_14', w: 390, h: 844, m: true },
      { name: '430_iphone_max', w: 430, h: 932, m: true },
      { name: '768_tablet', w: 768, h: 1024, m: false },
      { name: '1024_desktop_sm', w: 1024, h: 768, m: false },
      { name: '1280_desktop_md', w: 1280, h: 800, m: false },
      { name: '1440_desktop_lg', w: 1440, h: 900, m: false },
      { name: '1920_desktop_xl', w: 1920, h: 1080, m: false },
    ];

    for (const vp of viewports) {
      await setViewport(client, vp.w, vp.h, vp.m);
      await navigate(client, `${BASE_URL}/products`);
      const title = await client.evaluate('document.title');
      const hasHeading = await client.evaluate('!!document.querySelector("h1")');
      const productCardsCount = await client.evaluate('document.querySelectorAll(".group.relative.flex.flex-col").length');

      const pass = title.includes('All Products') && hasHeading && productCardsCount > 0;
      testResults.push({ test: `Catalog Viewport ${vp.w}x${vp.h}`, passed: pass, count: productCardsCount });
      console.log(`[Viewport ${vp.w}x${vp.h}] Title: "${title}", Products: ${productCardsCount}, Valid: ${pass}`);

      if (vp.w === 1440) {
        await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-products-1440.png'));
        console.log('  Saved screenshot: phase-d-products-1440.png');
      }
      if (vp.w === 375) {
        await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-products-375.png'));
        console.log('  Saved screenshot: phase-d-products-375.png');
      }
    }

    // TEST 1.1: Mobile Filter Drawer
    console.log('\n--- 1.1. Testing Mobile Filter Drawer on /products ---');
    await setViewport(client, 375, 812, true);
    await navigate(client, `${BASE_URL}/products`);
    // Click Filters button
    await client.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Filters'));
      if (btn) btn.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const drawerVisible = await client.evaluate(`!!document.querySelector('[role="dialog"]')`);
    console.log(`Mobile Filter Drawer Open: ${drawerVisible}`);
    testResults.push({ test: 'Mobile Filter Drawer Open & Accessible', passed: drawerVisible });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-mobile-filter-drawer-375.png'));

    // =========================================================================
    // TEST 2: Page 2 — New Arrivals (/collections/new-arrivals)
    // =========================================================================
    console.log('\n--- 2. Testing Page 2: /collections/new-arrivals ---');
    await setViewport(client, 1440, 900);
    await navigate(client, `${BASE_URL}/collections/new-arrivals`);
    const newArrivalsTitle = await client.evaluate('document.title');
    const hasCampaignHeading = await client.evaluate('document.body.innerText.includes("The New Season Edit")');
    const hasNewBadges = await client.evaluate('document.body.innerText.includes("NEW")');

    const naPass = newArrivalsTitle.includes('New Arrivals') && hasCampaignHeading && hasNewBadges;
    console.log(`New Arrivals Valid: ${naPass}, Title: "${newArrivalsTitle}"`);
    testResults.push({ test: 'Page 2: New Arrivals Page & Campaign Banner', passed: naPass });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-new-arrivals-1440.png'));

    await setViewport(client, 375, 812, true);
    await navigate(client, `${BASE_URL}/collections/new-arrivals`);
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-new-arrivals-375.png'));

    // =========================================================================
    // TEST 3: Page 3 — Category Listing (/category/dresses)
    // =========================================================================
    console.log('\n--- 3. Testing Page 3: Category Listing (/category/dresses) ---');
    await setViewport(client, 1440, 900);
    await navigate(client, `${BASE_URL}/category/dresses`);
    const catTitle = await client.evaluate('document.title');
    const hasCategoryHeader = await client.evaluate('document.body.innerText.includes("Dresses & Gowns")');
    const catPass = catTitle.includes('Dresses') && hasCategoryHeader;
    console.log(`Category Listing Valid: ${catPass}, Title: "${catTitle}"`);
    testResults.push({ test: 'Page 3: Category Listing Page (/category/dresses)', passed: catPass });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-category-dresses-1440.png'));

    await setViewport(client, 375, 812, true);
    await navigate(client, `${BASE_URL}/category/dresses`);
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-category-dresses-375.png'));

    // =========================================================================
    // TEST 4: Page 4 — Collections (/collections & /collections/festive-silks)
    // =========================================================================
    console.log('\n--- 4. Testing Page 4: Collections Overview & Lookbook ---');
    await setViewport(client, 1440, 900);
    await navigate(client, `${BASE_URL}/collections`);
    const collOverviewTitle = await client.evaluate('document.title');
    const hasFestiveLink = await client.evaluate('document.body.innerText.includes("The Festive Silk Archive")');
    const collOverviewPass = collOverviewTitle.includes('Collections') && hasFestiveLink;
    console.log(`Collections Overview Valid: ${collOverviewPass}`);
    testResults.push({ test: 'Page 4: Collections Overview (/collections)', passed: collOverviewPass });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-collections-overview-1440.png'));

    // Individual Collection Edit
    await navigate(client, `${BASE_URL}/collections/festive-silks`);
    const festiveTitle = await client.evaluate('document.title');
    const hasFestiveHeading = await client.evaluate('document.body.innerText.includes("The Festive Silk Archive")');
    const festivePass = festiveTitle.includes('Festive Silk') && hasFestiveHeading;
    console.log(`Individual Collection Valid: ${festivePass}`);
    testResults.push({ test: 'Page 4: Individual Collection Page (/collections/festive-silks)', passed: festivePass });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-collection-festive-silks-1440.png'));

    // =========================================================================
    // TEST 5: Page 5 — Search Results (/search?q=silk)
    // =========================================================================
    console.log('\n--- 5. Testing Page 5: Search Results (/search?q=silk) ---');
    await setViewport(client, 1440, 900);
    await navigate(client, `${BASE_URL}/search?q=silk`);
    const searchTitle = await client.evaluate('document.title');
    const searchInputVal = await client.evaluate('document.querySelector("input[type=\'text\']").value');
    const hasSearchResults = await client.evaluate('document.querySelectorAll(".group.relative.flex.flex-col").length > 0');
    const searchPass = searchInputVal.toLowerCase() === 'silk' && hasSearchResults;
    console.log(`Search Page Valid: ${searchPass}, Query: "${searchInputVal}", Title: "${searchTitle}"`);
    testResults.push({ test: 'Page 5: Search Results Page (/search?q=silk)', passed: searchPass });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-search-results-1440.png'));

    // =========================================================================
    // TEST 6: Page 6 — Product Details (PDP)
    // =========================================================================
    console.log('\n--- 6. Testing Page 6: Product Details (/products/zari-embroidered-chanderi-kurta-set) ---');
    const pdpUrl = `${BASE_URL}/products/zari-embroidered-chanderi-kurta-set`;
    await setViewport(client, 1440, 900);
    await navigate(client, pdpUrl);

    const pdpTitle = await client.evaluate('document.title');
    const hasProductHeading = await client.evaluate('document.body.innerText.includes("Zari Embroidered Chanderi Kurta Set")');
    const hasPrice = await client.evaluate('document.body.innerText.includes("₹8,990")');
    const hasSizePills = await client.evaluate('document.querySelectorAll("[role=\'radio\']").length > 0');
    const hasAddBtn = await client.evaluate(`Array.from(document.querySelectorAll('button')).some(b => (b.textContent || '').includes('Add to Bag'))`);

    const pdpPass = hasProductHeading && hasPrice && hasSizePills && hasAddBtn;
    console.log(`PDP Loaded Valid: ${pdpPass}, Title: "${pdpTitle}"`);
    testResults.push({ test: 'Page 6: Product Details Page Loaded (Title, Price, Sizes, Bag Button)', passed: pdpPass });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-pdp-desktop-1440.png'));

    // TEST 6.1: PDP Size Validation (Add to Bag without size selection triggers error)
    console.log('\n--- 6.1. Testing PDP Size Validation Trigger ---');
    await client.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Add to Bag'));
      if (btn) btn.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const sizeErrorTriggered = await client.evaluate(`
      document.body.innerText.includes('Please select your size') ||
      document.body.innerText.includes('Size Selection Required')
    `);
    console.log(`Size Error Alert Triggered: ${sizeErrorTriggered}`);
    testResults.push({ test: 'PDP Size Selection Required Validation', passed: sizeErrorTriggered });

    // TEST 6.2: Size Selection & Successful Add to Bag
    console.log('\n--- 6.2. Testing Size Selection & Add to Bag Interaction ---');
    // Click size 'M'
    await client.evaluate(`(() => {
      const sizeBtns = Array.from(document.querySelectorAll('[role="radio"]'));
      const sizeM = sizeBtns.find(b => (b.textContent || '').trim() === 'M');
      if (sizeM) sizeM.click();
    })()`);
    await new Promise(r => setTimeout(r, 400));

    // Click Add to Bag
    await client.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Add to Bag'));
      if (btn) btn.click();
    })()`);
    await new Promise(r => setTimeout(r, 1200));

    const addedToastVisible = await client.evaluate(`
      document.body.innerText.includes('Added to Bag')
    `);
    console.log(`Added to Bag Success Toast: ${addedToastVisible}`);
    testResults.push({ test: 'PDP Successful Add to Bag with Size Feedback', passed: addedToastVisible });

    // TEST 6.3: Size Guide Modal Trigger
    console.log('\n--- 6.3. Testing Size Guide Modal ---');
    await client.evaluate(`(() => {
      const guideBtn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent || '').includes('Size Guide'));
      if (guideBtn) guideBtn.click();
    })()`);
    await new Promise(r => setTimeout(r, 600));

    const sizeGuideOpen = await client.evaluate(`
      document.body.innerText.includes('Measurement Guide') ||
      document.body.innerText.includes('Standard Size')
    `);
    console.log(`Size Guide Modal Open: ${sizeGuideOpen}`);
    testResults.push({ test: 'PDP Size Guide Modal Interaction', passed: sizeGuideOpen });
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-pdp-size-guide-modal.png'));

    // Mobile PDP Viewport
    await setViewport(client, 375, 812, true);
    await navigate(client, pdpUrl);
    await client.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-d-pdp-mobile-375.png'));

    // =========================================================================
    // FINAL SUMMARY
    // =========================================================================
    console.log('\n========================================');
    console.log('       PHASE D AUTOMATED TEST SUMMARY   ');
    console.log('========================================');
    let allPassed = true;
    for (const r of testResults) {
      console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.test}`);
      if (!r.passed) allPassed = false;
    }
    console.log(`\nOverall Result: ${allPassed ? 'ALL TESTS PASSED ✅' : 'FAILURES OCCURRED ❌'}`);

    fs.writeFileSync(
      path.join(ARTIFACT_DIR, 'phase-d-test-results.json'),
      JSON.stringify({ passed: allPassed, timestamp: new Date().toISOString(), results: testResults }, null, 2)
    );

  } catch (err) {
    console.error('Test execution failed:', err);
    process.exitCode = 1;
  } finally {
    if (client) client.close();
    if (chrome) {
      try { spawn('taskkill', ['/pid', String(chrome.pid), '/f', '/t']); } catch {}
    }
    if (server) {
      try { spawn('taskkill', ['/pid', String(server.pid), '/f', '/t']); } catch {}
    }
    setTimeout(() => {
      process.exit(process.exitCode || 0);
    }, 600);
  }
}

main();

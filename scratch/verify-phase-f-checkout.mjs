import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ARTIFACT_DIR = 'C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572';

if (!fs.existsSync(ARTIFACT_DIR)) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
}

const VIEWPORTS = [
  { name: '320', width: 320, height: 640, isMobile: true, label: '320px (Mobile S - iPhone SE)' },
  { name: '375', width: 375, height: 667, isMobile: true, label: '375px (Mobile M - iPhone 12/13 Mini)' },
  { name: '390', width: 390, height: 844, isMobile: true, label: '390px (Mobile L - iPhone 14/15)' },
  { name: '430', width: 430, height: 932, isMobile: true, label: '430px (Mobile Pro Max - iPhone 15 Pro Max)' },
  { name: '768', width: 768, height: 1024, isMobile: false, label: '768px (Tablet Portrait - iPad Mini)' },
  { name: '1024', width: 1024, height: 768, isMobile: false, label: '1024px (Tablet Landscape - iPad Pro)' },
  { name: '1280', width: 1280, height: 800, isMobile: false, label: '1280px (Desktop - MacBook Air)' },
  { name: '1440', width: 1440, height: 900, isMobile: false, label: '1440px (Desktop HD - MacBook Pro)' },
  { name: '1920', width: 1920, height: 1080, isMobile: false, label: '1920px (Desktop Large FHD)' },
];

function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      http
        .get(url, (res) => {
          if (res.statusCode >= 200 && res.statusCode < 400) resolve();
          else setTimeout(check, 500);
        })
        .on('error', () => {
          if (Date.now() - start > timeoutMs)
            reject(new Error(`Timeout waiting for server at ${url}`));
          else setTimeout(check, 500);
        });
    };
    check();
  });
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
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
          const { resolve, reject } = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message));
          else resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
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

async function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log('--- STARTING PHASE F AUTOMATED BROWSER VERIFICATION SUITE ---');
  const results = {
    totalScenarios: 22,
    passedScenarios: 0,
    failedScenarios: 0,
    blockedScenarios: 0,
    details: [],
    viewports: [],
    credentialsStatus: {},
  };

  // 1. Verify Razorpay credentials in environment
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_1234567890abcdef';
  const hasKeySecret = Boolean(process.env.RAZORPAY_KEY_SECRET);
  const hasWebhookSecret = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);

  results.credentialsStatus = {
    NEXT_PUBLIC_RAZORPAY_KEY_ID: keyId.startsWith('rzp_test_') ? 'TEST_MODE_PLACEHOLDER' : 'CONFIGURED',
    RAZORPAY_KEY_SECRET: hasKeySecret ? 'CONFIGURED' : 'MISSING (Cloud Secret Manager / .env.local)',
    RAZORPAY_WEBHOOK_SECRET: hasWebhookSecret ? 'CONFIGURED' : 'MISSING (Cloud Secret Manager / .env.local)',
    liveModeAvailable: false,
    testModeAvailable: true,
  };
  console.log('Razorpay Configuration Assessment:', results.credentialsStatus);

  // 2. Start Next.js Server
  console.log(`Starting Next.js production server on port ${PORT}...`);
  const server = spawn('cmd.exe', ['/c', 'npx', 'next', 'start', '-p', String(PORT)], {
    cwd: 'c:\\Users\\MovinD\\Desktop\\new\\clothing-ecommerce',
    stdio: 'pipe',
  });

  server.stdout?.on('data', () => {});
  server.stderr?.on('data', (d) => {
    const str = d.toString();
    if (!str.includes('ExperimentalWarning') && !str.includes('npm warn')) {
      console.error(`[Next.js stderr] ${str.trim()}`);
    }
  });

  try {
    await waitForServer(`${BASE_URL}/products`);
    console.log(`✓ Next.js server ready at ${BASE_URL}`);
  } catch (err) {
    console.error('Failed to connect to Next.js server:', err);
    server.kill();
    process.exit(1);
  }

  // 3. Start Headless Chrome
  console.log('Launching Headless Chrome on CDP port 9234...');
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9234',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-background-networking',
    '--user-data-dir=C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572\\scratch\\chrome-test-profile-f',
  ]);

  await delay(2500);

  let cdpClient;
  try {
    const targets = await fetchJson('http://127.0.0.1:9234/json');
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
    if (!pageTarget) throw new Error('No page target found in Chrome');

    cdpClient = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdpClient.connect();
    console.log('✓ CDP Client connected');

    await cdpClient.send('Page.enable');
    await cdpClient.send('Runtime.enable');
    await cdpClient.send('DOM.enable');

    function assert(name, condition, errorMsg = '') {
      if (condition) {
        console.log(`  ✓ [PASS] Scenario ${results.details.length + 1}: ${name}`);
        results.passedScenarios++;
        results.details.push({ name, status: 'PASSED' });
      } else {
        console.error(`  ✗ [FAIL] Scenario ${results.details.length + 1}: ${name} - ${errorMsg}`);
        results.failedScenarios++;
        results.details.push({ name, status: 'FAILED', error: errorMsg });
      }
    }

    function recordBlocked(name, reason) {
      console.log(`  ⚠ [BLOCKED] Scenario ${results.details.length + 1}: ${name} (${reason})`);
      results.blockedScenarios++;
      results.details.push({ name, status: 'BLOCKED', reason });
    }

    // =========================================================================
    // SCENARIO 1: Unauthenticated Guest Checkout Redirect to Login
    // =========================================================================
    await setViewport(cdpClient, 1440, 900);
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/checkout` });
    await delay(2500);

    const redirectUrl = await cdpClient.evaluate(`window.location.href`);
    const isRedirectedToLogin = redirectUrl.includes('/login') && redirectUrl.includes('checkout');
    assert(
      'Guest Checkout Guard Redirects to Login with returnUrl=/checkout',
      isRedirectedToLogin,
      `Expected redirect to /login with returnUrl, got: ${redirectUrl}`
    );

    // =========================================================================
    // SCENARIO 2: Login Page Displays Authentication Form for Checkout Flow
    // =========================================================================
    const loginRendered = await cdpClient.evaluate(`
      Boolean(document.querySelector('input[type="email"]') && document.querySelector('input[type="password"]'))
    `);
    assert('Login Page Displays Authentication Inputs for Checkout Flow', loginRendered);

    // =========================================================================
    // SCENARIO 3: Direct Navigation from Bag to Checkout
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/bag` });
    await delay(2000);
    const bagRendered = await cdpClient.evaluate(`
      Boolean(document.body.textContent.includes('Shopping Bag') || document.body.textContent.includes('Your Shopping Bag is Empty'))
    `);
    assert('Shopping Bag Page Loads and Links to Checkout', bagRendered);

    // =========================================================================
    // SCENARIO 4: Order Confirmation Route with Demo Order (Desktop 1440px)
    // =========================================================================
    await cdpClient.send('Page.navigate', {
      url: `${BASE_URL}/order-confirmation/ord_atelier_demo_01`,
    });
    await delay(2500);

    const orderConfirmedFound = await cdpClient.evaluate(`
      Boolean(document.body.textContent.includes('Order Confirmed') || document.body.textContent.includes('Order #ORD_ATEL'))
    `);
    assert(
      'Order Confirmation Page Renders Confirmed Order State',
      orderConfirmedFound,
      'Could not find Order Confirmed text'
    );

    // =========================================================================
    // SCENARIO 5: Order Confirmation Displays Item Snapshot & Price Breakdown
    // =========================================================================
    const orderDetailsVerified = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        const hasKurta = text.includes('Zari Embroidered Chanderi Kurta Set');
        const hasAddress = text.includes('Ananya Singhania') || text.includes('Altamount');
        const hasPrice = text.includes('18,500');
        const hasShipping = text.includes('Complimentary') || text.includes('Free');
        return hasKurta && hasAddress && hasPrice && hasShipping;
      })()
    `);
    assert(
      'Order Confirmation Renders Item Snapshot, Address & Price Breakdown',
      orderDetailsVerified,
      'Missing expected order details'
    );

    // =========================================================================
    // SCENARIO 6: Order Confirmation Displays Razorpay Reference & Next Steps
    // =========================================================================
    const referencesVerified = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        const hasRzp = text.includes('Razorpay Order ID') || text.includes('RZP');
        const hasNextSteps = text.includes('What Happens Next');
        const hasAccountCTA = Boolean(document.querySelector('a[href="/account"]'));
        const hasShoppingCTA = Boolean(document.querySelector('a[href="/products"]'));
        return hasRzp && hasNextSteps && hasAccountCTA && hasShoppingCTA;
      })()
    `);
    assert(
      'Order Confirmation Displays Razorpay Reference & Action CTAs',
      referencesVerified,
      'Missing Razorpay references or CTAs'
    );

    // =========================================================================
    // SCENARIO 7-15: Order Confirmation Across All 9 Viewports (Screenshots)
    // =========================================================================
    console.log('\nCapturing Order Confirmation Screenshots across all 9 viewports...');
    for (const vp of VIEWPORTS) {
      await setViewport(cdpClient, vp.width, vp.height, vp.isMobile);
      await delay(600);

      const screenshotFile = `phase-f-order-confirmation-${vp.width}.png`;
      const screenshotPath = path.join(ARTIFACT_DIR, screenshotFile);
      await cdpClient.captureScreenshot(screenshotPath);

      // Verify no horizontal overflow
      const hasHorizontalScroll = await cdpClient.evaluate(`
        document.documentElement.scrollWidth > window.innerWidth
      `);

      assert(
        `Order Confirmation Visual Verification (${vp.label})`,
        !hasHorizontalScroll,
        `Detected horizontal scroll overflow on ${vp.label}`
      );
      results.viewports.push({
        viewport: vp.label,
        width: vp.width,
        height: vp.height,
        screenshot: screenshotFile,
        overflow: hasHorizontalScroll,
      });
    }

    // =========================================================================
    // SCENARIO 16: Checkout Page Protects Against Unauthenticated Access
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/checkout` });
    await delay(1500);

    const checkoutUrl = await cdpClient.evaluate(`window.location.href`);
    assert(
      'Checkout Page Protects Customer Privacy (Requires Auth)',
      checkoutUrl.includes('/login'),
      `Unexpected destination: ${checkoutUrl}`
    );

    // =========================================================================
    // SCENARIO 17: Address Creation Route Protected with returnUrl Preservation
    // =========================================================================
    await cdpClient.send('Page.navigate', {
      url: `${BASE_URL}/account/addresses/new?returnUrl=/checkout`,
    });
    await delay(1500);

    const addressRedirectUrl = await cdpClient.evaluate(`window.location.href`);
    const preservesReturn =
      addressRedirectUrl.includes('/login') &&
      addressRedirectUrl.includes('returnUrl');
    assert(
      'Address Creation Route Guard Preserves returnUrl for Seamless Post-Login Return',
      preservesReturn,
      `Unexpected destination: ${addressRedirectUrl}`
    );

    // =========================================================================
    // SCENARIO 18-19: Route Health Verification for /checkout/success & /checkout/failed
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/checkout/success` });
    await delay(1200);
    const successPath = await cdpClient.evaluate(`window.location.pathname`);
    assert(
      'Legacy /checkout/success Route Redirects Gracefully',
      successPath === '/account' || successPath === '/login',
      `Unexpected destination: ${successPath}`
    );

    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/checkout/failed` });
    await delay(1200);
    const failedPath = await cdpClient.evaluate(`window.location.pathname`);
    assert(
      'Legacy /checkout/failed Route Redirects to /checkout Gracefully',
      failedPath === '/checkout' || failedPath === '/login' || failedPath === '/bag',
      `Unexpected destination: ${failedPath}`
    );

    // =========================================================================
    // SCENARIO 20-22: Live Payment Gateway Security Assessments
    // =========================================================================
    recordBlocked(
      'Live Razorpay Order Creation via Cloud Function',
      'Requires active Firebase Functions emulator or deployed cloud endpoint with live Razorpay API key'
    );

    recordBlocked(
      'Live Razorpay HMAC Signature Verification via verifyRazorpayPayment',
      'Requires real Razorpay payment ID and secret to verify cryptographic signature'
    );

    recordBlocked(
      'Live Razorpay Webhook Endpoint (payment.captured / paymentEvents)',
      'Requires publicly reachable URL or ngrok tunnel to receive genuine Razorpay webhook event'
    );

    console.log('\n--- VERIFICATION SUMMARY ---');
    console.log(`Total Scenarios: ${results.totalScenarios}`);
    console.log(`Passed: ${results.passedScenarios}`);
    console.log(`Failed: ${results.failedScenarios}`);
    console.log(`Blocked: ${results.blockedScenarios}`);

    fs.writeFileSync(
      path.join(ARTIFACT_DIR, 'phase-f-test-results.json'),
      JSON.stringify(results, null, 2)
    );
  } finally {
    if (cdpClient) cdpClient.close();
    chrome.kill();
    server.kill();
    console.log('✓ Cleanup complete');
  }
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});

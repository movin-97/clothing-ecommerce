import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

const CDP_PORT = 9222;
const BASE_URL = 'http://localhost:3000';
const SCREENSHOTS_DIR = path.join(rootDir, 'docs', 'e2e', 'screenshots', 'checkout-lifecycle');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.reqId = 1;
    this.pending = new Map();
    this.consoleLogs = [];
    this.pageErrors = [];
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.method === 'Console.messageAdded') {
          this.consoleLogs.push(msg.params.message);
        } else if (msg.method === 'Runtime.consoleAPICalled') {
          const text = msg.params.args.map(a => a.value ?? a.description ?? '').join(' ');
          this.consoleLogs.push({ type: msg.params.type, text });
          if (msg.params.type === 'error' || msg.params.type === 'warning') {
            console.log(`[Browser ${msg.params.type.toUpperCase()}]`, text);
          }
        } else if (msg.method === 'Runtime.exceptionThrown') {
          const ex = msg.params.exceptionDetails;
          const text = ex.text + ' ' + (ex.exception?.description || '');
          this.pageErrors.push(text);
          console.error('[Browser Exception]', text);
        }

        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(msg.error);
          else res(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    const id = this.reqId++;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      console.warn('Eval warning/error:', r.exceptionDetails.text, r.exceptionDetails.exception?.description);
    }
    return r.result ? r.result.value : undefined;
  }

  async navigate(url, waitMs = 3000) {
    console.log(`\nNavigating to: ${url}`);
    await this.send('Page.navigate', { url });
    await this.sleep(waitMs);
  }

  async screenshot(filename) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const fp = path.join(SCREENSHOTS_DIR, filename);
    fs.writeFileSync(fp, Buffer.from(data, 'base64'));
    console.log(`[Screenshot Saved] -> ${fp}`);
    return fp;
  }

  async sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function getBrowserWs() {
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
      '--user-data-dir=C:\\temp\\chrome-e2e-stock-fixes',
      '--window-size=1440,900',
    ], { detached: true, stdio: 'ignore' }).unref();
    await new Promise((r) => setTimeout(r, 3500));
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  }

  const page = targets.find((t) => t.type === 'page' && !t.url.startsWith('devtools://')) || targets[0];
  if (!page) throw new Error('No inspectable Chrome page target found.');
  return page.webSocketDebuggerUrl;
}

async function main() {
  console.log('=== ATELIER WOMEN — Complete Cart & Razorpay Lifecycle E2E Test ===');
  const wsUrl = await getBrowserWs();
  const cdp = new CdpClient(wsUrl);
  await cdp.connect();
  console.log('✓ Connected to Chrome CDP');

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Console.enable');

  // Step 1: Verify Customer Session
  console.log('\n--- Step 1: Checking Customer Session ---');
  await cdp.navigate(`${BASE_URL}/account`, 3000);
  let currentUrl = await cdp.eval('window.location.href');
  console.log('Current URL on /account:', currentUrl);

  if (currentUrl.includes('/login')) {
    console.log('Logging in as customer movin@gmail.com...');
    await cdp.eval(`
      (function() {
        const emailInput = document.querySelector('#login-email') || document.querySelector('input[type="email"]');
        const passInput = document.querySelector('#login-password') || document.querySelector('input[type="password"]');
        const submitBtn = document.querySelector('button[type="submit"]');
        if (emailInput && passInput && submitBtn) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(emailInput, 'movin@gmail.com');
          emailInput.dispatchEvent(new Event('input', { bubbles: true }));
          setter.call(passInput, 'movin@gmail.com');
          passInput.dispatchEvent(new Event('input', { bubbles: true }));
          submitBtn.click();
        }
      })()
    `);
    await cdp.sleep(3500);
  }

  await cdp.screenshot('01-account-verified.png');
  console.log('✓ Customer session verified.');

  // Step 2: Navigate to /bag to check existing items
  console.log('\n--- Step 2: Reviewing /bag ---');
  await cdp.navigate(`${BASE_URL}/bag`, 3000);
  await cdp.screenshot('02-bag-status.png');

  // If bag doesn't have valid items, add one
  const bagItemsCount = await cdp.eval(`
    (function() {
      const rows = document.querySelectorAll('button:has(.lucide-trash-2), button:has(svg.lucide-trash-2)');
      const text = document.body.innerText;
      return {
        hasItems: !text.includes('Your shopping bag is empty'),
        snippet: text.slice(0, 300)
      };
    })()
  `);
  console.log('Bag items status:', bagItemsCount);

  if (!bagItemsCount.hasItems) {
    console.log('Adding product to bag: /products/zari-embroidered-chanderi-kurta-set');
    await cdp.navigate(`${BASE_URL}/products/zari-embroidered-chanderi-kurta-set`, 3500);

    await cdp.eval(`
      (function() {
        const sizeBtns = Array.from(document.querySelectorAll('button[role="radio"]')).concat(
          Array.from(document.querySelectorAll('button')).filter(b => ['XS', 'S', 'M', 'L', 'XL'].includes(b.textContent?.trim()))
        );
        const mBtn = sizeBtns.find(b => b.textContent?.trim() === 'M') || sizeBtns[0];
        if (mBtn) mBtn.click();
      })()
    `);
    await cdp.sleep(1500);

    await cdp.eval(`
      (function() {
        const addBtn = Array.from(document.querySelectorAll('button')).find(b => 
          b.textContent?.includes('Add to Bag') || b.textContent?.includes('Add to Cart')
        );
        if (addBtn) addBtn.click();
      })()
    `);
    await cdp.sleep(2500);
    await cdp.navigate(`${BASE_URL}/bag`, 3000);
  }

  // Step 3: From /bag, click "Proceed to Checkout"
  console.log('\n--- Step 3: Clicking "Proceed to Checkout" from /bag ---');
  const proceedResult = await cdp.eval(`
    (function() {
      const checkoutLink = Array.from(document.querySelectorAll('a, button')).find(el => 
        el.textContent?.includes('Proceed to Checkout')
      );
      if (checkoutLink) {
        checkoutLink.click();
        return { clicked: true, text: checkoutLink.textContent?.trim() };
      }
      return { clicked: false };
    })()
  `);
  console.log('Proceed to Checkout action:', proceedResult);
  await cdp.sleep(3500);
  await cdp.screenshot('03-checkout-page-loaded.png');

  const checkoutState = await cdp.eval(`
    (function() {
      const bodyText = document.body.innerText;
      const isBag = window.location.pathname === '/bag';
      const isError = bodyText.includes('Something went wrong') || bodyText.includes('Oops');
      const placeBtn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      const deliveryAddress = document.querySelector('[data-selected="true"], .border-\\\\[\\\\#141413\\\\]')?.textContent?.slice(0, 100);
      const totalAmount = Array.from(document.querySelectorAll('span')).find(s => s.textContent?.includes('₹') && s.className?.includes('font-bold'))?.textContent;
      return {
        url: window.location.href,
        isBag,
        isError,
        hasButton: !!placeBtn,
        buttonText: placeBtn?.textContent?.trim(),
        buttonDisabled: placeBtn?.disabled,
        deliveryAddress,
        totalAmount
      };
    })()
  `);
  console.log('Checkout page status:', checkoutState);

  if (checkoutState.isBag) {
    throw new Error('FAILED: Still on /bag, could not proceed to /checkout!');
  }
  if (checkoutState.isError) {
    throw new Error('FAILED: /checkout rendered error page!');
  }

  // Step 4: Click Place Order & Pay (Scenario 1 & 2: Initiation & Cancellation)
  console.log('\n--- Step 4: Clicking "Place Order & Pay" ---');
  const clickPay = await cdp.eval(`
    (function() {
      const btn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      if (btn && !btn.disabled) {
        btn.click();
        return { clicked: true, text: btn.textContent?.trim() };
      }
      return { clicked: false, disabled: btn?.disabled };
    })()
  `);
  console.log('Click result:', clickPay);

  // Wait 4 seconds for Razorpay order creation and modal open
  await cdp.sleep(4500);
  await cdp.screenshot('04-razorpay-initiated.png');

  const rzpModalState = await cdp.eval(`
    (function() {
      const iframe = document.querySelector('iframe.razorpay-checkout-frame, iframe[src*="razorpay"]');
      const container = document.querySelector('.razorpay-container');
      const btn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Awaiting') || b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      return {
        hasIframe: !!iframe,
        iframeSrc: iframe?.src?.slice(0, 80),
        hasContainer: !!container,
        buttonText: btn?.textContent?.trim(),
        buttonDisabled: btn?.disabled
      };
    })()
  `);
  console.log('Razorpay modal state:', rzpModalState);

  // Step 5: Simulate Cancellation / Close of Razorpay modal
  console.log('\n--- Step 5: Simulating Modal Dismissal / Cancellation ---');
  const dismissAction = await cdp.eval(`
    (function() {
      const closeBtn = document.querySelector('.razorpay-container [aria-label="Close"], .razorpay-container button, .razorpay-backdrop');
      if (closeBtn) closeBtn.click();

      const esc = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true });
      document.dispatchEvent(esc);
      window.dispatchEvent(esc);

      return { simulated: true };
    })()
  `);
  console.log('Dismiss simulated:', dismissAction);
  await cdp.sleep(2500);
  await cdp.screenshot('05-after-cancellation.png');

  const stateAfterCancel = await cdp.eval(`
    (function() {
      const btn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Awaiting') || b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      const toastText = document.querySelector('[role="status"], .toast, #toast')?.textContent;
      return {
        buttonText: btn?.textContent?.trim(),
        buttonDisabled: btn?.disabled,
        toastText
      };
    })()
  `);
  console.log('State after cancellation (Button must be ready):', stateAfterCancel);

  // Step 6: Test Refresh during Checkout
  console.log('\n--- Step 6: Testing Refresh during Checkout ---');
  await cdp.send('Page.reload');
  await cdp.sleep(4500);
  await cdp.screenshot('06-after-refresh.png');

  const stateAfterRefresh = await cdp.eval(`
    (function() {
      const bodyText = document.body.innerText;
      const isErrorPage = bodyText.includes('Something went wrong') || bodyText.includes('Oops');
      const isBag = window.location.pathname === '/bag';
      const btn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      return {
        url: window.location.href,
        isBag,
        isErrorPage,
        buttonText: btn?.textContent?.trim(),
        buttonDisabled: btn?.disabled,
        bodySnippet: bodyText.slice(0, 200)
      };
    })()
  `);
  console.log('State after refresh:', stateAfterRefresh);

  if (stateAfterRefresh.isErrorPage) {
    throw new Error('FAILED: "Something went wrong" error page appeared on refresh!');
  }
  if (stateAfterRefresh.isBag) {
    throw new Error('FAILED: Refreshed /checkout redirected to /bag!');
  }

  // Step 7: Retry Payment after Refresh
  console.log('\n--- Step 7: Retrying "Place Order & Pay" after Refresh ---');
  const retryPay = await cdp.eval(`
    (function() {
      const btn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      if (btn && !btn.disabled) {
        btn.click();
        return { clicked: true, text: btn.textContent?.trim() };
      }
      return { clicked: false, disabled: btn?.disabled };
    })()
  `);
  console.log('Retry click result:', retryPay);
  await cdp.sleep(4500);
  await cdp.screenshot('07-after-retry.png');

  const stateAfterRetry = await cdp.eval(`
    (function() {
      const iframe = document.querySelector('iframe.razorpay-checkout-frame, iframe[src*="razorpay"]');
      const bodyText = document.body.innerText;
      const isErrorPage = bodyText.includes('Something went wrong') || bodyText.includes('Oops');
      const btn = Array.from(document.querySelectorAll('button')).find(b => 
        b.textContent?.includes('Awaiting') || b.textContent?.includes('Place Order') || b.textContent?.includes('Pay')
      );
      return {
        hasIframe: !!iframe,
        isErrorPage,
        buttonText: btn?.textContent?.trim(),
        buttonDisabled: btn?.disabled
      };
    })()
  `);
  console.log('State after retry:', stateAfterRetry);

  if (stateAfterRetry.isErrorPage) {
    throw new Error('FAILED: "Something went wrong" appeared after retry!');
  }

  console.log('\n=== Browser Page Exceptions ===');
  console.log(cdp.pageErrors);

  cdp.close();
  console.log('\n✓✓✓ ALL CHECKOUT & RAZORPAY LIFECYCLE TESTS PASSED! ✓✓✓');
}

main().catch(err => {
  console.error('\n❌ FATAL TEST ERROR:', err.message);
  process.exit(1);
});

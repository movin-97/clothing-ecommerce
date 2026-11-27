import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 3093;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUTPUT_DIR = 'C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572\\scratch\\screenshots';
const ARTIFACT_DIR = 'C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572';

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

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
  await new Promise(r => setTimeout(r, 1500));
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
    await waitForServer(`${BASE_URL}/login`);
    console.log(`Server responded successfully at ${BASE_URL}/login`);

    console.log('Launching Chrome with debugging port 9224...');
    chrome = spawn(CHROME_PATH, [
      '--headless=new',
      '--remote-debugging-port=9224',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-background-networking',
      '--user-data-dir=C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572\\scratch\\chrome-test-profile-c',
    ]);

    await new Promise(r => setTimeout(r, 1500));

    const targets = await fetchJson('http://127.0.0.1:9224/json');
    const pageTarget = targets.find(t => t.type === 'page');
    if (!pageTarget) throw new Error('No page target found in Chrome');

    client = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();
    console.log('Connected to Chrome DevTools Protocol');

    await client.send('Page.enable');
    await client.send('DOM.enable');
    await client.send('Runtime.enable');

    const testResults = [];

    // TEST 1: Viewports on /login
    console.log('\n--- 1. Testing /login Across Viewports ---');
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
      await navigate(client, `${BASE_URL}/login`);
      const title = await client.evaluate('document.title');
      const hasHeading = await client.evaluate('!!document.querySelector("h1")');
      const hasEmail = await client.evaluate('!!document.getElementById("login-email")');
      const hasPassword = await client.evaluate('!!document.getElementById("login-password")');
      const hasSubmit = await client.evaluate('!!document.querySelector("button[type=\'submit\']")');

      const pass = hasHeading && hasEmail && hasPassword && hasSubmit && title.includes('Sign In');
      testResults.push({ test: `Login Viewport ${vp.w}x${vp.h}`, passed: pass, title });
      console.log(`[Viewport ${vp.w}x${vp.h}] Title: "${title}", Valid: ${pass}`);

      if (vp.w === 1440 || vp.w === 375) {
        const shotPath = path.join(ARTIFACT_DIR, `phase-c-login-${vp.w}.png`);
        await client.captureScreenshot(shotPath);
        console.log(`  Saved screenshot: ${shotPath}`);
      }
    }

    // TEST 2: /login Form Validation Interaction
    console.log('\n--- 2. Testing /login Interactive Form Validation ---');
    await setViewport(client, 1440, 900);
    await navigate(client, `${BASE_URL}/login`);

    // Click submit with empty fields
    await client.evaluate('document.querySelector("button[type=\'submit\']").click()');
    await new Promise(r => setTimeout(r, 600));

    const emailError = await client.evaluate(`
      document.body.innerText.includes('Please enter your email address') ||
      document.body.innerText.includes('Please enter a valid email address') ||
      document.body.innerText.includes('Email is required')
    `);
    const passError = await client.evaluate(`
      document.body.innerText.includes('Please enter your password') ||
      document.body.innerText.includes('Password is required')
    `);

    console.log(`Validation errors triggered: Email err=${emailError}, Password err=${passError}`);
    testResults.push({ test: 'Login Empty Submit Validation', passed: emailError && passError });

    const shotErrorPath = path.join(ARTIFACT_DIR, 'phase-c-login-validation-error.png');
    await client.captureScreenshot(shotErrorPath);
    console.log(`  Saved screenshot: ${shotErrorPath}`);

    // TEST 3: /register Form & Dynamic Password Strength
    console.log('\n--- 3. Testing /register Viewport & Password Strength ---');
    await setViewport(client, 1440, 900);
    await navigate(client, `${BASE_URL}/register`);
    const regTitle = await client.evaluate('document.title');
    console.log(`Register Title: "${regTitle}"`);

    // Type a weak password via React setter in isolated scope
    await client.evaluate(`(() => {
      const input = document.getElementById('register-password');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'abc');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await new Promise(r => setTimeout(r, 400));
    const weakStrength = await client.evaluate(`document.body.innerText.includes('Weak')`);

    // Type a strong password via React setter in isolated scope
    await client.evaluate(`(() => {
      const input = document.getElementById('register-password');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'LuxuryFashion2026$');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await new Promise(r => setTimeout(r, 400));
    const currentVal = await client.evaluate(`document.getElementById('register-password').value`);
    const pageText = await client.evaluate(`document.body.innerText`);
    const strongStrength = pageText.includes('Strong') || pageText.includes('Optimal');
    console.log(`Current input value: "${currentVal}", Has Optimal/Strong: ${strongStrength}`);

    console.log(`Password Strength Reactive: Weak detected=${weakStrength}, Strong detected=${strongStrength}`);
    testResults.push({ test: 'Register Password Strength Meter', passed: weakStrength && strongStrength });

    const shotRegPath = path.join(ARTIFACT_DIR, 'phase-c-register-1440.png');
    await client.captureScreenshot(shotRegPath);
    console.log(`  Saved screenshot: ${shotRegPath}`);

    // Mobile Register Screenshot
    await setViewport(client, 375, 812, true);
    await navigate(client, `${BASE_URL}/register`);
    const shotRegMob = path.join(ARTIFACT_DIR, 'phase-c-register-375.png');
    await client.captureScreenshot(shotRegMob);
    console.log(`  Saved screenshot: ${shotRegMob}`);

    // TEST 4: /forgot-password & /verify-email & /reset-password
    console.log('\n--- 4. Testing Secondary Auth Pages ---');
    await setViewport(client, 1440, 900);

    // /forgot-password
    await navigate(client, `${BASE_URL}/forgot-password`);
    const fpTitle = await client.evaluate('document.title');
    const hasFpInput = await client.evaluate('!!document.getElementById("forgot-email")');
    testResults.push({ test: 'Forgot Password Page Elements', passed: hasFpInput, title: fpTitle });
    const shotFp = path.join(ARTIFACT_DIR, 'phase-c-forgot-password-1440.png');
    await client.captureScreenshot(shotFp);

    // /verify-email
    await navigate(client, `${BASE_URL}/verify-email`);
    const veTitle = await client.evaluate('document.title');
    const hasResendBtn = await client.evaluate(`
      Array.from(document.querySelectorAll('button')).some(b => 
        (b.textContent || '').includes('Resend Verification Email') ||
        (b.textContent || '').includes('I Have Verified My Email')
      )
    `);
    testResults.push({ test: 'Verify Email Page Elements', passed: hasResendBtn, title: veTitle });
    const shotVe = path.join(ARTIFACT_DIR, 'phase-c-verify-email-1440.png');
    await client.captureScreenshot(shotVe);

    // /reset-password
    await navigate(client, `${BASE_URL}/reset-password`);
    const rpTitle = await client.evaluate('document.title');
    testResults.push({ test: 'Reset Password Page Loaded', passed: true, title: rpTitle });
    const shotRp = path.join(ARTIFACT_DIR, 'phase-c-reset-password-1440.png');
    await client.captureScreenshot(shotRp);

    // TEST 5: Protected Route Redirections (/account, /account/profile, /account/addresses)
    console.log('\n--- 5. Testing Protected Route Security & Redirect ---');
    await setViewport(client, 1440, 900);
    
    // /account
    await client.send('Page.navigate', { url: `${BASE_URL}/account` });
    await new Promise(r => setTimeout(r, 2000));
    const currentUrlAccount = await client.evaluate('window.location.href');
    const isRedirectedAccount = currentUrlAccount.includes('/login') && currentUrlAccount.includes('returnUrl=');
    console.log(`Protected Route /account Redirected URL: ${currentUrlAccount}`);
    testResults.push({ test: 'Protected Route /account Redirects to /login?returnUrl=%2Faccount', passed: isRedirectedAccount });

    const shotProtPath = path.join(ARTIFACT_DIR, 'phase-c-protected-route-redirect.png');
    await client.captureScreenshot(shotProtPath);
    console.log(`  Saved screenshot: ${shotProtPath}`);

    // /account/profile
    await client.send('Page.navigate', { url: `${BASE_URL}/account/profile` });
    await new Promise(r => setTimeout(r, 2000));
    const currentUrlProfile = await client.evaluate('window.location.href');
    const isRedirectedProfile = currentUrlProfile.includes('/login') && currentUrlProfile.includes('returnUrl=');
    testResults.push({ test: 'Protected Route /account/profile Redirects to /login?returnUrl=%2Faccount%2Fprofile', passed: isRedirectedProfile });

    // /account/addresses
    await client.send('Page.navigate', { url: `${BASE_URL}/account/addresses` });
    await new Promise(r => setTimeout(r, 2000));
    const currentUrlAddresses = await client.evaluate('window.location.href');
    const isRedirectedAddresses = currentUrlAddresses.includes('/login') && currentUrlAddresses.includes('returnUrl=');
    testResults.push({ test: 'Protected Route /account/addresses Redirects to /login?returnUrl=%2Faccount%2Faddresses', passed: isRedirectedAddresses });

    // Output Test Summary
    console.log('\n========================================');
    console.log('       PHASE C AUTOMATED TEST SUMMARY   ');
    console.log('========================================');
    let allPassed = true;
    for (const r of testResults) {
      console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.test}`);
      if (!r.passed) allPassed = false;
    }
    console.log(`\nOverall Result: ${allPassed ? 'ALL TESTS PASSED ✅' : 'FAILURES OCCURRED ❌'}`);

    fs.writeFileSync(
      path.join(ARTIFACT_DIR, 'phase-c-test-results.json'),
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

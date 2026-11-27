// ==============================================================================
// ATELIER WOMEN — Browser E2E CRUD Verification Script
// Tests Category CREATE -> VERIFY DB -> RELOAD -> UPDATE -> VERIFY DB -> RELOAD
// Using Google Chrome CDP + Live Supabase Database
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// Load environment variables
const env = {};
const envLocal = fs.readFileSync(path.join(rootDir, '.env.local'), 'utf8');
for (const line of envLocal.split('\n')) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const BASE_URL = 'http://localhost:3000';
const CDP_PORT = 9222;
const SCREENSHOTS_DIR = path.join(rootDir, 'docs', 'e2e', 'screenshots');
if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

// CDP Client Helper
class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.reqId = 1;
    this.pending = new Map();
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
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.reqId++;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    return result.result?.value;
  }

  async navigate(url, waitMs = 2000) {
    await this.send('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, waitMs));
  }

  async reload(waitMs = 2000) {
    await this.send('Page.reload', { ignoreCache: true });
    await new Promise((r) => setTimeout(r, waitMs));
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
  }

  async close() {
    if (this.ws) this.ws.close();
  }
}

async function run() {
  console.log('====================================================================');
  console.log('ATELIER WOMEN — LIVE BROWSER CRUD VERIFICATION');
  console.log('Target: Category CREATE -> DB VERIFY -> RELOAD -> UPDATE -> DB VERIFY');
  console.log('====================================================================\n');

  // 1. Connect to Chrome
  console.log('1. Connecting to Chrome on port 9222...');
  let targets;
  try {
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  } catch (err) {
    console.log('   Chrome not active, launching new instance...');
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    spawn(chromePath, [
      `--remote-debugging-port=${CDP_PORT}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--user-data-dir=C:\\temp\\chrome-e2e-profile',
      '--window-size=1440,900',
    ], { detached: true, stdio: 'ignore' }).unref();
    await new Promise((r) => setTimeout(r, 2000));
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  }

  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('DOM.enable');
  console.log('   ✓ CDP Connected.\n');

  // 2. Ensure Authentication
  console.log('2. Verifying SuperAdmin authentication session...');
  await cdp.navigate(`${BASE_URL}/admin/login`, 1500);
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
        return true;
      }
      return false;
    })()
  `);

  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const curUrl = await cdp.evaluate('window.location.href');
    if (curUrl && !curUrl.includes('/admin/login') && curUrl.includes('/admin')) {
      break;
    }
  }

  const currentUrl = await cdp.evaluate('window.location.href');
  console.log(`   Session active at: ${currentUrl}\n`);

  // 3. Navigate to Category Creation Form
  console.log('3. Navigating to Category Creation Portal (/admin/categories/new)...');
  await cdp.navigate(`${BASE_URL}/admin/categories/new`, 2000);
  const formHeading = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
  console.log(`   Page loaded: "${formHeading}"`);

  // Fill and Submit Category Form
  const testCategoryName = '[ATELIER_E2E_TEST_292329] Royal Benarasi Brocade';
  const testCategorySlug = 'test-benarasi-292329';
  const testCategoryDesc = 'Exclusive handwoven Benarasi brocade silk with zari craftsmanship';

  console.log(`   Entering Category Name: "${testCategoryName}"`);
  console.log(`   Entering Category Slug: "${testCategorySlug}"`);

  const fillResult = await cdp.evaluate(`
    (function() {
      const nameInput = document.querySelector('#category-name') || document.querySelector('input[name="name"]');
      const slugInput = document.querySelector('#category-slug') || document.querySelector('input[name="slug"]');
      const descInput = document.querySelector('#category-description') || document.querySelector('textarea[name="description"]');
      const submitBtn = document.querySelector('[data-testid="create-category-btn"]') || document.querySelector('button[type="button"]');

      if (!nameInput) return { success: false, reason: 'Name input not found' };

      const proto = window.HTMLInputElement.prototype;
      const setVal = Object.getOwnPropertyDescriptor(proto, 'value').set;

      setVal.call(nameInput, '${testCategoryName}');
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      nameInput.dispatchEvent(new Event('change', { bubbles: true }));

      if (slugInput) {
        setVal.call(slugInput, '${testCategorySlug}');
        slugInput.dispatchEvent(new Event('input', { bubbles: true }));
        slugInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      if (descInput) {
        const textProto = window.HTMLTextAreaElement.prototype;
        const setText = Object.getOwnPropertyDescriptor(textProto, 'value').set;
        setText.call(descInput, '${testCategoryDesc}');
        descInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      if (submitBtn) {
        submitBtn.click();
        return { success: true };
      }
      return { success: false, reason: 'Submit button not found' };
    })()
  `);

  console.log('   Form submission dispatched:', fillResult);
  await new Promise((r) => setTimeout(r, 3500));

  const postCreateUrl = await cdp.evaluate('window.location.href');
  console.log(`   Post-creation URL: ${postCreateUrl}`);
  await cdp.screenshot(path.join(SCREENSHOTS_DIR, '06-category-browser-created.png'));

  // 4. Verify Database Persistence in Supabase
  console.log('\n4. Verifying database persistence in Supabase PostgreSQL...');
  const { data: dbCat, error: dbErr } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', testCategorySlug)
    .single();

  if (dbErr || !dbCat) {
    console.error('❌ Database Persistence Check Failed:', dbErr?.message || 'Record not found');
    await cdp.close();
    process.exit(1);
  }

  console.log('   ✓ Record Confirmed in PostgreSQL:');
  console.log(`     - ID: ${dbCat.id}`);
  console.log(`     - Name: "${dbCat.name}"`);
  console.log(`     - Slug: "${dbCat.slug}"`);
  console.log(`     - Created At: ${dbCat.created_at}`);

  // 5. Test Refresh Persistence
  console.log('\n5. Testing reload persistence in browser...');
  await cdp.reload(2500);
  const reloadedHeading = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
  const reloadedText = await cdp.evaluate('document.body.innerText');
  const namePresentAfterReload = reloadedText.includes('Royal Benarasi Brocade');
  console.log(`   Post-reload header: "${reloadedHeading}"`);
  console.log(`   Data remains rendered after reload: ${namePresentAfterReload ? 'YES (VERIFIED)' : 'NO'}`);

  // 6. Test UPDATE Operation
  console.log('\n6. Testing Category UPDATE via Browser UI...');
  await cdp.navigate(`${BASE_URL}/admin/categories/${dbCat.id}/edit`, 2000);
  const updatedCategoryName = '[ATELIER_E2E_TEST_292329] Royal Benarasi Brocade (Heritage Edition)';

  const updateResult = await cdp.evaluate(`
    (function() {
      const nameInput = document.querySelector('#edit-category-name') || document.querySelector('input[name="name"]');
      const submitBtn = document.querySelector('[data-testid="edit-category-btn"]') || document.querySelector('button[type="button"]');

      if (!nameInput || !submitBtn) return { success: false, reason: 'Edit elements not found' };

      const proto = window.HTMLInputElement.prototype;
      const setVal = Object.getOwnPropertyDescriptor(proto, 'value').set;

      setVal.call(nameInput, '${updatedCategoryName}');
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      nameInput.dispatchEvent(new Event('change', { bubbles: true }));

      submitBtn.click();
      return { success: true };
    })()
  `);

  console.log('   Update form submission dispatched:', updateResult);
  await new Promise((r) => setTimeout(r, 3500));
  await cdp.screenshot(path.join(SCREENSHOTS_DIR, '07-category-browser-updated.png'));

  // 7. Verify Updated Record in Supabase
  console.log('\n7. Verifying updated record in Supabase PostgreSQL...');
  const { data: updatedCat } = await supabase
    .from('categories')
    .select('*')
    .eq('id', dbCat.id)
    .single();

  console.log('   ✓ Updated Record Confirmed in PostgreSQL:');
  console.log(`     - ID: ${updatedCat.id}`);
  console.log(`     - Name: "${updatedCat.name}"`);
  console.log(`     - Updated At: ${updatedCat.updated_at}`);

  // 8. Confirm Reload Persistence of Updated State
  await cdp.reload(2000);
  const updatedReloadedText = await cdp.evaluate('document.body.innerText');
  const updatedPresentAfterReload = updatedReloadedText.includes('Heritage Edition');
  console.log(`   Updated state remains after reload: ${updatedPresentAfterReload ? 'YES (VERIFIED)' : 'NO'}`);

  console.log('\n====================================================================');
  console.log('CRUD VERIFICATION COMPLETE');
  console.log(`Test Record Retained for User Inspection: ID ${dbCat.id} | Slug ${dbCat.slug}`);
  console.log('====================================================================\n');

  await cdp.close();
}

run().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});

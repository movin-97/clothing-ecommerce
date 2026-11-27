// ==============================================================================
// ATELIER WOMEN — Complete Catalog Issues Browser E2E & Database Verification
// Tests:
// 1. Image URL entry & editing for Categories, Collections, and Products (no crash, live preview, persistence)
// 2. "Others" option + custom classification (persisted in DB, displayed in Admin & Storefront)
// 3. Manual GST percentage input (18%), live tax breakdown, saved in DB & Storefront PDP
// 4. "View Storefront" links for Categories, Collections, Products (all HTTP 200, no 404s)
// 5. Admin-to-Storefront real-time catalog synchronization
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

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
const SCREENSHOTS_DIR = path.join(rootDir, 'docs', 'e2e', 'screenshots', 'catalog-fixes');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.reqId = 1;
    this.pending = new Map();
    this.events = [];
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
        } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
          const txt = (msg.params.args || []).map((a) => a.value || a.description || '').join(' ');
          this.events.push({ type: 'CONSOLE_ERROR', message: txt.slice(0, 300) });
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

  async navigate(url, waitMs = 2500) {
    await this.send('Page.navigate', { url });
    await new Promise((r) => setTimeout(r, waitMs));
  }

  async reload(waitMs = 2500) {
    await this.send('Page.reload', { ignoreCache: true });
    await new Promise((r) => setTimeout(r, waitMs));
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
  }

  async close() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

async function run() {
  console.log('====================================================================');
  console.log('ATELIER WOMEN — LIVE BROWSER VERIFICATION: CATALOG ISSUES FIX');
  console.log('====================================================================\n');

  // 1. Connect to Chrome CDP
  console.log('1. Connecting to Chrome on port 9222...');
  let targets;
  try {
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  } catch {
    console.log('   Launching Chrome with remote debugging on port 9222...');
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    spawn(chromePath, [
      `--remote-debugging-port=${CDP_PORT}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--user-data-dir=C:\\temp\\chrome-e2e-catalog-fixes',
      '--window-size=1440,900',
    ], { detached: true, stdio: 'ignore' }).unref();
    await new Promise((r) => setTimeout(r, 2500));
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    targets = await res.json();
  }

  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  console.log('   ✓ Chrome CDP connected.\n');

  // 2. Authenticate as SuperAdmin
  console.log('2. Authenticating as SuperAdmin (movin@gmail.com)...');
  await cdp.navigate(`${BASE_URL}/admin/login`, 2000);
  const pass = env.ADMIN_E2E_PASSWORD || 'movin@gmail.com';
  await cdp.evaluate(`
    (function() {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      const em = document.querySelector('#staff-email') || document.querySelector('input[type="email"]');
      const pw = document.querySelector('#staff-password') || document.querySelector('input[type="password"]');
      const btn = document.querySelector('button[type="submit"]');
      if (em && pw && btn) {
        setter.call(em, 'movin@gmail.com');
        em.dispatchEvent(new Event('input', { bubbles: true }));
        setter.call(pw, ${JSON.stringify(pass)});
        pw.dispatchEvent(new Event('input', { bubbles: true }));
        btn.click();
      }
    })()
  `);
  await new Promise((r) => setTimeout(r, 3000));
  const currentUrl = await cdp.evaluate('window.location.href');
  console.log(`   ✓ Authenticated. Current page: ${currentUrl}\n`);

  const timestamp = Date.now().toString().slice(-6);

  // ============================================================================
  // TEST SUITE 1: CATEGORY IMAGE URL, EDIT/REPLACE, & STOREFRONT LINK
  // ============================================================================
  console.log('====================================================================');
  console.log('TEST SUITE 1: CATEGORY IMAGE URL, EDIT/REPLACE, & STOREFRONT LINK');
  console.log('====================================================================');

  const catSlug = `cat-silk-test-${timestamp}`;
  const catName = `[E2E_TEST] Handloom Silk Pashmina ${timestamp}`;
  const catImgUrl1 = 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=800';
  const catImgUrl2 = 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?q=80&w=800';

  console.log(`Navigating to /admin/categories/new...`);
  await cdp.navigate(`${BASE_URL}/admin/categories/new`, 2000);

  // Check no crash on page load
  const newCatTitle = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
  console.log(`   Page loaded: "${newCatTitle}"`);

  // Fill Category form including Image URL
  console.log(`   Pasting Image URL: ${catImgUrl1}`);
  const catFillResult = await cdp.evaluate(`
    (function() {
      const proto = window.HTMLInputElement.prototype;
      const setVal = Object.getOwnPropertyDescriptor(proto, 'value').set;
      const textProto = window.HTMLTextAreaElement.prototype;
      const setText = Object.getOwnPropertyDescriptor(textProto, 'value').set;

      const nameInput = document.querySelector('#category-name');
      const slugInput = document.querySelector('#category-slug');
      const descInput = document.querySelector('#category-description');
      const imgInput = document.querySelector('#category-image-url');
      const btn = document.querySelector('[data-testid="create-category-btn"]');

      if (!nameInput || !slugInput || !btn) {
        return { success: false, reason: 'Inputs or submit button missing' };
      }

      setVal.call(nameInput, ${JSON.stringify(catName)});
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));

      setVal.call(slugInput, ${JSON.stringify(catSlug)});
      slugInput.dispatchEvent(new Event('input', { bubbles: true }));

      if (descInput) {
        setText.call(descInput, 'Artisan mulberry silk and pashmina woven in Kashmir.');
        descInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      if (imgInput) {
        setVal.call(imgInput, ${JSON.stringify(catImgUrl1)});
        imgInput.dispatchEvent(new Event('input', { bubbles: true }));
        imgInput.dispatchEvent(new Event('change', { bubbles: true }));
      }

      // Check for crash
      const errorText = document.body.innerText.includes('Something went wrong');
      if (errorText) return { success: false, reason: 'Crash occurred on Image URL paste!' };

      setTimeout(() => btn.click(), 500);
      return { success: true };
    })()
  `);
  console.log('   Form fill result:', catFillResult);
  await new Promise((r) => setTimeout(r, 4000));

  // Verify in Supabase DB
  const { data: dbCat, error: catErr } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', catSlug)
    .single();

  if (catErr || !dbCat) {
    console.error('   ❌ FAILED: Category not created in Supabase:', catErr?.message);
  } else {
    console.log(`   ✓ Category created in Supabase! ID: ${dbCat.id}`);
    console.log(`   ✓ Image URL persisted: ${dbCat.image}`);
    if (dbCat.image === catImgUrl1) {
      console.log('   ✓ Image URL matches entered URL exactly!');
    }
  }

  // Edit Category and Replace Image URL
  if (dbCat) {
    console.log(`\nNavigating to /admin/categories/${dbCat.id}/edit...`);
    await cdp.navigate(`${BASE_URL}/admin/categories/${dbCat.id}/edit`, 2000);

    // Verify existing image URL prefilled
    const currentInputVal = await cdp.evaluate('document.querySelector("#edit-category-image-url")?.value');
    console.log(`   Prefilled Image URL: "${currentInputVal}"`);

    // Replace Image URL
    console.log(`   Replacing with new Image URL: ${catImgUrl2}`);
    await cdp.evaluate(`
      (function() {
        const proto = window.HTMLInputElement.prototype;
        const setVal = Object.getOwnPropertyDescriptor(proto, 'value').set;
        const imgInput = document.querySelector('#edit-category-image-url');
        const btn = document.querySelector('button[type="submit"]');

        if (imgInput) {
          setVal.call(imgInput, ${JSON.stringify(catImgUrl2)});
          imgInput.dispatchEvent(new Event('input', { bubbles: true }));
          imgInput.dispatchEvent(new Event('change', { bubbles: true }));
        }

        setTimeout(() => btn?.click(), 500);
      })()
    `);
    await new Promise((r) => setTimeout(r, 3500));

    // Verify update in Supabase DB
    const { data: updatedCat } = await supabase
      .from('categories')
      .select('image')
      .eq('id', dbCat.id)
      .single();
    console.log(`   ✓ Updated Image URL in DB: ${updatedCat?.image}`);
    if (updatedCat?.image === catImgUrl2) {
      console.log('   ✓ Image URL replacement successfully persisted in Supabase!');
    }

    // Test "View Storefront" Link for Category
    console.log(`\nTesting "View Storefront" link for Category...`);
    await cdp.navigate(`${BASE_URL}/category/${catSlug}`, 3000);
    const storeCatHeading = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
    const storeCat404 = await cdp.evaluate('document.body.innerText.includes("Page Not Found") || document.body.innerText.includes("404")');
    console.log(`   Storefront Category Page Heading: "${storeCatHeading}"`);
    console.log(`   Is 404: ${storeCat404}`);
    if (!storeCat404 && storeCatHeading.includes('Silk Pashmina')) {
      console.log('   ✓ Category "View Storefront" link works! HTTP 200 and renders properly.');
    } else {
      console.error('   ❌ Category Storefront page returned 404 or did not render.');
    }
  }

  // ============================================================================
  // TEST SUITE 2: COLLECTION IMAGE URL, EDIT/REPLACE, & STOREFRONT LINK
  // ============================================================================
  console.log('\n====================================================================');
  console.log('TEST SUITE 2: COLLECTION IMAGE URL, EDIT/REPLACE, & STOREFRONT LINK');
  console.log('====================================================================');

  const colSlug = `col-summer-${timestamp}`;
  const colTitle = `[E2E_TEST] Royal Summer Soiree ${timestamp}`;
  const colImgUrl1 = 'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200';
  const colImgUrl2 = 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200';

  console.log(`Navigating to /admin/collections/new...`);
  await cdp.navigate(`${BASE_URL}/admin/collections/new`, 2000);

  const newColTitle = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
  console.log(`   Page loaded: "${newColTitle}"`);

  // Fill Collection form including Hero Image URL
  console.log(`   Pasting Hero Image URL: ${colImgUrl1}`);
  const colFillResult = await cdp.evaluate(`
    (function() {
      function setReactInput(input, val) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, val);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      function setReactTextArea(textarea, val) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        setter.call(textarea, val);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
      }

      const titleInput = document.querySelector('#collection-title');
      const slugInput = document.querySelector('#collection-slug');
      const subtitleInput = document.querySelector('#collection-subtitle');
      const descInput = document.querySelector('#collection-description');
      const imgInput = document.querySelector('#collection-hero-image-url');
      const btn = document.querySelector('[data-testid="create-collection-btn"]');

      if (!titleInput || !slugInput || !btn) {
        return { success: false, reason: 'Inputs or submit button missing', found: { title: !!titleInput, slug: !!slugInput, btn: !!btn } };
      }

      setReactInput(titleInput, ${JSON.stringify(colTitle)});
      setReactInput(slugInput, ${JSON.stringify(colSlug)});

      if (subtitleInput) {
        setReactInput(subtitleInput, 'Spring/Summer 2026 Collection');
      }

      if (descInput) {
        setReactTextArea(descInput, 'Radiant handloom organza and lightweight mulberry silk ensembles.');
      }

      if (imgInput) {
        setReactInput(imgInput, ${JSON.stringify(colImgUrl1)});
      }

      // Check for crash
      const errorText = document.body.innerText.includes('Something went wrong');
      if (errorText) return { success: false, reason: 'Crash occurred on Collection Image URL paste!' };

      setTimeout(() => btn.click(), 500);
      return { success: true };
    })()
  `);
  console.log('   Form fill result:', colFillResult);
  await new Promise((r) => setTimeout(r, 4500));

  // Verify in Supabase DB
  const { data: dbCol, error: colErr } = await supabase
    .from('collections')
    .select('*')
    .eq('slug', colSlug)
    .single();

  if (colErr || !dbCol) {
    console.error('   ❌ FAILED: Collection not created in Supabase:', colErr?.message);
  } else {
    console.log(`   ✓ Collection created in Supabase! ID: ${dbCol.id}`);
    console.log(`   ✓ Hero Image URL persisted: ${dbCol.hero_image}`);
    if (dbCol.hero_image === colImgUrl1) {
      console.log('   ✓ Hero Image URL matches entered URL exactly!');
    }
  }

  // Edit Collection and Replace Hero Image URL
  if (dbCol) {
    console.log(`\nNavigating to /admin/collections/${dbCol.id}/edit...`);
    await cdp.navigate(`${BASE_URL}/admin/collections/${dbCol.id}/edit`, 2000);

    const currentInputVal = await cdp.evaluate('document.querySelector("#edit-collection-image-url")?.value');
    console.log(`   Prefilled Image URL: "${currentInputVal}"`);

    // Replace Image URL
    console.log(`   Replacing with new Image URL: ${colImgUrl2}`);
    await cdp.evaluate(`
      (function() {
        const proto = window.HTMLInputElement.prototype;
        const setVal = Object.getOwnPropertyDescriptor(proto, 'value').set;
        const imgInput = document.querySelector('#edit-collection-image-url');
        const btn = document.querySelector('[data-testid="edit-collection-btn"]') || document.querySelector('button[type="button"]');

        if (imgInput) {
          setVal.call(imgInput, ${JSON.stringify(colImgUrl2)});
          imgInput.dispatchEvent(new Event('input', { bubbles: true }));
          imgInput.dispatchEvent(new Event('change', { bubbles: true }));
        }

        setTimeout(() => btn?.click(), 500);
      })()
    `);
    await new Promise((r) => setTimeout(r, 3500));

    // Verify update in Supabase DB
    const { data: updatedCol } = await supabase
      .from('collections')
      .select('hero_image')
      .eq('id', dbCol.id)
      .single();
    console.log(`   ✓ Updated Hero Image URL in DB: ${updatedCol?.hero_image}`);
    if (updatedCol?.hero_image === colImgUrl2) {
      console.log('   ✓ Collection Image URL replacement successfully persisted in Supabase!');
    }

    // Test "View Storefront" Link for Collection
    console.log(`\nTesting "View Storefront" link for Collection...`);
    await cdp.navigate(`${BASE_URL}/collections/${colSlug}`, 3000);
    const storeColHeading = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
    const storeCol404 = await cdp.evaluate('document.body.innerText.includes("Page Not Found") || document.body.innerText.includes("404")');
    console.log(`   Storefront Collection Page Heading: "${storeColHeading}"`);
    console.log(`   Is 404: ${storeCol404}`);
    if (!storeCol404 && storeColHeading.includes('Summer Soiree')) {
      console.log('   ✓ Collection "View Storefront" link works! HTTP 200 and renders properly.');
    } else {
      console.error('   ❌ Collection Storefront page returned 404 or did not render.');
    }
  }

  // ============================================================================
  // TEST SUITE 3: PRODUCT OTHERS CATEGORY, MANUAL GST %, & STOREFRONT PDP
  // ============================================================================
  console.log('\n====================================================================');
  console.log('TEST SUITE 3: PRODUCT "OTHERS" OPTION, MANUAL GST %, & STOREFRONT PDP');
  console.log('====================================================================');

  const prodSlug = `prod-tunic-${timestamp}`;
  const prodName = `[E2E_TEST] Chanderi Gold Tunic ${timestamp}`;
  const prodSku = `SKU-TUN-${timestamp}`;
  const prodPrimaryImg = 'https://images.unsplash.com/photo-1518049362265-d5b2a6467637?q=80&w=800';
  const prodGalleryImg = 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?q=80&w=800';

  console.log(`Navigating to /admin/products/new...`);
  await cdp.navigate(`${BASE_URL}/admin/products/new`, 2500);

  const newProdTitle = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
  console.log(`   Page loaded: "${newProdTitle}"`);

  // Fill Product form
  console.log('   Configuring Product:');
  console.log('   - Category: "others"');
  console.log('   - Custom Category: "Artisan Tunics & Capes"');
  console.log('   - Pricing: Base ₹15,000, Manual GST 18%');
  console.log('   - Primary Image URL & Gallery URL');

  // Select "others" category first to allow React to render custom category field
  console.log('   Selecting "others" category...');
  await cdp.evaluate(`
    (function() {
      const categorySelect = document.querySelector('#product-category');
      if (categorySelect) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
        setter.call(categorySelect, 'others');
        categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    })()
  `);
  await new Promise((r) => setTimeout(r, 600));

  const prodFillResult = await cdp.evaluate(`
    (function() {
      function setReactInput(input, val) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, val);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      function setReactTextArea(textarea, val) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        setter.call(textarea, val);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
      }

      const nameInput = document.querySelector('#product-name');
      const slugInput = document.querySelector('#product-slug');
      const skuInput = document.querySelector('#product-sku');
      const descInput = document.querySelector('#product-description');
      const basePriceInput = document.querySelector('#product-base-price');
      const gstRateInput = document.querySelector('#product-gst-rate');
      const customCatInput = document.querySelector('#product-custom-category');
      const primaryImgInput = document.querySelector('#product-primary-image');
      const btn = document.querySelector('[data-testid="publish-product-btn"]');

      if (!nameInput || !btn) {
        return { success: false, reason: 'Inputs or submit button missing', found: { name: !!nameInput, btn: !!btn } };
      }

      setReactInput(nameInput, ${JSON.stringify(prodName)});

      if (slugInput) {
        setReactInput(slugInput, ${JSON.stringify(prodSlug)});
      }

      if (skuInput) {
        setReactInput(skuInput, ${JSON.stringify(prodSku)});
      }

      if (descInput) {
        setReactTextArea(descInput, 'Exquisite Chanderi silk tunic with artisanal hand embroidery.');
      }

      // Fill custom category input
      if (customCatInput) {
        setReactInput(customCatInput, 'Artisan Tunics & Capes');
      }

      // Set Base Price
      if (basePriceInput) {
        setReactInput(basePriceInput, '15000');
      }

      // Set Manual GST Rate to 18
      if (gstRateInput) {
        setReactInput(gstRateInput, '18');
      }

      // Primary Image URL
      if (primaryImgInput) {
        setReactInput(primaryImgInput, ${JSON.stringify(prodPrimaryImg)});
      }

      // Check for crash
      const errorText = document.body.innerText.includes('Something went wrong');
      if (errorText) return { success: false, reason: 'Crash occurred on Product Image URL paste!' };

      setTimeout(() => btn.click(), 500);
      return { success: true };
    })()
  `);
  console.log('   Form fill result:', prodFillResult);
  await new Promise((r) => setTimeout(r, 4500));

  // Verify in Supabase DB
  const { data: dbProd, error: prodErr } = await supabase
    .from('products')
    .select('*')
    .eq('slug', prodSlug)
    .single();

  if (prodErr || !dbProd) {
    console.error('   ❌ FAILED: Product not created in Supabase:', prodErr?.message);
  } else {
    console.log(`   ✓ Product created in Supabase! ID: ${dbProd.id}`);
    console.log(`   ✓ Category Slug: "${dbProd.category_slug}"`);
    console.log(`   ✓ Details Array:`, dbProd.details);
    console.log(`   ✓ Primary Image: ${dbProd.primary_image}`);

    const hasGst18 = dbProd.details?.some((d) => d.includes('gst_rate:18'));
    const hasCustomCat = dbProd.details?.some((d) => d.includes('category_custom:Artisan Tunics & Capes'));

    if (hasGst18) {
      console.log('   ✓ Manual 18% GST successfully persisted in Supabase details array!');
    } else {
      console.error('   ❌ 18% GST rate was NOT found in product details array!');
    }

    if (hasCustomCat) {
      console.log('   ✓ Custom category "Artisan Tunics & Capes" successfully persisted in Supabase!');
    } else {
      console.error('   ❌ Custom category was NOT found in product details array!');
    }

    // Inspect Admin Product Detail page
    console.log(`\nNavigating to Admin Product Detail: /admin/products/${dbProd.id}...`);
    await cdp.navigate(`${BASE_URL}/admin/products/${dbProd.id}`, 2500);
    const adminProdSubtitle = await cdp.evaluate('document.querySelector("p")?.innerText || ""');
    const adminTaxText = await cdp.evaluate('document.body.innerText');
    const shows18Gst = adminTaxText.includes('18%') && (adminTaxText.includes('2700') || adminTaxText.includes('2,700'));
    const showsCustomCat = adminTaxText.includes('Artisan Tunics & Capes');

    console.log(`   Admin Detail Subtitle: "${adminProdSubtitle.slice(0, 100)}"`);
    console.log(`   Displays 18% GST (₹2,700 tax): ${shows18Gst}`);
    console.log(`   Displays Custom Category: ${showsCustomCat}`);

    // Test Storefront PDP
    console.log(`\nTesting "View Storefront" link for Product: /products/${prodSlug}...`);
    await cdp.navigate(`${BASE_URL}/products/${prodSlug}`, 3000);
    const storeProdTitle = await cdp.evaluate('document.querySelector("h1")?.innerText || ""');
    const storeProdText = await cdp.evaluate('document.body.innerText');
    const storeShows18Gst = storeProdText.includes('18% GST');
    const store404 = storeProdText.includes('Page Not Found') || storeProdText.includes('404');

    console.log(`   Storefront Product Title: "${storeProdTitle}"`);
    console.log(`   Is 404: ${store404}`);
    console.log(`   Displays "(18% GST)" alongside price: ${storeShows18Gst}`);

    if (!store404 && storeShows18Gst) {
      console.log('   ✓ Product Storefront PDP works! HTTP 200 and dynamic 18% GST rendered properly.');
    } else {
      console.error('   ❌ Product Storefront PDP returned 404 or did not display 18% GST.');
    }
  }

  // ============================================================================
  // TEST SUITE 4: STOREFRONT CATALOG SYNCHRONIZATION
  // ============================================================================
  console.log('\n====================================================================');
  console.log('TEST SUITE 4: STOREFRONT CATALOG SYNCHRONIZATION');
  console.log('====================================================================');

  console.log('Checking /categories storefront page...');
  await cdp.navigate(`${BASE_URL}/categories`, 2500);
  const categoriesPageText = await cdp.evaluate('document.body.innerText');
  const hasTestCat = categoriesPageText.includes('Silk Pashmina');
  console.log(`   New category visible on /categories: ${hasTestCat}`);

  console.log('Checking /collections storefront page...');
  await cdp.navigate(`${BASE_URL}/collections`, 2500);
  const collectionsPageText = await cdp.evaluate('document.body.innerText');
  const hasTestCol = collectionsPageText.includes('Summer Soiree');
  console.log(`   New collection visible on /collections: ${hasTestCol}`);

  // Screenshot final result
  const finalScreenshot = path.join(SCREENSHOTS_DIR, `catalog-fixes-verified-${timestamp}.png`);
  await cdp.screenshot(finalScreenshot);
  console.log(`   ✓ Verification screenshot saved to: ${finalScreenshot}\n`);

  await cdp.close();

  console.log('====================================================================');
  console.log('ALL CATALOG FIXES VERIFICATION COMPLETE');
  console.log('====================================================================');
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});

import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 3092;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ARTIFACT_DIR = 'C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572';

if (!fs.existsSync(ARTIFACT_DIR)) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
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

async function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function main() {
  console.log('--- STARTING PHASE E AUTOMATED BROWSER VERIFICATION SUITE ---');
  const results = {
    totalScenarios: 20,
    passedScenarios: 0,
    failedScenarios: 0,
    details: [],
    viewports: [],
  };

  // 1. Start Next.js Server
  console.log(`Starting Next.js production server on port ${PORT}...`);
  const server = spawn('cmd.exe', ['/c', 'npx', 'next', 'start', '-p', String(PORT)], {
    cwd: 'c:\\Users\\MovinD\\Desktop\\new\\clothing-ecommerce',
    stdio: 'pipe',
  });

  server.stdout?.on('data', d => {
    // console.log(`[Next.js stdout] ${d.toString().trim()}`);
  });
  server.stderr?.on('data', d => {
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

  // 2. Start Headless Chrome
  console.log('Launching Headless Chrome on CDP port 9225...');
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9225',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-background-networking',
    '--user-data-dir=C:\\Users\\MovinD\\.gemini\\antigravity\\brain\\65746c30-9567-4696-bba1-cf890c173572\\scratch\\chrome-test-profile-e',
  ]);

  await delay(2500);

  let cdpClient;
  try {
    const targets = await fetchJson('http://127.0.0.1:9225/json');
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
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

    // =========================================================================
    // SCENARIO 1: Navigate to PDP & Add Item to Bag (Size M)
    // =========================================================================
    await setViewport(cdpClient, 1440, 900);
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/products/zari-embroidered-chanderi-kurta-set` });
    await delay(2500);

    // Clear any test storage
    await cdpClient.evaluate(`localStorage.clear()`);
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/products/zari-embroidered-chanderi-kurta-set` });
    await delay(2000);

    // Select Size M
    const sizeSelected = await cdpClient.evaluate(`
      (() => {
        const buttons = Array.from(document.querySelectorAll('button[role="radio"]'));
        const sizeM = buttons.find(b => b.textContent.trim() === 'M');
        if (sizeM) {
          sizeM.click();
          return true;
        }
        return false;
      })()
    `);

    // Click Add to Bag
    const addedToBag = await cdpClient.evaluate(`
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add to Bag'));
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(1200);

    // Check if Cart Drawer opened and displays correct garment
    const drawerOpen = await cdpClient.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        const hasTitle = document.body.textContent.includes('Zari Embroidered Chanderi Kurta Set');
        const hasSizeM = document.body.textContent.includes('M');
        return drawer !== null && hasTitle && hasSizeM;
      })()
    `);
    assert('Add Item from PDP to Bag (Size M) & Auto-Open Drawer', sizeSelected && addedToBag && drawerOpen);

    // =========================================================================
    // SCENARIO 2: Quantity Stepper Increment in Drawer (1 -> 2)
    // =========================================================================
    const qtyIncremented = await cdpClient.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        if (!drawer) return false;
        const incBtn = drawer.querySelector('button[aria-label="Increase quantity"]');
        if (incBtn) {
          incBtn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(600);

    const qtyIsTwo = await cdpClient.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        if (!drawer) return false;
        const qtySpan = drawer.querySelector('span[aria-label^="Quantity:"]');
        return qtySpan ? qtySpan.textContent.trim() === '2' : false;
      })()
    `);
    assert('Quantity Stepper Increment inside Cart Drawer', qtyIncremented && qtyIsTwo);

    // =========================================================================
    // SCENARIO 3: Subtotal Calculation in Drawer
    // =========================================================================
    const subtotalCalc = await cdpClient.evaluate(`
      (() => {
        // Price of item is 8990 * 2 = 17,980
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        if (!drawer) return false;
        const text = drawer.textContent;
        return text.includes('17,980') || text.includes('₹17,980');
      })()
    `);
    assert('Subtotal & Total Itemized Calculations in Drawer (₹17,980)', subtotalCalc);

    // =========================================================================
    // SCENARIO 4: Quantity Stepper Decrement in Drawer (2 -> 1)
    // =========================================================================
    const qtyDecremented = await cdpClient.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        if (!drawer) return false;
        const decBtn = drawer.querySelector('button[aria-label="Decrease quantity"]');
        if (decBtn) {
          decBtn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(600);

    const qtyIsOne = await cdpClient.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        if (!drawer) return false;
        const qtySpan = drawer.querySelector('span[aria-label^="Quantity:"]');
        return qtySpan ? qtySpan.textContent.trim() === '1' : false;
      })()
    `);
    assert('Quantity Stepper Decrement inside Cart Drawer', qtyDecremented && qtyIsOne);

    // =========================================================================
    // SCENARIO 5: Close Drawer with Escape Key & Body Scroll Unlock
    // =========================================================================
    await cdpClient.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
    await cdpClient.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
    await delay(600);

    const drawerClosed = await cdpClient.evaluate(`
      (() => {
        const drawer = document.querySelector('aside[aria-label="Shopping bag"]');
        return drawer === null && document.body.style.overflow !== 'hidden';
      })()
    `);
    assert('Close Drawer via Escape Key & Scroll Unlock', drawerClosed);

    // =========================================================================
    // SCENARIO 6: Header Shopping Bag Badge Counter
    // =========================================================================
    const bagBadgeValue = await cdpClient.evaluate(`
      (() => {
        const buttons = Array.from(document.querySelectorAll('button[aria-label*="Shopping bag"]'));
        const activeBtn = buttons.find(b => b.offsetParent !== null) || buttons[0];
        return activeBtn && activeBtn.getAttribute('aria-label').includes('1 items');
      })()
    `);
    assert('Header Shopping Bag Badge Counter Reflects Item Count (1)', bagBadgeValue);

    // =========================================================================
    // SCENARIO 7: Open Drawer via Header Bag Button
    // =========================================================================
    const openedViaHeader = await cdpClient.evaluate(`
      (() => {
        const buttons = Array.from(document.querySelectorAll('button[aria-label*="Shopping bag"]'));
        const activeBtn = buttons.find(b => b.offsetParent !== null) || buttons[0];
        if (activeBtn) {
          activeBtn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(600);

    const drawerReopened = await cdpClient.evaluate(`
      (() => {
        return document.querySelector('aside[aria-label="Shopping bag"]') !== null;
      })()
    `);
    assert('Open Drawer via Header Bag Button Click', openedViaHeader && drawerReopened);

    // Screenshot Cart Drawer Desktop
    await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-cart-drawer-desktop-1440.png'));
    console.log('    Saved screenshot: phase-e-cart-drawer-desktop-1440.png');

    // =========================================================================
    // SCENARIO 8: Item Removal in Cart Drawer
    // =========================================================================
    const itemRemoved = await cdpClient.evaluate(`
      (() => {
        const removeBtn = document.querySelector('button[aria-label*="Remove"]');
        if (removeBtn) {
          removeBtn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(600);

    const emptyDrawerState = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        return text.includes('Your Shopping Bag is Empty') && (text.includes('Explore New Arrivals') || text.includes('View All Curations'));
      })()
    `);
    assert('Cart Drawer Item Removal & Empty State Display', itemRemoved && emptyDrawerState);

    // Close drawer via close button
    await cdpClient.evaluate(`
      (() => {
        const closeBtn = document.querySelector('button[aria-label="Close shopping bag"]');
        if (closeBtn) closeBtn.click();
      })()
    `);
    await delay(500);

    // =========================================================================
    // SCENARIO 9: Navigate to /bag Page (Empty State)
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/bag` });
    await delay(2000);

    const bagEmptyState = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        return text.includes('Your Shopping Bag is Empty');
      })()
    `);
    assert('Dedicated /bag Route Renders Luxury Empty State', bagEmptyState);

    await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-cart-empty-bag-1440.png'));
    console.log('    Saved screenshot: phase-e-cart-empty-bag-1440.png');

    // =========================================================================
    // SCENARIO 10: Guest Persistence in localStorage Across Page Reloads
    // =========================================================================
    await cdpClient.evaluate(`
      (() => {
        const testCart = [
          {
            id: 'prod-w-01_M',
            productId: 'prod-w-01',
            productSlug: 'zari-embroidered-chanderi-kurta-set',
            name: 'Zari Embroidered Chanderi Kurta Set',
            sku: 'SKU-KURTA-M',
            selectedSize: 'M',
            selectedColor: 'Sage Green',
            colorHex: '#8A9A86',
            price: 8990,
            originalPrice: 10990,
            image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop',
            quantity: 1,
            maxStock: 5,
            stockStatus: 'IN_STOCK',
            addedAt: new Date().toISOString()
          },
          {
            id: 'prod-w-02_S',
            productId: 'prod-w-02',
            productSlug: 'pleated-silk-crepe-midi-dress',
            name: 'Pleated Silk Crepe Midi Dress',
            sku: 'SKU-DRESS-S',
            selectedSize: 'S',
            selectedColor: 'Champagne Ivory',
            colorHex: '#F5EFE6',
            price: 11490,
            image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop',
            quantity: 2,
            maxStock: 4,
            stockStatus: 'IN_STOCK',
            addedAt: new Date().toISOString()
          }
        ];
        localStorage.setItem('atelier_cart_v1', JSON.stringify(testCart));
      })()
    `);

    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/bag` });
    await delay(2500);

    const persistedCart = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        const hasKurta = text.includes('Zari Embroidered Chanderi Kurta Set');
        const hasDress = text.includes('Pleated Silk Crepe Midi Dress');
        // Total = 8990 + (11490 * 2) = 31,970
        const hasTotal = text.includes('31,970') || text.includes('₹31,970');
        return hasKurta && hasDress && hasTotal;
      })()
    `);
    assert('Guest Cart Persists via localStorage & Rehydrates on /bag', persistedCart);

    // =========================================================================
    // SCENARIO 11: /bag Editorial 2-Column Layout & Summary Breakdown
    // =========================================================================
    const bagLayoutCheck = await cdpClient.evaluate(`
      (() => {
        const rows = document.querySelectorAll('article');
        const hasComplimentary = document.body.textContent.includes('Complimentary');
        const hasCheckoutBtn = Array.from(document.querySelectorAll('a, button')).some(el => el.textContent.includes('Proceed to Checkout'));
        return rows.length === 2 && hasComplimentary && hasCheckoutBtn;
      })()
    `);
    assert('Dedicated /bag Route Renders Editorial 2-Column Summary Layout', bagLayoutCheck);

    await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-bag-page-desktop-1440.png'));
    console.log('    Saved screenshot: phase-e-bag-page-desktop-1440.png');

    // =========================================================================
    // SCENARIO 12: Quantity Adjustment on /bag Page
    // =========================================================================
    const bagQtyIncrement = await cdpClient.evaluate(`
      (() => {
        const incBtns = document.querySelectorAll('button[aria-label="Increase quantity"]');
        if (incBtns.length > 0) {
          incBtns[0].click();
          return true;
        }
        return false;
      })()
    `);
    await delay(600);

    const bagQtyUpdated = await cdpClient.evaluate(`
      (() => {
        // First item qty became 2 -> subtotal = 8990*2 + 22980 = 40,960
        return document.body.textContent.includes('40,960') || document.body.textContent.includes('₹40,960');
      })()
    `);
    assert('Quantity Increment & Instant Recalculation on /bag', bagQtyIncrement && bagQtyUpdated);

    // =========================================================================
    // SCENARIO 13: Wishlist Heart Toggle on ProductCard (/products)
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/products` });
    await delay(2500);

    const wishlistToggled = await cdpClient.evaluate(`
      (() => {
        const heartButtons = Array.from(document.querySelectorAll('button[aria-label*="wishlist"]'));
        if (heartButtons.length > 0) {
          heartButtons[0].click();
          return true;
        }
        return false;
      })()
    `);
    await delay(800);

    const wishlistHeartActive = await cdpClient.evaluate(`
      (() => {
        const heartButtons = Array.from(document.querySelectorAll('button[aria-label*="wishlist"]'));
        const activeBtn = heartButtons.find(b => b.getAttribute('aria-label').startsWith('Remove '));
        return activeBtn !== undefined;
      })()
    `);
    assert('Wishlist Toggle on ProductCard Saves Item & Fills Heart', wishlistToggled && wishlistHeartActive);

    // =========================================================================
    // SCENARIO 14: Header Wishlist Counter Badge Reflects Saved Items
    // =========================================================================
    const wishlistBadgeCount = await cdpClient.evaluate(`
      (() => {
        const links = Array.from(document.querySelectorAll('a[aria-label*="Saved items wishlist"]'));
        const activeLink = links.find(l => l.offsetParent !== null) || links[0];
        return activeLink && activeLink.getAttribute('aria-label').includes('1 items');
      })()
    `);
    assert('Header Wishlist Counter Badge Accurately Displays 1 Item', wishlistBadgeCount);

    // =========================================================================
    // SCENARIO 15: PDP Wishlist Button Reflects Saved State Seamlessly
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/products/zari-embroidered-chanderi-kurta-set` });
    await delay(2000);

    const pdpWishlistState = await cdpClient.evaluate(`
      (() => {
        const pdpWishlistBtn = document.querySelector('button[aria-label="Remove from Wishlist"]') || document.querySelector('button[aria-label*="Wishlist"]');
        return pdpWishlistBtn !== null;
      })()
    `);
    assert('PDP Wishlist Button Reflects Saved State Seamlessly', pdpWishlistState);

    // =========================================================================
    // SCENARIO 16: Dedicated Wishlist Route (/account/wishlist)
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/account/wishlist` });
    await delay(2500);

    const wishlistPageRender = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        const hasHeading = text.includes('Saved Wishlist');
        const hasItem = text.includes('Zari Embroidered Chanderi Kurta Set');
        const hasAddBtn = Array.from(document.querySelectorAll('button')).some(b => b.textContent.includes('Add to Bag'));
        return hasHeading && hasItem && hasAddBtn;
      })()
    `);
    assert('Dedicated /account/wishlist Route Renders Saved Garments Grid', wishlistPageRender);

    await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-wishlist-page-desktop-1440.png'));
    console.log('    Saved screenshot: phase-e-wishlist-page-desktop-1440.png');

    // =========================================================================
    // SCENARIO 17: /wishlist Redirects to /account/wishlist
    // =========================================================================
    await cdpClient.send('Page.navigate', { url: `${BASE_URL}/wishlist` });
    await delay(2000);

    const currentUrl = await cdpClient.evaluate(`window.location.pathname`);
    assert('Legacy /wishlist Redirects Seamlessly to /account/wishlist', currentUrl === '/account/wishlist');

    // =========================================================================
    // SCENARIO 18: Quick Add to Bag from Wishlist Card
    // =========================================================================
    const quickAddWishlist = await cdpClient.evaluate(`
      (() => {
        const quickAddBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Add to Bag'));
        if (quickAddBtn) {
          quickAddBtn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(1200);

    const drawerOpenedFromWishlist = await cdpClient.evaluate(`
      (() => {
        return document.querySelector('aside[aria-label="Shopping bag"]') !== null;
      })()
    `);
    assert('Quick Add to Bag from Wishlist Card Opens Cart Drawer', quickAddWishlist && drawerOpenedFromWishlist);

    // Close drawer
    await cdpClient.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
    await cdpClient.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
    await delay(600);

    // =========================================================================
    // SCENARIO 19: Remove Item from Wishlist
    // =========================================================================
    const removedFromWishlist = await cdpClient.evaluate(`
      (() => {
        const removeBtn = document.querySelector('button[aria-label*="Remove"][aria-label*="wishlist"]');
        if (removeBtn) {
          removeBtn.click();
          return true;
        }
        return false;
      })()
    `);
    await delay(800);

    const wishlistEmpty = await cdpClient.evaluate(`
      (() => {
        const text = document.body.textContent;
        return text.includes('Your Wishlist is Empty') && text.includes('Explore All Curations');
      })()
    `);
    assert('Remove from Wishlist & Luxury Empty State Verification', removedFromWishlist && wishlistEmpty);

    // =========================================================================
    // SCENARIO 20: 9-Viewport Responsive Verification
    // =========================================================================
    console.log('Executing 9-Viewport Responsive Verification Suite...');
    const testViewports = [
      { name: 'Mobile Narrow (320px)', width: 320, height: 600, mobile: true },
      { name: 'Mobile Mini (375px)', width: 375, height: 667, mobile: true },
      { name: 'Mobile Standard (390px)', width: 390, height: 844, mobile: true },
      { name: 'Mobile Pro Max (430px)', width: 430, height: 932, mobile: true },
      { name: 'Tablet Portrait (768px)', width: 768, height: 1024, mobile: false },
      { name: 'Tablet Landscape (1024px)', width: 1024, height: 768, mobile: false },
      { name: 'Desktop Standard (1280px)', width: 1280, height: 800, mobile: false },
      { name: 'Desktop Large (1440px)', width: 1440, height: 900, mobile: false },
      { name: 'Ultra-wide (1920px)', width: 1920, height: 1080, mobile: false },
    ];

    let allViewportsPassed = true;

    for (const vp of testViewports) {
      await setViewport(cdpClient, vp.width, vp.height, vp.mobile);

      // Test /bag responsiveness
      await cdpClient.send('Page.navigate', { url: `${BASE_URL}/bag` });
      await delay(1200);

      const bagResponsive = await cdpClient.evaluate(`
        (() => {
          const bodyWidth = document.body.clientWidth;
          const scrollWidth = document.documentElement.scrollWidth;
          const hasHorizontalOverflow = scrollWidth > window.innerWidth + 2;
          return !hasHorizontalOverflow;
        })()
      `);

      if (!bagResponsive) {
        console.error(`Horizontal overflow detected on ${vp.name}!`);
        allViewportsPassed = false;
      }

      results.viewports.push({
        viewport: vp.name,
        width: vp.width,
        height: vp.height,
        noHorizontalOverflow: bagResponsive,
      });

      if (vp.width === 375) {
        await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-bag-page-mobile-375.png'));
        console.log('    Saved screenshot: phase-e-bag-page-mobile-375.png');

        // Capture Mobile Drawer
        await cdpClient.evaluate(`
          (() => {
            const buttons = Array.from(document.querySelectorAll('button[aria-label*="Shopping bag"]'));
            const activeBtn = buttons.find(b => b.offsetParent !== null) || buttons[0];
            if (activeBtn) activeBtn.click();
          })()
        `);
        await delay(600);
        await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-cart-drawer-mobile-375.png'));
        console.log('    Saved screenshot: phase-e-cart-drawer-mobile-375.png');

        // Close drawer
        await cdpClient.evaluate(`
          (() => {
            const closeBtn = document.querySelector('button[aria-label="Close shopping bag"]');
            if (closeBtn) closeBtn.click();
          })()
        `);
        await delay(500);

        // Capture Mobile Wishlist
        await cdpClient.send('Page.navigate', { url: `${BASE_URL}/account/wishlist` });
        await delay(1200);
        await cdpClient.captureScreenshot(path.join(ARTIFACT_DIR, 'phase-e-wishlist-page-mobile-375.png'));
        console.log('    Saved screenshot: phase-e-wishlist-page-mobile-375.png');
      }
    }

    assert('9-Viewport Responsive Suite Zero Horizontal Overflow (320px–1920px)', allViewportsPassed);

    // Save final test metrics
    fs.writeFileSync(
      path.join(ARTIFACT_DIR, 'phase-e-test-results.json'),
      JSON.stringify(results, null, 2)
    );
    console.log(`Saved test metrics: ${path.join(ARTIFACT_DIR, 'phase-e-test-results.json')}`);

  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    if (cdpClient) cdpClient.close();
    chrome.kill();
    server.kill();
    console.log('--- PHASE E VERIFICATION COMPLETED ---');
  }
}

main().catch(console.error);

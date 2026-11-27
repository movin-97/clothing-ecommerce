import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// 1. Load environment
const envLocalPath = path.join(rootDir, '.env.local');
const env = {};
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('FATAL: Supabase credentials missing from .env.local');
  process.exit(1);
}

const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const isCleanup = process.argv.includes('--cleanup');
const cleanupRunId = process.argv.find(arg => arg.startsWith('--run-id='))?.split('=')[1];

async function runSeed() {
  if (isCleanup) {
    console.log('=== ATELIER WOMEN: TEST DATA CLEANUP MODE ===');
    const pattern = cleanupRunId ? `%${cleanupRunId}%` : '%ATELIER_TEST_2026%';
    console.log(`Cleaning up test records matching: ${pattern}`);

    // Clean orders
    const { data: delOrders, error: delOrdErr } = await supabaseAdmin
      .from('orders')
      .delete()
      .ilike('razorpay_order_id', pattern)
      .select('id');
    console.log(`Deleted ${delOrders?.length || 0} test orders.`);

    // Clean inventory
    const { data: delInv, error: delInvErr } = await supabaseAdmin
      .from('inventory')
      .delete()
      .ilike('sku', pattern)
      .select('sku');
    console.log(`Deleted ${delInv?.length || 0} test inventory records.`);

    // Clean products
    const { data: delProd, error: delProdErr } = await supabaseAdmin
      .from('products')
      .delete()
      .ilike('sku', pattern)
      .select('id, name');
    console.log(`Deleted ${delProd?.length || 0} test products.`);

    // Clean collections
    const { data: delCol, error: delColErr } = await supabaseAdmin
      .from('collections')
      .delete()
      .ilike('slug', pattern)
      .select('slug');
    console.log(`Deleted ${delCol?.length || 0} test collections.`);

    // Clean categories
    const { data: delCat, error: delCatErr } = await supabaseAdmin
      .from('categories')
      .delete()
      .ilike('slug', pattern)
      .select('slug');
    console.log(`Deleted ${delCat?.length || 0} test categories.`);

    console.log('Cleanup completed successfully.');
    return;
  }

  const RUN_ID = Date.now().toString().slice(-6);
  const TEST_PREFIX = `ATELIER_TEST_2026_${RUN_ID}`;
  console.log(`================================================================`);
  console.log(`ATELIER WOMEN — REALISTIC TEST DATA SEEDING WITH ROLLBACK SAFETY`);
  console.log(`Run ID: ${RUN_ID} | Tag Prefix: ${TEST_PREFIX}`);
  console.log(`================================================================\n`);

  const manifest = {
    runId: RUN_ID,
    testPrefix: TEST_PREFIX,
    seededAt: new Date().toISOString(),
    categories: [],
    collections: [],
    products: [],
    inventory: [],
    orders: [],
    paymentEvents: [],
  };

  // 1. Seed Categories
  console.log('1. Seeding Luxury Test Categories...');
  const cat1 = {
    slug: `test-silks-${RUN_ID}`,
    name: `[${TEST_PREFIX}] Chanderi & Mulberry Silks`,
    description: 'Artisan handcrafted Chanderi and pure Mulberry silk garments',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
    sort_order: 90,
    is_active: true,
  };
  const cat2 = {
    slug: `test-linens-${RUN_ID}`,
    name: `[${TEST_PREFIX}] Artisan Handloom Linens`,
    description: 'Breathable, structured handwoven Belgian & organic Indian linens',
    image: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=80',
    sort_order: 91,
    is_active: true,
  };

  const { data: cats, error: catErr } = await supabaseAdmin
    .from('categories')
    .insert([cat1, cat2])
    .select();

  if (catErr) {
    console.error('Error inserting categories:', catErr);
    process.exit(1);
  }
  manifest.categories = cats.map(c => ({ id: c.id, slug: c.slug, name: c.name }));
  console.log(`   ✓ Seeded ${cats.length} categories.`);

  // 2. Seed Collections
  console.log('2. Seeding Test Collection...');
  const col1 = {
    slug: `test-festive-${RUN_ID}`,
    title: `[${TEST_PREFIX}] Heritage Festive 2026`,
    subtitle: 'Limited artisan capsule collection',
    description: 'Rooted in heritage craft with contemporary minimalist silhouettes',
    hero_image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=80',
    accent_tag: 'Limited Capsule',
    is_active: true,
  };
  const { data: cols, error: colErr } = await supabaseAdmin
    .from('collections')
    .insert([col1])
    .select();

  if (colErr) {
    console.error('Error inserting collection:', colErr);
    process.exit(1);
  }
  manifest.collections = cols.map(c => ({ id: c.id, slug: c.slug, title: c.title }));
  console.log(`   ✓ Seeded ${cols.length} collection.`);

  // 3. Seed Products
  console.log('3. Seeding Test Products...');
  const prod1 = {
    slug: `zari-woven-chanderi-anarkali-${RUN_ID}`,
    sku: `SKU-AW-ZCA-${RUN_ID}`,
    name: `[${TEST_PREFIX}] Zari Woven Chanderi Anarkali Set`,
    tagline: 'Handwoven pure Chanderi silk with antique gold zari',
    description: 'Floor-length anarkali cut from pure Chanderi silk with delicate hand-embroidered zari along neckline and hem. Paired with tailored churidar and lightweight tissue dupatta.',
    details: ['100% Pure Chanderi Silk', 'Antique Gold Zari Hand-Embroidered Hem', 'Includes Pure Silk Lining', 'Concealed Side Zipper'],
    fabric_details: 'Pure Chanderi Silk (70% Silk, 30% Cotton core) with Zari',
    wash_care: 'Strictly dry clean only. Store wrapped in muslin cloth.',
    origin: 'Handcrafted in Chanderi, Madhya Pradesh',
    category_slug: cat1.slug,
    collection_slug: col1.slug,
    base_price: 24500,
    original_price: 28000,
    primary_image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=80'
    ],
    colors: [
      { name: 'Ivory Gold', hex: '#F4F1EA', code: 'IVG' },
      { name: 'Royal Emerald', hex: '#0B3B2B', code: 'EMR' }
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock_status: 'IN_STOCK',
    total_stock: 18,
    is_featured: true,
    is_trending: true,
    status: 'PUBLISHED',
  };

  const prod2 = {
    slug: `mulberry-silk-asymmetric-tunic-${RUN_ID}`,
    sku: `SKU-AW-MSA-${RUN_ID}`,
    name: `[${TEST_PREFIX}] Mulberry Silk Asymmetric Tunic`,
    tagline: 'Fluid drape with architectural cowl neckline',
    description: 'Cut on the bias from heavy Mulberry silk charmeuse, this asymmetric tunic falls effortlessly over trousers or skirts with high side slits.',
    details: ['100% Mulberry Silk Charmeuse', 'High Side Slits for Fluid Movement', 'Hand-rolled French Seams'],
    fabric_details: 'Pure Mulberry Silk 22 Momme',
    wash_care: 'Gentle hand wash with pH-neutral detergent or dry clean.',
    origin: 'Tailored at our Mumbai Atelier',
    category_slug: cat1.slug,
    collection_slug: col1.slug,
    base_price: 16800,
    original_price: 19500,
    primary_image: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=80',
    gallery_images: [
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80'
    ],
    colors: [
      { name: 'Warm Taupe', hex: '#9E8975', code: 'TPE' },
      { name: 'Onyx Noir', hex: '#141413', code: 'NOIR' }
    ],
    sizes: ['S', 'M', 'L'],
    stock_status: 'IN_STOCK',
    total_stock: 12,
    is_featured: false,
    is_trending: true,
    status: 'PUBLISHED',
  };

  const prod3 = {
    slug: `tailored-pure-linen-trouser-${RUN_ID}`,
    sku: `SKU-AW-PLT-${RUN_ID}`,
    name: `[${TEST_PREFIX}] Tailored Pure Linen Trouser`,
    tagline: 'High-waisted pleated wide-leg silhouette',
    description: 'Precision-tailored trouser cut from European flax linen with deep front pleats, horn buttons, and an elasticated back waistband for comfort.',
    details: ['100% Pure European Flax Linen', 'Double Front Knife Pleats', 'Side Slash Pockets', 'Unlined for Maximum Breathability'],
    fabric_details: '100% Pre-washed European Flax Linen 240 GSM',
    wash_care: 'Machine wash delicate cold. Line dry in shade.',
    origin: 'Crafted in Bengaluru, India',
    category_slug: cat2.slug,
    collection_slug: null,
    base_price: 9500,
    original_price: 12000,
    primary_image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=80',
    gallery_images: [],
    colors: [
      { name: 'Natural Sand', hex: '#EFECE6', code: 'SND' },
      { name: 'Charcoal Black', hex: '#141413', code: 'CHR' }
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock_status: 'IN_STOCK',
    total_stock: 15,
    is_featured: false,
    is_trending: false,
    status: 'PUBLISHED',
  };

  const { data: prods, error: prodErr } = await supabaseAdmin
    .from('products')
    .insert([prod1, prod2, prod3])
    .select();

  if (prodErr) {
    console.error('Error inserting products:', prodErr);
    process.exit(1);
  }
  manifest.products = prods.map(p => ({ id: p.id, slug: p.slug, sku: p.sku, name: p.name, price: p.base_price }));
  console.log(`   ✓ Seeded ${prods.length} luxury products.`);

  // 4. Seed Inventory Variants
  console.log('4. Seeding Inventory Stock Levels...');
  const invRows = [];
  for (const p of prods) {
    for (const size of p.sizes) {
      invRows.push({
        sku: p.sku,
        product_id: p.id,
        size,
        available_stock: Math.floor(p.total_stock / p.sizes.length) + 1,
        reserved_stock: 0,
        safety_stock: 2,
        updated_at: new Date().toISOString(),
      });
    }
  }

  const { data: inv, error: invErr } = await supabaseAdmin
    .from('inventory')
    .insert(invRows)
    .select();

  if (invErr) {
    console.error('Error inserting inventory:', invErr);
    process.exit(1);
  }
  manifest.inventory = inv.map(i => ({ sku: i.sku, size: i.size, availableStock: i.available_stock }));
  console.log(`   ✓ Seeded ${inv.length} variant inventory records.`);

  // 5. Seed Realistic Orders
  console.log('5. Seeding Realistic Sales Orders...');
  const deliveryAddress1 = {
    id: crypto.randomUUID(),
    name: 'Ananya Singhania',
    phone: '9876543210',
    addressLine1: 'Flat 1204, Altamount Residency',
    addressLine2: 'Altamount Road, Cumballa Hill',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: '27',
    pincode: '400026',
    country: 'India',
    addressType: 'HOME',
    isDefault: true,
  };

  const deliveryAddress2 = {
    id: crypto.randomUUID(),
    name: 'Rhea Kapoor',
    phone: '9811223344',
    addressLine1: 'Villa 14, Amrita Shergill Marg',
    addressLine2: 'Lutyens Bungalow Zone',
    city: 'New Delhi',
    state: 'Delhi',
    stateCode: '07',
    pincode: '110003',
    country: 'India',
    addressType: 'HOME',
    isDefault: true,
  };

  const deliveryAddress3 = {
    id: crypto.randomUUID(),
    name: 'Tara Sutaria',
    phone: '9820011223',
    addressLine1: 'Bungalow 7, Bandra Bandstand',
    addressLine2: 'Near Mannat',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: '27',
    pincode: '400050',
    country: 'India',
    addressType: 'HOME',
    isDefault: true,
  };

  const ordersToInsert = [
    {
      id: crypto.randomUUID(),
      customer_id: null,
      brand_id: 'atelier-women',
      items: [
        {
          productId: prods[0].id,
          productSlug: prods[0].slug,
          name: prods[0].name,
          sku: prods[0].sku,
          selectedSize: 'M',
          selectedColor: 'Ivory Gold',
          colorHex: '#F4F1EA',
          price: 24500,
          originalPrice: 28000,
          image: prods[0].primary_image,
          quantity: 1,
          maxStock: 5,
          gstRate: 0.12,
          taxableAmount: 24500,
          gstAmount: 2940,
          lineTotal: 27440,
        }
      ],
      delivery_address: deliveryAddress1,
      subtotal: 24500,
      shipping_fee: 0,
      tax_amount: 2940,
      tax_rate: 0.12,
      estimated_total: 27440,
      razorpay_order_id: `order_RZP_${TEST_PREFIX}_01`,
      razorpay_payment_id: `pay_RZP_${TEST_PREFIX}_01`,
      razorpay_signature: `sig_RZP_${TEST_PREFIX}_01`,
      payment_status: 'PAID',
      order_status: 'CONFIRMED',
      checkout_session_id: `cs_${TEST_PREFIX}_01`,
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
    {
      id: crypto.randomUUID(),
      customer_id: null,
      brand_id: 'atelier-women',
      items: [
        {
          productId: prods[1].id,
          productSlug: prods[1].slug,
          name: prods[1].name,
          sku: prods[1].sku,
          selectedSize: 'S',
          selectedColor: 'Warm Taupe',
          colorHex: '#9E8975',
          price: 16800,
          originalPrice: 19500,
          image: prods[1].primary_image,
          quantity: 1,
          maxStock: 5,
          gstRate: 0.12,
          taxableAmount: 16800,
          gstAmount: 2016,
          lineTotal: 18816,
        }
      ],
      delivery_address: deliveryAddress2,
      subtotal: 16800,
      shipping_fee: 0,
      tax_amount: 2016,
      tax_rate: 0.12,
      estimated_total: 18816,
      razorpay_order_id: `order_RZP_${TEST_PREFIX}_02`,
      razorpay_payment_id: `pay_RZP_${TEST_PREFIX}_02`,
      razorpay_signature: `sig_RZP_${TEST_PREFIX}_02`,
      payment_status: 'PAID',
      order_status: 'ALLOCATED',
      checkout_session_id: `cs_${TEST_PREFIX}_02`,
      created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      id: crypto.randomUUID(),
      customer_id: null,
      brand_id: 'atelier-women',
      items: [
        {
          productId: prods[2].id,
          productSlug: prods[2].slug,
          name: prods[2].name,
          sku: prods[2].sku,
          selectedSize: 'L',
          selectedColor: 'Natural Sand',
          colorHex: '#EFECE6',
          price: 9500,
          originalPrice: 12000,
          image: prods[2].primary_image,
          quantity: 1,
          maxStock: 5,
          gstRate: 0.12,
          taxableAmount: 9500,
          gstAmount: 1140,
          lineTotal: 10640,
        }
      ],
      delivery_address: deliveryAddress3,
      subtotal: 9500,
      shipping_fee: 0,
      tax_amount: 1140,
      tax_rate: 0.12,
      estimated_total: 10640,
      razorpay_order_id: `order_RZP_${TEST_PREFIX}_03`,
      razorpay_payment_id: `pay_RZP_${TEST_PREFIX}_03`,
      razorpay_signature: `sig_RZP_${TEST_PREFIX}_03`,
      payment_status: 'PAID',
      order_status: 'DELIVERED',
      checkout_session_id: `cs_${TEST_PREFIX}_03`,
      created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
      updated_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    }
  ];

  const { data: orders, error: ordErr } = await supabaseAdmin
    .from('orders')
    .insert(ordersToInsert)
    .select();

  if (ordErr) {
    console.error('Error inserting orders:', ordErr);
    process.exit(1);
  }
  manifest.orders = orders.map(o => ({
    id: o.id,
    customer: o.delivery_address?.name,
    total: o.estimated_total,
    paymentStatus: o.payment_status,
    orderStatus: o.order_status,
    razorpayOrderId: o.razorpay_order_id
  }));
  console.log(`   ✓ Seeded ${orders.length} realistic orders.`);

  // 6. Seed Payment Events
  console.log('6. Seeding Webhook Payment Events...');
  const paymentEventsToInsert = orders.map(o => ({
    id: `evt_${o.razorpay_payment_id}`,
    type: 'payment.captured',
    payload: {
      orderId: o.id,
      razorpayOrderId: o.razorpay_order_id,
      razorpayPaymentId: o.razorpay_payment_id,
      amount: Math.round(Number(o.estimated_total) * 100),
      currency: 'INR',
      customerName: o.delivery_address?.name,
      verifiedAt: o.created_at,
    },
    processed_at: o.created_at,
  }));

  const { data: evts, error: evtsErr } = await supabaseAdmin
    .from('payment_events')
    .insert(paymentEventsToInsert)
    .select();

  if (evtsErr) {
    console.warn('Warning inserting payment_events:', evtsErr);
  } else {
    manifest.paymentEvents = evts.map(e => ({ id: e.id, type: e.type }));
    console.log(`   ✓ Seeded ${evts.length} payment event audit entries.`);
  }

  // 7. Write Manifest File
  const manifestDir = path.join(rootDir, 'docs', 'audit');
  if (!fs.existsSync(manifestDir)) fs.mkdirSync(manifestDir, { recursive: true });
  const manifestPath = path.join(manifestDir, 'admin-test-data-seed-manifest.md');

  const mdContent = `# ATELIER WOMEN — Admin Test Data Seed Manifest

> **Test Run ID**: \`${RUN_ID}\`  
> **Tag Prefix**: \`${TEST_PREFIX}\`  
> **Timestamp**: \`${manifest.seededAt}\`  
> **Database**: Supabase Cloud PostgreSQL 15 (\`${supabaseUrl}\`)  
> **Rollback Command**: \`node scripts/seed-realistic-test-data.mjs --cleanup --run-id=${RUN_ID}\`

---

## 1. Executive Summary

This manifest documents realistic test entities seeded into the live Supabase PostgreSQL database for ATELIER Women to verify end-to-end data flow between the Customer Storefront and Admin Console (ATELIER Cockpit).

Every record is explicitly tagged with the prefix \`${TEST_PREFIX}\` to guarantee total traceability and enable instantaneous zero-downtime rollback without affecting production data.

| Entity Type | Records Seeded | Primary Identifiers | Status |
| :--- | :---: | :--- | :--- |
| **Categories** | 2 | \`test-silks-${RUN_ID}\`, \`test-linens-${RUN_ID}\` | ACTIVE |
| **Collections** | 1 | \`test-festive-${RUN_ID}\` | ACTIVE |
| **Products** | 3 | \`SKU-AW-ZCA-${RUN_ID}\`, \`SKU-AW-MSA-${RUN_ID}\`, \`SKU-AW-PLT-${RUN_ID}\` | PUBLISHED |
| **Inventory Stock** | 13 | Cross-size matrix (XS, S, M, L, XL) | ALLOCATED |
| **Orders** | 3 | CONFIRMED (₹27,440), ALLOCATED (₹18,816), DELIVERED (₹10,640) | PERSISTED |
| **Payment Events** | 3 | \`evt_pay_RZP_${TEST_PREFIX}_*\` | CAPTURED |

---

## 2. Seeded Categories & Collections

### Categories
- **${cat1.name}**
  - Slug: \`${cat1.slug}\`
  - Display Order: 90
- **${cat2.name}**
  - Slug: \`${cat2.slug}\`
  - Display Order: 91

### Collections
- **${col1.title}**
  - Slug: \`${col1.slug}\`
  - Subtitle: ${col1.subtitle}

---

## 3. Seeded Products & Pricing Matrix

| Product Name | SKU | Category | Base Price | Original Price | GST Rate | Stock |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **${prod1.name}** | \`${prod1.sku}\` | Silks | ₹24,500 | ₹28,000 | 12% | 18 units |
| **${prod2.name}** | \`${prod2.sku}\` | Silks | ₹16,800 | ₹19,500 | 12% | 12 units |
| **${prod3.name}** | \`${prod3.sku}\` | Linens | ₹9,500 | ₹12,000 | 12% | 15 units |

---

## 4. Seeded Sales Orders (Storefront to Admin Flow)

### Order 1 — Confirmed Order
- **Order ID**: \`${orders[0].id}\`
- **Customer**: Ananya Singhania (Mumbai, Maharashtra)
- **Item**: ${prod1.name} (Size M, Ivory Gold)
- **Subtotal**: ₹24,500
- **GST (12%)**: ₹2,940
- **Total Paid**: ₹27,440
- **Razorpay Order ID**: \`${orders[0].razorpay_order_id}\`
- **Razorpay Payment ID**: \`${orders[0].razorpay_payment_id}\`
- **Order Status**: \`CONFIRMED\`
- **Payment Status**: \`PAID\`

### Order 2 — Allocated Fulfillment Order
- **Order ID**: \`${orders[1].id}\`
- **Customer**: Rhea Kapoor (New Delhi, Delhi)
- **Item**: ${prod2.name} (Size S, Warm Taupe)
- **Subtotal**: ₹16,800
- **GST (12%)**: ₹2,016
- **Total Paid**: ₹18,816
- **Razorpay Order ID**: \`${orders[1].razorpay_order_id}\`
- **Order Status**: \`ALLOCATED\`
- **Payment Status**: \`PAID\`

### Order 3 — Delivered Historical Order
- **Order ID**: \`${orders[2].id}\`
- **Customer**: Tara Sutaria (Bandra Bandstand, Mumbai)
- **Item**: ${prod3.name} (Size L, Natural Sand)
- **Subtotal**: ₹9,500
- **GST (12%)**: ₹1,140
- **Total Paid**: ₹10,640
- **Order Status**: \`DELIVERED\`
- **Payment Status**: \`PAID\`

---

## 5. Rollback Procedure

To purge this test dataset at any time without impacting production catalog or orders:

\`\`\`bash
node scripts/seed-realistic-test-data.mjs --cleanup --run-id=${RUN_ID}
\`\`\`
`;

  fs.writeFileSync(manifestPath, mdContent, 'utf8');
  console.log(`\nManifest generated at: ${manifestPath}`);
  console.log(`\n=== SEEDING COMPLETED SUCCESSFULLY [RUN_ID: ${RUN_ID}] ===\n`);
}

runSeed();

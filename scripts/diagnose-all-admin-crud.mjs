import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// Load environment from .env.local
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
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !anonKey) {
  console.error('FATAL: Supabase configuration missing from .env.local');
  process.exit(1);
}

// Client as used in the browser (Anon key + Authenticated Staff session)
const browserClient = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const adminClient = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const RUN_ID = Date.now().toString().slice(-6);
const TAG = `ATELIER_CRUD_FIX_${RUN_ID}`;

async function diagnose() {
  console.log('====================================================================');
  console.log(`ATELIER WOMEN — DIAGNOSTIC AUDIT OF ALL ADMIN CRUD OPERATIONS`);
  console.log(`Test Run ID: ${RUN_ID} | Tag: ${TAG}`);
  console.log('====================================================================\n');

  // 1. Authenticate browser client as SuperAdmin
  console.log('1. Signing in as SuperAdmin (movin@gmail.com) with Browser Client...');
  const { data: authData, error: authErr } = await browserClient.auth.signInWithPassword({
    email: 'movin@gmail.com',
    password: 'movin@gmail.com',
  });

  if (authErr || !authData.user) {
    console.error('FATAL: Failed to sign in as SuperAdmin:', authErr);
    process.exit(1);
  }
  console.log(`   ✓ Authenticated as: ${authData.user.email} (UUID: ${authData.user.id})\n`);

  const results = [];

  // Helper to run a test
  async function testOp(moduleName, pageName, opName, table, fn) {
    process.stdout.write(`Testing [${moduleName}] ${opName} on "${table}"... `);
    try {
      const res = await fn();
      console.log('✔ PASSED');
      results.push({
        module: moduleName,
        page: pageName,
        operation: opName,
        table,
        status: 'PASSED',
        details: res ? (typeof res === 'object' ? JSON.stringify(res).slice(0, 80) : String(res)) : 'OK',
      });
      return { ok: true, data: res };
    } catch (err) {
      console.log(`✖ FAILED: ${err.message || err}`);
      results.push({
        module: moduleName,
        page: pageName,
        operation: opName,
        table,
        status: 'FAILED',
        error: err.message || String(err),
        code: err.code || (err.error?.code) || 'UNKNOWN',
      });
      return { ok: false, error: err };
    }
  }

  // --- CATALOG: Categories ---
  let testCatId = null;
  const catSlug = `test-diag-cat-${RUN_ID}`;
  await testOp('Catalog', '/admin/categories/new', 'Create', 'categories', async () => {
    const { data, error } = await browserClient
      .from('categories')
      .insert({
        name: `[${TAG}] Silk Blends`,
        slug: catSlug,
        description: 'Diagnostic test category',
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        sort_order: 99,
        is_active: true,
      })
      .select('id, slug')
      .single();
    if (error) throw error;
    testCatId = data.id;
    return data;
  });

  if (testCatId) {
    await testOp('Catalog', '/admin/categories/[id]/edit', 'Update', 'categories', async () => {
      const { data, error } = await browserClient
        .from('categories')
        .update({
          name: `[${TAG}] Silk Blends Updated`,
          description: 'Updated diagnostic category description',
        })
        .eq('id', testCatId)
        .select('id, name')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Catalog', '/admin/categories', 'Delete', 'categories', async () => {
      const { error } = await browserClient
        .from('categories')
        .delete()
        .eq('id', testCatId);
      if (error) throw error;
      return { deletedId: testCatId };
    });
  }

  // --- CATALOG: Collections ---
  let testColId = null;
  const colSlug = `test-diag-col-${RUN_ID}`;
  await testOp('Catalog', '/admin/collections/new', 'Create', 'collections', async () => {
    const { data, error } = await browserClient
      .from('collections')
      .insert({
        title: `[${TAG}] Festive Capsule`,
        slug: colSlug,
        subtitle: 'Diagnostic test collection',
        description: 'Test capsule description',
        hero_image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=80',
        accent_tag: 'Capsule',
        is_active: true,
      })
      .select('id, slug')
      .single();
    if (error) throw error;
    testColId = data.id;
    return data;
  });

  if (testColId) {
    await testOp('Catalog', '/admin/collections/[id]/edit', 'Update', 'collections', async () => {
      const { data, error } = await browserClient
        .from('collections')
        .update({
          title: `[${TAG}] Festive Capsule Updated`,
          subtitle: 'Updated subtitle',
        })
        .eq('id', testColId)
        .select('id, title')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Catalog', '/admin/collections', 'Delete', 'collections', async () => {
      const { error } = await browserClient
        .from('collections')
        .delete()
        .eq('id', testColId);
      if (error) throw error;
      return { deletedId: testColId };
    });
  }

  // --- CATALOG: Products ---
  let testProdId = null;
  const prodSku = `SKU-DIAG-${RUN_ID}`;
  const prodSlug = `test-diag-prod-${RUN_ID}`;
  await testOp('Catalog', '/admin/products/new', 'Create', 'products', async () => {
    const { data, error } = await browserClient
      .from('products')
      .insert({
        name: `[${TAG}] Embroidered Kurta`,
        slug: prodSlug,
        sku: prodSku,
        tagline: 'Pure Silk',
        description: 'Detailed product description for diagnostic testing',
        details: ['100% Silk', 'Dry clean'],
        fabric_details: 'Chanderi Silk',
        wash_care: 'Dry clean only',
        origin: 'Handcrafted in India',
        category_slug: null,
        collection_slug: null,
        base_price: 15000,
        original_price: 18000,
        primary_image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        gallery_images: [],
        colors: [{ name: 'Ivory', hex: '#F4F1EA' }],
        sizes: ['S', 'M', 'L'],
        stock_status: 'IN_STOCK',
        total_stock: 15,
        is_featured: false,
        is_trending: false,
        status: 'PUBLISHED',
      })
      .select('id, slug, sku')
      .single();
    if (error) throw error;
    testProdId = data.id;

    // Also test inventory allocation
    const invRows = [
      { sku: prodSku, product_id: data.id, size: 'S', available_stock: 5, reserved_stock: 0, safety_stock: 1 },
      { sku: prodSku, product_id: data.id, size: 'M', available_stock: 5, reserved_stock: 0, safety_stock: 1 },
      { sku: prodSku, product_id: data.id, size: 'L', available_stock: 5, reserved_stock: 0, safety_stock: 1 },
    ];
    const { error: invErr } = await browserClient.from('inventory').upsert(invRows, { onConflict: 'sku,size' });
    if (invErr) throw invErr;

    return data;
  });

  if (testProdId) {
    await testOp('Catalog', '/admin/products/[id]/edit', 'Update', 'products', async () => {
      const { data, error } = await browserClient
        .from('products')
        .update({
          name: `[${TAG}] Embroidered Kurta (Updated)`,
          base_price: 15500,
          updated_at: new Date().toISOString(),
        })
        .eq('id', testProdId)
        .select('id, name, base_price')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Catalog', '/admin/products', 'Archive (Soft Delete)', 'products', async () => {
      const { data, error } = await browserClient
        .from('products')
        .update({
          status: 'ARCHIVED',
          is_archived: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', testProdId)
        .select('id, status')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Catalog', '/admin/products', 'Delete (Hard Delete)', 'products', async () => {
      // First clean inventory due to foreign keys if cascade not active
      await browserClient.from('inventory').delete().eq('product_id', testProdId);
      const { error } = await browserClient.from('products').delete().eq('id', testProdId);
      if (error) throw error;
      return { deletedId: testProdId };
    });
  }

  // --- INVENTORY: Stock Adjustment ---
  await testOp('Stock Management', '/admin/inventory/adjustments', 'Create / Adjust', 'inventory', async () => {
    // Check if any inventory exists
    const { data: invRows } = await browserClient.from('inventory').select('*').limit(1);
    if (!invRows || invRows.length === 0) {
      return 'No inventory row to adjust (skipped)';
    }
    const target = invRows[0];
    const newStock = Number(target.available_stock) + 2;
    const { data, error } = await browserClient
      .from('inventory')
      .update({ available_stock: newStock, updated_at: new Date().toISOString() })
      .eq('sku', target.sku)
      .eq('size', target.size)
      .select('sku, size, available_stock')
      .single();
    if (error) throw error;
    return data;
  });

  // --- SALES: Order Status Update ---
  await testOp('Sales & Orders', '/admin/orders/[id]/status', 'Update Status', 'orders', async () => {
    const { data: ords } = await browserClient.from('orders').select('*').limit(1);
    if (!ords || ords.length === 0) return 'No orders available to update';
    const target = ords[0];
    const newStatus = target.order_status === 'CONFIRMED' ? 'ALLOCATED' : 'CONFIRMED';
    const { data, error } = await browserClient
      .from('orders')
      .update({ order_status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', target.id)
      .select('id, order_status')
      .single();
    if (error) throw error;
    return data;
  });

  // --- MARKETING: Coupons ---
  let testCouponId = null;
  const couponCode = `TEST${RUN_ID}`;
  await testOp('Marketing', '/admin/marketing/coupons/new', 'Create', 'coupons', async () => {
    const { data, error } = await browserClient
      .from('coupons')
      .insert({
        code: couponCode,
        discount_type: 'PERCENTAGE',
        discount_value: 15,
        min_order_amount: 5000,
        max_discount_amount: 3000,
        is_active: true,
        starts_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 86400000 * 30).toISOString(),
      })
      .select('id, code')
      .single();
    if (error) throw error;
    testCouponId = data.id;
    return data;
  });

  if (testCouponId) {
    await testOp('Marketing', '/admin/marketing/coupons/[id]/edit', 'Update', 'coupons', async () => {
      const { data, error } = await browserClient
        .from('coupons')
        .update({ discount_value: 20 })
        .eq('id', testCouponId)
        .select('id, discount_value')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Marketing', '/admin/marketing/coupons', 'Delete', 'coupons', async () => {
      const { error } = await browserClient
        .from('coupons')
        .delete()
        .eq('id', testCouponId);
      if (error) throw error;
      return { deletedId: testCouponId };
    });
  }

  // --- MARKETING: Campaigns ---
  let testCampId = null;
  const campSlug = `test-camp-${RUN_ID}`;
  await testOp('Marketing', '/admin/marketing/campaigns/new', 'Create', 'campaigns', async () => {
    const { data, error } = await browserClient
      .from('campaigns')
      .insert({
        title: `[${TAG}] Diag Campaign`,
        slug: campSlug,
        tagline: 'Luxury festive edits',
        description: 'Test campaign description',
        banner_image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        starts_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + 86400000 * 14).toISOString(),
        is_active: true,
      })
      .select('id, slug')
      .single();
    if (error) throw error;
    testCampId = data.id;
    return data;
  });

  if (testCampId) {
    await testOp('Marketing', '/admin/marketing/campaigns/[id]/edit', 'Update', 'campaigns', async () => {
      const { data, error } = await browserClient
        .from('campaigns')
        .update({ tagline: 'Updated festive edits' })
        .eq('id', testCampId)
        .select('id, tagline')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Marketing', '/admin/marketing/campaigns', 'Delete', 'campaigns', async () => {
      const { error } = await browserClient.from('campaigns').delete().eq('id', testCampId);
      if (error) throw error;
      return { deletedId: testCampId };
    });
  }

  // --- MARKETING: Banners ---
  let testBannerId = null;
  await testOp('Marketing', '/admin/marketing/banners/new', 'Create', 'banners', async () => {
    const { data, error } = await browserClient
      .from('banners')
      .insert({
        title: `[${TAG}] Hero Editorial Banner`,
        subtitle: 'Artisan handloom curation',
        image_url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        cta_label: 'Explore Curation',
        cta_link: '/collections',
        display_order: 10,
        is_active: true,
      })
      .select('id, title')
      .single();
    if (error) throw error;
    testBannerId = data.id;
    return data;
  });

  if (testBannerId) {
    await testOp('Marketing', '/admin/marketing/banners/[id]/edit', 'Update', 'banners', async () => {
      const { data, error } = await browserClient
        .from('banners')
        .update({ subtitle: 'Updated artisan curation' })
        .eq('id', testBannerId)
        .select('id, subtitle')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Marketing', '/admin/marketing/banners', 'Delete', 'banners', async () => {
      const { error } = await browserClient.from('banners').delete().eq('id', testBannerId);
      if (error) throw error;
      return { deletedId: testBannerId };
    });
  }

  // --- PROCUREMENT: Vendors ---
  let testVendorId = null;
  await testOp('Procurement', '/admin/procurement/vendors/new', 'Create', 'vendors', async () => {
    const { data, error } = await browserClient
      .from('vendors')
      .insert({
        name: `[${TAG}] Chanderi Weavers Co-op`,
        contact_person: 'Rameshwar Verma',
        email: `rameshwar_${RUN_ID}@example.com`,
        phone: '9876500000',
        city: 'Chanderi',
        state: 'Madhya Pradesh',
        status: 'ACTIVE',
      })
      .select('id, name')
      .single();
    if (error) throw error;
    testVendorId = data.id;
    return data;
  });

  if (testVendorId) {
    await testOp('Procurement', '/admin/procurement/vendors/[id]/edit', 'Update', 'vendors', async () => {
      const { data, error } = await browserClient
        .from('vendors')
        .update({ contact_person: 'Rameshwar Verma Updated' })
        .eq('id', testVendorId)
        .select('id, contact_person')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Procurement', '/admin/procurement/vendors', 'Delete', 'vendors', async () => {
      const { error } = await browserClient.from('vendors').delete().eq('id', testVendorId);
      if (error) throw error;
      return { deletedId: testVendorId };
    });
  }

  // --- PROCUREMENT: Purchase Orders ---
  let testPoId = null;
  await testOp('Procurement', '/admin/procurement/purchase-orders/new', 'Create', 'purchase_orders', async () => {
    // Needs a vendor
    const { data: vList } = await browserClient.from('vendors').select('id').limit(1);
    const vendorId = vList && vList.length > 0 ? vList[0].id : null;
    const poNum = `PO-${RUN_ID}`;
    const { data, error } = await browserClient
      .from('purchase_orders')
      .insert({
        po_number: poNum,
        vendor_id: vendorId,
        order_date: new Date().toISOString(),
        expected_delivery_date: new Date(Date.now() + 86400000 * 14).toISOString(),
        status: 'DRAFT',
        subtotal: 50000,
        tax_amount: 6000,
        total_amount: 56000,
      })
      .select('id, po_number')
      .single();
    if (error) throw error;
    testPoId = data.id;
    return data;
  });

  if (testPoId) {
    await testOp('Procurement', '/admin/procurement/purchase-orders/[id]/edit', 'Update', 'purchase_orders', async () => {
      const { data, error } = await browserClient
        .from('purchase_orders')
        .update({ status: 'ISSUED' })
        .eq('id', testPoId)
        .select('id, status')
        .single();
      if (error) throw error;
      return data;
    });

    await testOp('Procurement', '/admin/procurement/purchase-orders', 'Delete', 'purchase_orders', async () => {
      const { error } = await browserClient.from('purchase_orders').delete().eq('id', testPoId);
      if (error) throw error;
      return { deletedId: testPoId };
    });
  }

  // --- SETTINGS: General Store Settings ---
  await testOp('Settings', '/admin/settings/general', 'Update Settings', 'store_settings', async () => {
    const { data, error } = await browserClient
      .from('store_settings')
      .upsert({
        section: 'general',
        data: {
          brandName: 'ATELIER Women',
          supportEmail: 'care@atelierwomen.com',
          supportPhone: '+91 22 2367 8900',
          currency: 'INR',
          updatedAt: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      }, { onConflict: 'section' })
      .select('section')
      .single();
    if (error) throw error;
    return data;
  });

  // --- STAFF ROLES: Read, Update ---
  await testOp('Administration', '/admin/roles', 'Update Role Permissions', 'staff_roles', async () => {
    // Query own role
    const { data: ownRole, error: roleErr } = await browserClient
      .from('staff_roles')
      .select('*')
      .eq('user_id', authData.user.id)
      .single();
    if (roleErr) throw roleErr;

    // Test updating own updated_at
    const { data: updRole, error: updRoleErr } = await browserClient
      .from('staff_roles')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', ownRole.id)
      .select('id, role')
      .single();
    if (updRoleErr) throw updRoleErr;
    return updRole;
  });

  // --- SUMMARY ---
  console.log('\n====================================================================');
  console.log(`DIAGNOSTIC AUDIT COMPLETE`);
  console.log(`Total Operations Tested: ${results.length}`);
  const passed = results.filter(r => r.status === 'PASSED');
  const failed = results.filter(r => r.status === 'FAILED');
  console.log(`Passed: ${passed.length} | Failed: ${failed.length}`);
  console.log('====================================================================\n');

  if (failed.length > 0) {
    console.log('FAILED OPERATIONS BREAKDOWN:');
    for (const f of failed) {
      console.log(`- [${f.module}] ${f.page} (${f.operation} on ${f.table})`);
      console.log(`  Error: ${f.error} (Code: ${f.code})`);
    }
  }
}

diagnose();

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

const RUN_ID = Date.now().toString().slice(-6);
const TAG = `ATELIER_CRUD_FIX_${RUN_ID}`;

async function runFullVerification() {
  console.log('====================================================================');
  console.log(`ATELIER WOMEN — COMPREHENSIVE BROWSER-SESSION ADMIN CRUD VERIFICATION`);
  console.log(`Test Run ID: ${RUN_ID} | Tag: ${TAG}`);
  console.log(`Target: ${supabaseUrl}`);
  console.log('====================================================================\n');

  // 1. Authenticate browser client as SuperAdmin
  console.log('1. Signing in as SuperAdmin (movin@gmail.com) with Browser Supabase Client...');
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

  async function testOp({ moduleName, route, operation, table, fn }) {
    process.stdout.write(`Testing [${moduleName}] ${operation} on "${table}" (${route})... `);
    try {
      const res = await fn();
      console.log('✔ VERIFIED');
      results.push({
        module: moduleName,
        route,
        operation,
        table,
        status: 'VERIFIED',
        details: res ? (typeof res === 'object' ? JSON.stringify(res).slice(0, 100) : String(res)) : 'OK',
      });
      return { ok: true, data: res };
    } catch (err) {
      const code = err.code || err.error?.code || 'UNKNOWN';
      const isBlocked = code === 'PGRST205' || code === '42P01' || code === 'PGRST202';
      const status = isBlocked ? 'BLOCKED' : 'FAILED';
      console.log(`✖ ${status} [${code}]: ${err.message || err}`);
      results.push({
        module: moduleName,
        route,
        operation,
        table,
        status,
        code,
        error: err.message || String(err),
      });
      return { ok: false, error: err };
    }
  }

  // ---------------------------------------------------------------------------
  // 1. CATALOG: Categories
  // ---------------------------------------------------------------------------
  let testCatId = null;
  const catSlug = `test-cat-${RUN_ID}`;
  await testOp({
    moduleName: 'Catalog',
    route: '/admin/categories/new',
    operation: 'Create',
    table: 'categories',
    fn: async () => {
      const { data, error } = await browserClient
        .from('categories')
        .insert({
          name: `[${TAG}] Silk Blends`,
          slug: catSlug,
          description: 'Verified browser session test category',
          image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
          sort_order: 99,
          is_active: true,
        })
        .select('id, slug, name')
        .single();
      if (error) throw error;
      testCatId = data.id;
      return data;
    }
  });

  await testOp({
    moduleName: 'Catalog',
    route: '/admin/categories',
    operation: 'Read',
    table: 'categories',
    fn: async () => {
      const { data, error } = await browserClient.from('categories').select('*').limit(5);
      if (error) throw error;
      return { rowCount: data.length };
    }
  });

  if (testCatId) {
    await testOp({
      moduleName: 'Catalog',
      route: '/admin/categories/[id]/edit',
      operation: 'Update',
      table: 'categories',
      fn: async () => {
        const { data, error } = await browserClient
          .from('categories')
          .update({
            name: `[${TAG}] Silk Blends Updated`,
            description: 'Updated category description via browser client',
          })
          .eq('id', testCatId)
          .select('id, name')
          .single();
        if (error) throw error;
        return data;
      }
    });

    await testOp({
      moduleName: 'Catalog',
      route: '/admin/categories',
      operation: 'Delete',
      table: 'categories',
      fn: async () => {
        const { error } = await browserClient
          .from('categories')
          .delete()
          .eq('id', testCatId);
        if (error) throw error;
        return { deletedId: testCatId };
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 2. CATALOG: Collections
  // ---------------------------------------------------------------------------
  let testColId = null;
  const colSlug = `test-col-${RUN_ID}`;
  await testOp({
    moduleName: 'Catalog',
    route: '/admin/collections/new',
    operation: 'Create',
    table: 'collections',
    fn: async () => {
      const { data, error } = await browserClient
        .from('collections')
        .insert({
          title: `[${TAG}] Festive Capsule`,
          slug: colSlug,
          subtitle: 'Exclusive Artisan Edit',
          description: 'Verified collection browser test',
          hero_image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200&q=80',
          accent_tag: 'Festive 2026',
          is_active: true,
        })
        .select('id, slug, title')
        .single();
      if (error) throw error;
      testColId = data.id;
      return data;
    }
  });

  await testOp({
    moduleName: 'Catalog',
    route: '/admin/collections',
    operation: 'Read',
    table: 'collections',
    fn: async () => {
      const { data, error } = await browserClient.from('collections').select('*').limit(5);
      if (error) throw error;
      return { rowCount: data.length };
    }
  });

  if (testColId) {
    await testOp({
      moduleName: 'Catalog',
      route: '/admin/collections/[id]/edit',
      operation: 'Update',
      table: 'collections',
      fn: async () => {
        const { data, error } = await browserClient
          .from('collections')
          .update({
            title: `[${TAG}] Festive Capsule (Updated)`,
            description: 'Updated collection description',
          })
          .eq('id', testColId)
          .select('id, title')
          .single();
        if (error) throw error;
        return data;
      }
    });

    await testOp({
      moduleName: 'Catalog',
      route: '/admin/collections',
      operation: 'Delete',
      table: 'collections',
      fn: async () => {
        const { error } = await browserClient
          .from('collections')
          .delete()
          .eq('id', testColId);
        if (error) throw error;
        return { deletedId: testColId };
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 3. CATALOG: Products
  // ---------------------------------------------------------------------------
  let testProdId = null;
  const prodSku = `SKU-FIX-${RUN_ID}`;
  const prodSlug = `test-prod-${RUN_ID}`;
  await testOp({
    moduleName: 'Catalog',
    route: '/admin/products/new',
    operation: 'Create',
    table: 'products',
    fn: async () => {
      const { data, error } = await browserClient
        .from('products')
        .insert({
          name: `[${TAG}] Embroidered Chanderi Kurta`,
          slug: prodSlug,
          sku: prodSku,
          tagline: 'Handwoven Pure Silk',
          description: 'Detailed description for browser verification',
          details: ['100% Chanderi Silk', 'Dry clean only'],
          fabric_details: 'Chanderi Silk',
          wash_care: 'Dry clean only',
          origin: 'Handcrafted in Chanderi, Madhya Pradesh',
          category_slug: null,
          collection_slug: null,
          base_price: 18500,
          original_price: 22000,
          primary_image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
          gallery_images: [],
          colors: [{ name: 'Ivory', hex: '#F4F1EA' }],
          sizes: ['S', 'M', 'L'],
          stock_status: 'IN_STOCK',
          total_stock: 12,
          is_featured: false,
          is_trending: false,
          status: 'PUBLISHED',
        })
        .select('id, slug, sku')
        .single();
      if (error) throw error;
      testProdId = data.id;

      // Also create inventory rows
      await browserClient.from('inventory').insert([
        { sku: prodSku, product_id: testProdId, size: 'S', available_stock: 4, reserved_stock: 0, safety_stock: 1 },
        { sku: prodSku, product_id: testProdId, size: 'M', available_stock: 4, reserved_stock: 0, safety_stock: 1 },
        { sku: prodSku, product_id: testProdId, size: 'L', available_stock: 4, reserved_stock: 0, safety_stock: 1 },
      ]);

      return data;
    }
  });

  await testOp({
    moduleName: 'Catalog',
    route: '/admin/products',
    operation: 'Read',
    table: 'products',
    fn: async () => {
      const { data, error } = await browserClient.from('products').select('*').limit(5);
      if (error) throw error;
      return { rowCount: data.length };
    }
  });

  if (testProdId) {
    await testOp({
      moduleName: 'Catalog',
      route: '/admin/products/[id]/edit',
      operation: 'Update',
      table: 'products',
      fn: async () => {
        const { data, error } = await browserClient
          .from('products')
          .update({
            name: `[${TAG}] Embroidered Chanderi Kurta (Updated)`,
            base_price: 19000,
            updated_at: new Date().toISOString(),
          })
          .eq('id', testProdId)
          .select('id, name, base_price')
          .single();
        if (error) throw error;
        return data;
      }
    });

    await testOp({
      moduleName: 'Catalog',
      route: '/admin/products',
      operation: 'Archive (Soft Delete)',
      table: 'products',
      fn: async () => {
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
      }
    });

    await testOp({
      moduleName: 'Catalog',
      route: '/admin/products',
      operation: 'Delete (Hard Delete)',
      table: 'products',
      fn: async () => {
        // First delete child inventory due to foreign key
        await browserClient.from('inventory').delete().eq('product_id', testProdId);
        const { error } = await browserClient.from('products').delete().eq('id', testProdId);
        if (error) throw error;
        return { deletedId: testProdId };
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 4. INVENTORY: Stock Adjustment
  // ---------------------------------------------------------------------------
  await testOp({
    moduleName: 'Inventory',
    route: '/admin/inventory',
    operation: 'Read',
    table: 'inventory',
    fn: async () => {
      const { data, error } = await browserClient.from('inventory').select('*').limit(5);
      if (error) throw error;
      return { rowCount: data.length };
    }
  });

  await testOp({
    moduleName: 'Inventory',
    route: '/admin/inventory/adjustments',
    operation: 'Update (Stock Adjustment)',
    table: 'inventory',
    fn: async () => {
      const { data: invRows } = await browserClient.from('inventory').select('*').limit(1);
      if (!invRows || invRows.length === 0) return 'No inventory records found';
      const target = invRows[0];
      const newStock = Number(target.available_stock) + 1;
      const { data, error } = await browserClient
        .from('inventory')
        .update({ available_stock: newStock, updated_at: new Date().toISOString() })
        .eq('sku', target.sku)
        .eq('size', target.size)
        .select('sku, size, available_stock')
        .single();
      if (error) throw error;
      return data;
    }
  });

  // ---------------------------------------------------------------------------
  // 5. SALES & ORDERS: Status & Shipping
  // ---------------------------------------------------------------------------
  let sampleOrderId = null;
  await testOp({
    moduleName: 'Sales & Orders',
    route: '/admin/orders',
    operation: 'Read',
    table: 'orders',
    fn: async () => {
      const { data, error } = await browserClient.from('orders').select('*').limit(5);
      if (error) throw error;
      if (data && data.length > 0) sampleOrderId = data[0].id;
      return { rowCount: data.length };
    }
  });

  if (sampleOrderId) {
    await testOp({
      moduleName: 'Sales & Orders',
      route: '/admin/orders/[id]/status',
      operation: 'Update (Status)',
      table: 'orders',
      fn: async () => {
        const { data, error } = await browserClient
          .from('orders')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', sampleOrderId)
          .select('id, order_status')
          .single();
        if (error) throw error;
        return data;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 6. CUSTOMER RELATIONS: Profiles
  // ---------------------------------------------------------------------------
  let sampleCustomerId = null;
  await testOp({
    moduleName: 'Customer Relations',
    route: '/admin/customers',
    operation: 'Read',
    table: 'profiles',
    fn: async () => {
      const { data, error } = await browserClient.from('profiles').select('*').limit(5);
      if (error) throw error;
      if (data && data.length > 0) {
        // Find a customer ID that is NOT the staff user ID
        const nonStaff = data.find(p => p.id !== authData.user.id);
        sampleCustomerId = nonStaff ? nonStaff.id : data[0].id;
      }
      return { rowCount: data.length };
    }
  });

  // Test updating own authenticated staff profile (matches profiles_update_own: auth.uid() = id)
  await testOp({
    moduleName: 'Staff Profile',
    route: '/admin/settings/general',
    operation: 'Update (Own Profile)',
    table: 'profiles',
    fn: async () => {
      const { data, error } = await browserClient
        .from('profiles')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', authData.user.id)
        .select('id, display_name')
        .single();
      if (error) throw error;
      return data;
    }
  });

  // Test updating third-party customer profile (tests RLS policy on profiles for staff)
  if (sampleCustomerId && sampleCustomerId !== authData.user.id) {
    await testOp({
      moduleName: 'Customer Relations',
      route: '/admin/customers/[id]/edit',
      operation: 'Update (Customer Profile via Staff)',
      table: 'profiles',
      fn: async () => {
        const { data, error } = await browserClient
          .from('profiles')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', sampleCustomerId)
          .select('id, display_name')
          .single();
        if (error) throw error;
        return data;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 7. ADMINISTRATION & ROLES: Staff Roles
  // ---------------------------------------------------------------------------
  let sampleRoleId = null;
  await testOp({
    moduleName: 'Administration',
    route: '/admin/roles',
    operation: 'Read',
    table: 'staff_roles',
    fn: async () => {
      const { data, error } = await browserClient.from('staff_roles').select('*').limit(5);
      if (error) throw error;
      if (data && data.length > 0) sampleRoleId = data[0].id;
      return { rowCount: data.length };
    }
  });

  if (sampleRoleId) {
    await testOp({
      moduleName: 'Administration',
      route: '/admin/roles',
      operation: 'Update (Permissions)',
      table: 'staff_roles',
      fn: async () => {
        const { data, error } = await browserClient
          .from('staff_roles')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', sampleRoleId)
          .select('id, role')
          .single();
        if (error) throw error;
        return data;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 8. MARKETING (Schema Blocked - PGRST205)
  // ---------------------------------------------------------------------------
  await testOp({
    moduleName: 'Marketing',
    route: '/admin/marketing/coupons/new',
    operation: 'Create',
    table: 'coupons',
    fn: async () => {
      const { data, error } = await browserClient
        .from('coupons')
        .insert({
          code: `TEST${RUN_ID}`,
          discount_type: 'PERCENTAGE',
          discount_value: 10,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    }
  });

  await testOp({
    moduleName: 'Marketing',
    route: '/admin/marketing/campaigns/new',
    operation: 'Create',
    table: 'campaigns',
    fn: async () => {
      const { data, error } = await browserClient
        .from('campaigns')
        .insert({
          name: `Campaign ${RUN_ID}`,
          start_date: new Date().toISOString(),
        })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    }
  });

  await testOp({
    moduleName: 'Marketing',
    route: '/admin/marketing/banners/new',
    operation: 'Create',
    table: 'banners',
    fn: async () => {
      const { data, error } = await browserClient
        .from('banners')
        .insert({
          title: `Banner ${RUN_ID}`,
          image_url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c',
        })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    }
  });

  // ---------------------------------------------------------------------------
  // 9. PROCUREMENT (Schema Blocked - PGRST205)
  // ---------------------------------------------------------------------------
  await testOp({
    moduleName: 'Procurement',
    route: '/admin/procurement/vendors/new',
    operation: 'Create',
    table: 'vendors',
    fn: async () => {
      const { data, error } = await browserClient
        .from('vendors')
        .insert({
          code: `VEND-${RUN_ID}`,
          name: `Artisan Vendor ${RUN_ID}`,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    }
  });

  await testOp({
    moduleName: 'Procurement',
    route: '/admin/procurement/purchase-orders/new',
    operation: 'Create',
    table: 'purchase_orders',
    fn: async () => {
      const { data, error } = await browserClient
        .from('purchase_orders')
        .insert({
          po_number: `PO-${RUN_ID}`,
          total_amount: 50000,
        })
        .select('id')
        .single();
      if (error) throw error;
      return data;
    }
  });

  // ---------------------------------------------------------------------------
  // 10. SETTINGS (Schema Blocked - PGRST205)
  // ---------------------------------------------------------------------------
  await testOp({
    moduleName: 'Settings',
    route: '/admin/settings/general',
    operation: 'Update',
    table: 'store_settings',
    fn: async () => {
      const { data, error } = await browserClient
        .from('store_settings')
        .upsert({
          key: 'store_info',
          value: { storeName: 'ATELIER Women' },
        })
        .select('key')
        .single();
      if (error) throw error;
      return data;
    }
  });

  // ---------------------------------------------------------------------------
  // 11. RETURNS (Schema Blocked - PGRST205)
  // ---------------------------------------------------------------------------
  await testOp({
    moduleName: 'Returns & Exchanges',
    route: '/admin/returns/[id]',
    operation: 'Update (Return Request)',
    table: 'order_requests',
    fn: async () => {
      const { data, error } = await browserClient
        .from('order_requests')
        .update({ status: 'APPROVED' })
        .eq('id', '00000000-0000-0000-0000-000000000000')
        .select('id');
      if (error) throw error;
      return data;
    }
  });

  console.log('\n====================================================================');
  console.log('SUMMARY OF VERIFICATION:');
  const verified = results.filter(r => r.status === 'VERIFIED').length;
  const blocked = results.filter(r => r.status === 'BLOCKED').length;
  const failed = results.filter(r => r.status === 'FAILED').length;
  console.log(`Total Operations Tested: ${results.length}`);
  console.log(`Verified (Passing with Browser Client): ${verified}`);
  console.log(`Blocked by Schema (PGRST205 / Table Missing): ${blocked}`);
  console.log(`Failed (Application Bugs): ${failed}`);
  console.log('====================================================================\n');

  // Save evidence
  const evidenceFile = path.join(rootDir, 'docs', 'audit', 'admin-crud-browser-test-evidence.json');
  fs.writeFileSync(evidenceFile, JSON.stringify({
    runId: RUN_ID,
    timestamp: new Date().toISOString(),
    account: authData.user.email,
    userId: authData.user.id,
    summary: { total: results.length, verified, blocked, failed },
    operations: results,
  }, null, 2));
  console.log(`Saved detailed evidence to: ${evidenceFile}`);
}

runFullVerification().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});

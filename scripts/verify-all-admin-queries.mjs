import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

const envLocalPath = path.join(rootDir, '.env.local');
const env = {};
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      env[key] = val;
    }
  }
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

async function testAllQueries() {
  console.log('================================================================');
  console.log('TESTING ACTUAL QUERIES USED IN ADMIN SERVICES AGAINST LIVE SUPABASE');
  console.log('================================================================\n');

  const tests = [
    {
      name: '1. AdminFinanceService: fetchAdminPayments',
      run: () => supabase.from('orders').select(`
        id,
        order_number,
        customer_id,
        delivery_address,
        subtotal,
        tax_amount,
        shipping_fee,
        estimated_total,
        payment_status,
        order_status,
        razorpay_order_id,
        razorpay_payment_id,
        created_at,
        updated_at
      `).limit(1)
    },
    {
      name: '2. AdminFinanceService: fetchAdminRefunds',
      run: () => supabase.from('orders').select(`
        id,
        order_number,
        customer_id,
        delivery_address,
        estimated_total,
        refund_status,
        refund_amount,
        refund_notes,
        cancellation_reason,
        razorpay_payment_id,
        razorpay_order_id,
        created_at,
        updated_at
      `).limit(1)
    },
    {
      name: '3. AdminReturnService: fetchAdminReturns',
      run: () => supabase.from('order_requests').select(`
        id,
        order_id,
        customer_id,
        request_type,
        status,
        orders (
          id,
          order_number,
          delivery_address
        )
      `).limit(1)
    },
    {
      name: '4. AdminSettingsService: fetchStaffMembers profiles query',
      run: () => supabase.from('profiles').select('id, full_name, phone').limit(1)
    },
    {
      name: '5. AdminSettingsService: store_settings query',
      run: () => supabase.from('store_settings').select('key, value, updated_at').limit(1)
    },
    {
      name: '6. AdminSettingsService: audit_logs query',
      run: () => supabase.from('audit_logs').select('id, user_id, action, entity_type, entity_id, metadata, staff_email, created_at').limit(1)
    },
    {
      name: '7. AdminMarketingService: coupons query',
      run: () => supabase.from('coupons').select('*').limit(1)
    },
    {
      name: '8. AdminMarketingService: campaigns query',
      run: () => supabase.from('campaigns').select('*').limit(1)
    },
    {
      name: '9. AdminMarketingService: banners query',
      run: () => supabase.from('banners').select('*').limit(1)
    },
    {
      name: '10. AdminProcurementService: vendors query',
      run: () => supabase.from('vendors').select('*').limit(1)
    },
    {
      name: '11. AdminProcurementService: purchase_orders query',
      run: () => supabase.from('purchase_orders').select('*').limit(1)
    },
    {
      name: '12. AdminProcurementService: goods_receipts query',
      run: () => supabase.from('goods_receipts').select('*').limit(1)
    },
    {
      name: '13. AdminProcurementService: supplier_invoices query',
      run: () => supabase.from('supplier_invoices').select('*').limit(1)
    },
    {
      name: '14. AdminProcurementService: supplier_payments query',
      run: () => supabase.from('supplier_payments').select('*').limit(1)
    },
    {
      name: '15. AdminProcurementService: vendor_returns query',
      run: () => supabase.from('vendor_returns').select('*').limit(1)
    },
    {
      name: '16. AdminInventoryService: stock_movements query',
      run: () => supabase.from('stock_movements').select('*').limit(1)
    },
    {
      name: '17. Storefront Orders Tracking: search query',
      run: () => supabase.from('orders').select(`
        id,
        order_number,
        status,
        created_at,
        total_amount,
        courier_partner,
        tracking_number,
        customer_email,
        customer_phone,
        order_items (
          product_title
        )
      `).limit(1)
    },
    {
      name: '18. AdminCatalogService: products query',
      run: () => supabase.from('products').select('id, slug, sku, name, base_price').limit(1)
    },
    {
      name: '19. AdminCatalogService: categories query',
      run: () => supabase.from('categories').select('*').limit(1)
    },
    {
      name: '20. AdminCatalogService: collections query',
      run: () => supabase.from('collections').select('*').limit(1)
    },
    {
      name: '21. AdminOrderService: orders query',
      run: () => supabase.from('orders').select('*').limit(1)
    },
    {
      name: '22. AdminCustomerService: profiles query',
      run: () => supabase.from('profiles').select('*').limit(1)
    }
  ];

  for (const t of tests) {
    try {
      const res = await t.run();
      if (res.error) {
        console.log(`❌ FAIL: [${t.name}]`);
        console.log(`   Error: ${res.error.message} (Code: ${res.error.code})`);
      } else {
        console.log(`✅ PASS: [${t.name}]`);
      }
    } catch (err) {
      console.log(`❌ EXCEPTION: [${t.name}]: ${err.message}`);
    }
  }
}

testAllQueries().catch(console.error);

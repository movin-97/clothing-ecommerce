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
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      env[key] = val;
    }
  }
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const EXPECTED_TABLES = [
  'audit_logs',
  'banners',
  'campaigns',
  'cart_items',
  'carts',
  'categories',
  'collections',
  'coupons',
  'goods_receipt_items',
  'goods_receipts',
  'inventory',
  'order_coupon_redemptions',
  'order_requests',
  'order_status_history',
  'orders',
  'payment_events',
  'products',
  'profiles',
  'purchase_order_items',
  'purchase_orders',
  'staff_roles',
  'stock_movements',
  'store_settings',
  'supplier_invoices',
  'supplier_payments',
  'user_addresses',
  'vendor_returns',
  'vendors',
  'wishlist_items',
  'wishlists'
];

async function runAudit() {
  console.log('================================================================');
  console.log('ATELIER WOMEN — SUPABASE LIVE DATABASE SCHEMA AUDIT');
  console.log(`Connecting to: ${supabaseUrl}`);
  console.log('================================================================\n');

  const report = {
    connected: true,
    tables: {},
    rpcFunctions: {},
    columnDetails: {}
  };

  for (const tableName of EXPECTED_TABLES) {
    try {
      const { data, error, count } = await supabase
        .from(tableName)
        .select('*', { count: 'exact' })
        .limit(1);

      if (error) {
        report.tables[tableName] = {
          exists: false,
          error: error.message,
          code: error.code
        };
        console.log(`❌ [TABLE NOT FOUND / ERROR] ${tableName}: ${error.message} (${error.code})`);
      } else {
        const sampleRow = data && data.length > 0 ? data[0] : null;
        const columns = sampleRow ? Object.keys(sampleRow) : [];
        report.tables[tableName] = {
          exists: true,
          rowCount: count ?? 0,
          sampleColumns: columns
        };
        console.log(`✅ [TABLE EXISTS] ${tableName} (rows: ${count ?? 0}) ${columns.length > 0 ? `columns: ${columns.slice(0, 8).join(', ')}... (${columns.length} total)` : '(empty table)'}`);
      }
    } catch (err) {
      report.tables[tableName] = {
        exists: false,
        error: String(err)
      };
      console.log(`❌ [EXCEPTION] ${tableName}: ${err}`);
    }
  }

  // Specifically inspect columns of critical admin tables even if empty by trying empty inserts or column queries
  console.log('\n--- Specific Column Checks on Critical Tables ---');
  
  // 1. Check orders columns by selecting explicit candidates
  const candidateOrderCols = [
    'id', 'order_number', 'order_id', 'order_reference', 'customer_id',
    'brand_id', 'items', 'delivery_address', 'subtotal', 'shipping_fee',
    'tax_amount', 'tax_rate', 'estimated_total', 'razorpay_order_id',
    'razorpay_payment_id', 'razorpay_signature', 'payment_status',
    'order_status', 'checkout_session_id', 'created_at', 'updated_at',
    'courier_name', 'tracking_number', 'tracking_url', 'estimated_delivery_at',
    'dispatched_at', 'delivered_at', 'cancellation_reason',
    'cancellation_requested_at', 'refund_status', 'refund_amount', 'refund_notes'
  ];

  const verifiedOrderCols = [];
  const missingOrderCols = [];

  for (const col of candidateOrderCols) {
    const { error } = await supabase.from('orders').select(col).limit(0);
    if (!error) {
      verifiedOrderCols.push(col);
    } else {
      missingOrderCols.push({ col, error: error.message });
    }
  }

  console.log(`\nVerified columns in 'orders' table (${verifiedOrderCols.length}):`);
  console.log(verifiedOrderCols.join(', '));
  console.log(`\nColumns NOT present in 'orders' table (${missingOrderCols.length}):`);
  for (const m of missingOrderCols) {
    console.log(`  - ${m.col}: ${m.error}`);
  }

  // 2. Test RPC Functions
  console.log('\n--- Checking RPC Database Functions ---');
  const candidateRPCs = [
    'log_admin_audit_event',
    'is_staff',
    'has_role',
    'has_permission',
    'adjust_stock_atomic',
    'process_goods_receipt_atomic',
    'process_refund_atomic'
  ];

  for (const rpcName of candidateRPCs) {
    try {
      const { data, error } = await supabase.rpc(rpcName, {});
      // Even if parameter validation fails, if function exists, error code is P0002 or 42883 (doesn't exist)
      if (error && error.code === '42883') {
        console.log(`❌ [RPC NOT FOUND] ${rpcName} (code: ${error.code})`);
        report.rpcFunctions[rpcName] = false;
      } else {
        console.log(`✅ [RPC EXISTS] ${rpcName} (status: ${error ? error.message : 'OK'})`);
        report.rpcFunctions[rpcName] = true;
      }
    } catch (err) {
      console.log(`⚠️ [RPC ERROR] ${rpcName}: ${err}`);
      report.rpcFunctions[rpcName] = false;
    }
  }

  // Save detailed JSON
  fs.writeFileSync(
    path.join(rootDir, 'docs', 'implementation', 'admin-live-schema-audit.json'),
    JSON.stringify(report, null, 2)
  );
  console.log('\nSaved report to docs/implementation/admin-live-schema-audit.json');
}

runAudit().catch(console.error);

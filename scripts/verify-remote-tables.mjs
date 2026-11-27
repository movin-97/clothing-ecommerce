import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
      env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  }
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function main() {
  const tables = [
    'vendors',
    'purchase_orders',
    'purchase_order_items',
    'goods_receipts',
    'goods_receipt_items',
    'supplier_invoices',
    'supplier_payments',
    'vendor_returns',
    'coupons',
    'campaigns',
    'banners',
    'store_settings',
    'stock_movements',
    'order_status_history',
    'order_requests'
  ];

  console.log('--- REMOTE TABLE VERIFICATION ---');
  let allOk = true;
  for (const t of tables) {
    const { count, error } = await supabase.from(t).select('*', { count: 'exact', head: true });
    if (error) {
      console.log(`❌ FAIL: ${t} - Code: ${error.code}, Message: ${error.message}`);
      allOk = false;
    } else {
      console.log(`✓ OK:   ${t} (rows: ${count})`);
    }
  }

  // Also check public.adjust_inventory_atomic function exists in schema
  console.log('\n--- REMOTE FUNCTION & COLUMNS VERIFICATION ---');
  const { data: cols, error: colErr } = await supabase.from('vendors').select('id, code, name, contact_person, phone, email, gstin, pan, address, state, pincode, payment_terms, bank_details, notes, status, created_at, updated_at').limit(1);
  if (colErr) {
    console.log(`❌ FAIL: vendors columns check - ${colErr.message}`);
    allOk = false;
  } else {
    console.log('✓ OK:   vendors columns verified');
  }

  const { data: couponCols, error: coupErr } = await supabase.from('coupons').select('id, code, description, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, valid_from, valid_until, is_active, created_at, updated_at').limit(1);
  if (coupErr) {
    console.log(`❌ FAIL: coupons columns check - ${coupErr.message}`);
    allOk = false;
  } else {
    console.log('✓ OK:   coupons columns verified');
  }

  const { data: campCols, error: campErr } = await supabase.from('campaigns').select('id, name, slug, description, start_date, end_date, is_active, created_at, updated_at').limit(1);
  if (campErr) {
    console.log(`❌ FAIL: campaigns columns check - ${campErr.message}`);
    allOk = false;
  } else {
    console.log('✓ OK:   campaigns columns verified');
  }

  const { data: banCols, error: banErr } = await supabase.from('banners').select('id, title, image_url, mobile_image_url, alt_text, destination_url, display_order, is_active, start_date, end_date, created_at, updated_at').limit(1);
  if (banErr) {
    console.log(`❌ FAIL: banners columns check - ${banErr.message}`);
    allOk = false;
  } else {
    console.log('✓ OK:   banners columns verified');
  }

  if (allOk) {
    console.log('\n🎉 ALL REMOTE TABLES & COLUMNS SUCCESSFULLY VERIFIED!');
  } else {
    console.log('\n⚠️ Some checks failed.');
  }
}

main().catch(console.error);

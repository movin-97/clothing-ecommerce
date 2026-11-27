import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const envLocal = fs.readFileSync('.env.local', 'utf8');
const env = {};
for (const line of envLocal.split('\n')) {
  const t = line.trim();
  if (t && !t.startsWith('#')) {
    const eq = t.indexOf('=');
    if (eq !== -1) {
      env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  }
}

const s = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function main() {
  const { data: prods } = await s.from('products').select('id, name, sku').limit(5);
  console.log('Sample Products:', JSON.stringify(prods, null, 2));

  const { data: inv } = await s.from('inventory').select('sku, size, product_id, available_stock').limit(5);
  console.log('Sample Inventory:', JSON.stringify(inv, null, 2));

  const { data: pos } = await s.from('purchase_orders').select('id, po_number').limit(5);
  console.log('Sample POs:', JSON.stringify(pos, null, 2));

  const { data: settings } = await s.from('store_settings').select('*');
  console.log('Store Settings:', JSON.stringify(settings, null, 2));

  const { data: audits, count: auditCount, error: auditErr } = await s.from('audit_logs').select('*', { count: 'exact' }).limit(10);
  console.log('Audit logs count:', auditCount, 'error:', auditErr, 'sample:', audits);

  const { data: rpcData, error: rpcErr } = await s.rpc('log_admin_audit_event', {
    p_action: 'TEST_AUDIT',
    p_entity_type: 'SYSTEM',
    p_entity_id: 'test-1',
    p_metadata: { test: true }
  });
  console.log('log_admin_audit_event RPC error:', rpcErr);

  const { data: pois } = await s.from('purchase_order_items').select('id, po_id, product_id, sku, size').limit(5);
  console.log('Sample PO Items:', JSON.stringify(pois, null, 2));
}

main().catch(console.error);

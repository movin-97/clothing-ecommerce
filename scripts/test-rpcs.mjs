import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const parts = l.trim().split('=');
  if (parts.length >= 2 && !parts[0].startsWith('#')) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  }
});

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function checkRPCs() {
  const rpcs = [
    { name: 'is_staff', args: {} },
    { name: 'log_admin_audit_event', args: { p_action: 'TEST', p_entity_type: 'TEST' } },
    { name: 'has_permission', args: { p_user_id: '8db2fce8-a35b-47ef-9a0a-ca39ccaebab5', p_permission: 'DASHBOARD_VIEW' } },
    { name: 'validate_coupon', args: { p_code: 'TEST', p_order_total: 1000 } },
    { name: 'adjust_stock_atomic', args: { p_sku: 'TEST', p_size: 'M', p_quantity_change: 1 } },
  ];

  for (const r of rpcs) {
    const { data, error } = await supabase.rpc(r.name, r.args);
    console.log(`RPC ${r.name}:`, error ? `ERROR [${error.code}]: ${error.message}` : `EXISTS (Result: ${JSON.stringify(data)})`);
  }
}

checkRPCs();

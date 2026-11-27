import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const parts = l.trim().split('=');
  if (parts.length >= 2 && !parts[0].startsWith('#')) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  }
});

const supabaseAdmin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function inspectStaffAndOrders() {
  console.log('--- Inspecting staff_roles table ---');
  const { data: staff, error: staffErr } = await supabaseAdmin.from('staff_roles').select('*');
  console.log('staff_roles:', staff);

  console.log('\n--- Inspecting orders table ---');
  const { data: orders, error: ordersErr, count } = await supabaseAdmin.from('orders').select('*', { count: 'exact' });
  console.log(`Total orders in Supabase DB: ${count}`);
  if (orders && orders.length > 0) {
    console.log('Sample order:', orders[0]);
  } else {
    console.log('orders table is completely empty in Supabase!');
  }
}

inspectStaffAndOrders();

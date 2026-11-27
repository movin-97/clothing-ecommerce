import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const parts = l.trim().split('=');
  if (parts.length >= 2 && !parts[0].startsWith('#')) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  }
});

const anonClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function testAnonInsert() {
  const { data, error } = await anonClient.from('orders').insert({
    customer_id: '8db2fce8-a35b-47ef-9a0a-ca39ccaebab5',
    items: [],
    delivery_address: {},
    subtotal: 1000,
    estimated_total: 1120,
    razorpay_order_id: 'order_test_123'
  });
  console.log('Anon insert result:', { data, error });
}

testAnonInsert();

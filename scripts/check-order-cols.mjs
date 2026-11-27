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

async function testCols() {
  const possibleCols = [
    'id', 'customer_id', 'brand_id', 'items', 'delivery_address',
    'subtotal', 'shipping_fee', 'tax_amount', 'tax_rate', 'estimated_total',
    'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature',
    'payment_status', 'order_status', 'checkout_session_id', 'created_at', 'updated_at',
    'courier_name', 'tracking_number', 'tracking_url', 'estimated_delivery_at',
    'dispatched_at', 'delivered_at', 'cancellation_reason', 'cancellation_requested_at',
    'refund_status', 'refund_amount', 'refund_notes', 'order_number'
  ];

  const present = [];
  const missing = [];

  for (const col of possibleCols) {
    const { error } = await supabaseAdmin.from('orders').select(col).limit(1);
    if (!error) {
      present.push(col);
    } else {
      missing.push(col);
    }
  }

  console.log('PRESENT columns on orders:', present);
  console.log('MISSING columns on orders:', missing);
}

testCols();

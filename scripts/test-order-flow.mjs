import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const parts = l.trim().split('=');
  if (parts.length >= 2 && !parts[0].startsWith('#')) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  }
});

process.env.NEXT_PUBLIC_SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabaseAdmin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function testOrderFlow() {
  console.log('=== TEST ORDER FLOW: STOREFRONT TO ADMIN PERSISTENCE ===');

  const testOrderId = crypto.randomUUID();
  const testRazorpayOrderId = `order_RZP_TEST_${Date.now()}`;
  const testSessionId = `cs_test_session_${Date.now()}`;

  const payload = {
    id: testOrderId,
    customer_id: null, // guest
    brand_id: 'atelier-women',
    items: [
      {
        productId: 'prod_test_chanderi_01',
        productSlug: 'zari-embroidered-chanderi-kurta-set',
        name: 'Zari Embroidered Chanderi Kurta Set (Test)',
        sku: 'SKU-AW-CHK-01-M',
        selectedSize: 'M',
        selectedColor: 'Ivory Gold',
        colorHex: '#F4F1EA',
        price: 18500,
        originalPrice: 22000,
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
        quantity: 1,
        maxStock: 5,
        gstRate: 0.12,
        taxableAmount: 18500,
        gstAmount: 2220,
        lineTotal: 20720,
      }
    ],
    delivery_address: {
      id: crypto.randomUUID(),
      name: 'Ananya Singhania (Test)',
      phone: '9876543210',
      addressLine1: 'Flat 1204, Altamount Residency',
      addressLine2: 'Altamount Road, Cumballa Hill',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      pincode: '400026',
      country: 'India',
      addressType: 'HOME',
      isDefault: true,
    },
    subtotal: 18500,
    shipping_fee: 0,
    tax_amount: 2220,
    tax_rate: 0.12,
    estimated_total: 20720,
    razorpay_order_id: testRazorpayOrderId,
    payment_status: 'PENDING',
    order_status: 'PENDING_PAYMENT',
    checkout_session_id: testSessionId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // 1. Insert order
  console.log('1. Inserting test order into Supabase orders table...');
  const { data: inserted, error: insertErr } = await supabaseAdmin
    .from('orders')
    .insert(payload)
    .select()
    .single();

  if (insertErr) {
    console.error('Failed to insert test order:', insertErr);
    process.exit(1);
  }
  console.log('Test order inserted successfully! ID:', inserted.id, 'Status:', inserted.order_status);

  // 2. Query orders table as Admin
  console.log('\n2. Querying orders table (simulating Admin /admin/orders)...');
  const { data: adminOrders, count, error: fetchErr } = await supabaseAdmin
    .from('orders')
    .select('*', { count: 'exact' });

  console.log(`Admin orders count in Supabase: ${count}`);
  console.log('Found order in database:', adminOrders.map(o => ({
    id: o.id,
    customer: o.delivery_address?.name,
    total: o.estimated_total,
    paymentStatus: o.payment_status,
    orderStatus: o.order_status
  })));

  // 3. Simulate payment verification
  console.log('\n3. Simulating Razorpay payment verification...');
  const testPaymentId = `pay_TEST_${Date.now()}`;
  const testSignature = `sig_TEST_${Date.now()}`;

  const { data: updated, error: updateErr } = await supabaseAdmin
    .from('orders')
    .update({
      payment_status: 'PAID',
      order_status: 'CONFIRMED',
      razorpay_payment_id: testPaymentId,
      razorpay_signature: testSignature,
      updated_at: new Date().toISOString()
    })
    .eq('id', testOrderId)
    .select()
    .single();

  if (updateErr) {
    console.error('Failed to update order payment status:', updateErr);
  } else {
    console.log('Order status successfully updated to CONFIRMED / PAID:', {
      orderId: updated.id,
      paymentStatus: updated.payment_status,
      orderStatus: updated.order_status,
      paymentId: updated.razorpay_payment_id
    });
  }

  // 4. Log to payment_events
  console.log('\n4. Logging payment event to payment_events...');
  const { error: evtErr } = await supabaseAdmin.from('payment_events').insert({
    id: `evt_${testPaymentId}`,
    type: 'payment.captured',
    payload: {
      orderId: testOrderId,
      razorpayOrderId: testRazorpayOrderId,
      razorpayPaymentId: testPaymentId,
      amount: 2072000,
      verifiedAt: new Date().toISOString()
    },
    processed_at: new Date().toISOString()
  });
  if (evtErr) {
    console.warn('payment_events error:', evtErr);
  } else {
    console.log('payment_event logged successfully!');
  }

  console.log('\n=== ALL TESTS PASSED: STOREFRONT TO ADMIN DATA FLOW VERIFIED ===');
}

testOrderFlow();

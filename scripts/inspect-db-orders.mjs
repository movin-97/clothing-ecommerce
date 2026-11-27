import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function inspect() {
  console.log('--- Checking remote categories ---');
  const { data: categories, error: catErr } = await supabase.from('categories').select('*');
  console.log('Categories count:', categories?.length, 'Error:', catErr?.message);
  if (categories && categories.length > 0) {
    console.log('Sample category keys:', Object.keys(categories[0]));
    console.log('Categories:', categories.map(c => ({ slug: c.slug, name: c.name, gst_rate: c.gst_rate })));
  }

  console.log('\n--- Checking remote products ---');
  const { data: products, error: prodErr } = await supabase.from('products').select('id, slug, name, base_price, category_slug').limit(5);
  console.log('Products sample:', products);

  console.log('\n--- Checking remote orders ---');
  const { data: orders, error: ordErr } = await supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(5);
  console.log('Orders count:', orders?.length, 'Error:', ordErr?.message);
  if (orders && orders.length > 0) {
    for (const o of orders) {
      console.log('\nOrder ID:', o.id);
      console.log('  Customer ID:', o.customer_id);
      console.log('  Payment Status:', o.payment_status);
      console.log('  Order Status:', o.order_status);
      console.log('  Subtotal:', o.subtotal);
      console.log('  Tax Amount:', o.tax_amount);
      console.log('  Estimated Total:', o.estimated_total);
      console.log('  Delivery Address:', o.delivery_address);
      console.log('  Items count:', Array.isArray(o.items) ? o.items.length : 0);
      if (Array.isArray(o.items) && o.items[0]) {
        console.log('  Sample item:', o.items[0]);
      }
      console.log('  Razorpay Order ID:', o.razorpay_order_id);
      console.log('  Razorpay Payment ID:', o.razorpay_payment_id);
    }
  }
}

inspect();

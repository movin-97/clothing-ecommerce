import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const parts = l.trim().split('=');
  if (parts.length >= 2 && !parts[0].startsWith('#')) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  }
});

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function testEdgeFunction() {
  console.log('Testing create-razorpay-order edge function on:', env.NEXT_PUBLIC_SUPABASE_URL);
  try {
    const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
      body: { items: [], deliveryAddress: {} }
    });
    console.log('Response data:', data);
    console.log('Response error:', error);
  } catch (err) {
    console.error('Fetch caught error:', err);
  }
}

testEdgeFunction();

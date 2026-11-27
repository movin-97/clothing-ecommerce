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

async function run() {
  const payload = {
    name: 'Probe Test Without GST',
    slug: 'probe-test-slug',
    description: 'Testing insert without gst_rate',
    image: null,
    is_active: true,
    sort_order: 0,
  };
  const res = await supabase.from('categories').insert([payload]).select();
  console.log('Result without gst_rate:', res.error ? res.error.message : 'SUCCESS', res.data);
  if (!res.error) {
    await supabase.from('categories').delete().eq('slug', 'probe-test-slug');
    console.log('Cleaned up probe record.');
  }
}

run();

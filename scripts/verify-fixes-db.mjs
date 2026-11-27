import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const eq = l.indexOf('=');
  if (eq !== -1 && !l.trim().startsWith('#')) {
    env[l.slice(0, eq).trim()] = l.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
  }
});

const s = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data: logs, count } = await s.from('audit_logs').select('*', { count: 'exact' });
  console.log('Audit logs total count:', count, 'sample:', logs ? logs[0] : null);

  const { data: rev, error: revErr } = await s.from('product_reviews').select('*').limit(1);
  console.log('Product reviews table:', { exists: !revErr, error: revErr?.message });

  const { data: prods, error: prodErr } = await s.from('products').select('id, rating, review_count').limit(1);
  console.log('Products columns rating & review_count:', prods ? prods[0] : null);
}

run().catch(console.error);

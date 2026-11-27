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

async function scan() {
  console.log('--- EXACT INVENTORY OF TEST RECORDS TAGGED WITH 292329 ---');
  const tables = ['categories', 'collections', 'products', 'inventory', 'orders', 'profiles', 'audit_logs'];
  const allFound = {};

  for (const t of tables) {
    const { data, error } = await supabase.from(t).select('*');
    if (error) {
      console.log(`Table ${t}: Error -> ${error.message}`);
      continue;
    }
    const matching = (data || []).filter(row => {
      const json = JSON.stringify(row);
      return json.includes('292329');
    });

    allFound[t] = matching;
    console.log(`\nTable "${t}" contains ${matching.length} records created during Run 292329:`);
    for (const m of matching) {
      if (t === 'categories') {
        console.log(`  - Category ID: ${m.id} | Slug: ${m.slug} | Name: "${m.name}"`);
      } else if (t === 'collections') {
        console.log(`  - Collection ID: ${m.id} | Slug: ${m.slug} | Title: "${m.title}"`);
      } else if (t === 'products') {
        console.log(`  - Product ID: ${m.id} | SKU: ${m.sku} | Name: "${m.name}" | Stock: ${m.total_stock}`);
      } else if (t === 'inventory') {
        console.log(`  - Inventory SKU: ${m.sku} | Size: ${m.size} | Available: ${m.available_stock} | Reserved: ${m.reserved_stock}`);
      } else {
        console.log(`  - ID: ${m.id} | Raw: ${JSON.stringify(m).slice(0, 100)}`);
      }
    }
  }
}

scan();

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

async function inspectTables() {
  console.log('--- Inspecting Table Columns via Migrations and Schema ---');
  // We can read migration 000001 for exact column definitions
  const migration1 = fs.readFileSync('supabase/migrations/20261118000001_initial_schema.sql', 'utf8');
  
  const tables = ['categories', 'collections', 'products', 'inventory', 'orders', 'profiles', 'staff_roles', 'audit_logs'];
  for (const t of tables) {
    const regex = new RegExp(`CREATE TABLE (?:IF NOT EXISTS )?public\\.${t} \\(([\\s\\S]*?)\\);`, 'i');
    const match = migration1.match(regex);
    if (match) {
      console.log(`\n=== Table: public.${t} ===`);
      const lines = match[1].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('--') && !l.startsWith('CONSTRAINT') && !l.startsWith('PRIMARY KEY') && !l.startsWith('FOREIGN KEY'));
      lines.slice(0, 15).forEach(col => console.log('  ', col.replace(/,$/, '')));
    }
  }
}

inspectTables();

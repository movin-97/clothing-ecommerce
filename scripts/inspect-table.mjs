import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const p = l.trim().split('=');
  if (p.length >= 2 && !p[0].startsWith('#')) {
    env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  }
});

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await admin.from('profiles').select('*').limit(1);
  console.log('profiles sample:', data ? Object.keys(data[0] || {}) : 'No data', error);
  const { data: userProf } = await admin.from('profiles').select('*').eq('id', '8db2fce8-a35b-47ef-9a0a-ca39ccaebab5');
  console.log('movin profile:', userProf);
}

run();

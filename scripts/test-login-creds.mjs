import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const p = l.trim().split('=');
  if (p.length >= 2 && !p[0].startsWith('#')) {
    env[p[0].trim()] = p.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
  }
});

const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

async function test() {
  const passwords = ['movin@gmail.com', 'thanamovin1997@gmail.com', 'Password123!', 'Admin@12345', 'Secret123!'];
  for (const email of ['movin@gmail.com', 'thanamovin1997@gmail.com']) {
    for (const pw of passwords) {
      const res = await sb.auth.signInWithPassword({ email, password: pw });
      if (!res.error) {
        console.log(`✓ SUCCESS: ${email} with password: ${pw}`);
        break;
      }
    }
  }
}

test();

import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
fs.readFileSync('.env.local', 'utf8').split('\n').forEach(l => {
  const parts = l.trim().split('=');
  if (parts.length >= 2 && !parts[0].startsWith('#')) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
  }
});

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await admin.auth.admin.listUsers();
  if (error) {
    console.error('Error:', error);
  } else {
    console.log('Users in Supabase Auth:');
    for (const u of data.users) {
      console.log(` - Email: ${u.email} | ID: ${u.id} | Confirmed: ${Boolean(u.email_confirmed_at)}`);
    }
  }

  // Also check public.staff_roles
  const { data: staff, error: staffErr } = await admin.from('staff_roles').select('*');
  if (staffErr) {
    console.error('Staff roles error:', staffErr);
  } else {
    console.log('\nStaff Roles in Database:');
    for (const s of staff) {
      console.log(` - User ID: ${s.user_id} | Role: ${s.role} | Active: ${s.is_active}`);
    }
  }
}

run();

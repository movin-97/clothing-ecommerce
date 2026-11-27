import fs from 'fs';
import path from 'path';

const servicesDir = 'src/features/admin/services';
const files = [
  'admin-catalog-service.ts',
  'admin-customer-service.ts',
  'admin-finance-service.ts',
  'admin-marketing-service.ts',
  'admin-order-service.ts',
  'admin-procurement-service.ts',
  'admin-return-service.ts',
  'admin-settings-service.ts',
];

// Pattern to match old audit_logs.insert blocks
// Matches: // Audit log\ntry {\n  ...supabase.from('audit_logs').insert([...]);\n  ...} catch (auditErr) {\n  ...console.warn(...);\n}
const oldPattern = /\/\/ Audit log\s*\n\s*try \{[\s\S]*?await supabase\.from\('audit_logs'\)\.insert\(\[[\s\S]*?\]\);[\s\S]*?\} catch \([^)]+\) \{\s*\n\s*console\.warn\([^)]+\);\s*\n\s*\}/g;

let totalReplacements = 0;

for (const filename of files) {
  const filepath = path.join(servicesDir, filename);
  if (!fs.existsSync(filepath)) continue;

  let content = fs.readFileSync(filepath, 'utf8');
  const matches = content.match(oldPattern);
  if (matches) {
    console.log(filename + ': found ' + matches.length + ' old audit log block(s)');
    totalReplacements += matches.length;
  } else {
    console.log(filename + ': no old-style blocks found');
  }
}

console.log('Total old-style audit log blocks across all files:', totalReplacements);

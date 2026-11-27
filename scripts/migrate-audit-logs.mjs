/**
 * Migrate all direct audit_logs.insert() calls to use the secure RPC pattern.
 * Run once: node scripts/migrate-audit-logs.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const files = [
  'src/features/admin/services/admin-catalog-service.ts',
  'src/features/admin/services/admin-customer-service.ts',
  'src/features/admin/services/admin-finance-service.ts',
  'src/features/admin/services/admin-marketing-service.ts',
  'src/features/admin/services/admin-order-service.ts',
  'src/features/admin/services/admin-procurement-service.ts',
  'src/features/admin/services/admin-return-service.ts',
  'src/features/admin/services/admin-settings-service.ts',
];

// Regex patterns for different styles of audit log blocks
// Pattern A: try { const { data: userRes } ... audit_logs.insert ... } catch (auditErr) { console.warn }
// Pattern B: // Record Audit Log / // Audit Log with no userRes guard
// We need to extract action, entity_type, entity_id, metadata from each block

let totalChanged = 0;

for (const relPath of files) {
  const filepath = path.join(root, relPath);
  if (!fs.existsSync(filepath)) {
    console.log(`SKIP (not found): ${relPath}`);
    continue;
  }

  let content = fs.readFileSync(filepath, 'utf8');
  const original = content;

  // Add import at top if not already present
  if (!content.includes("from './admin-audit-helper'")) {
    // Insert import after the last existing import line
    content = content.replace(
      /^(import.*?;\n)(?!import)/ms,
      `$1import { writeAuditLog } from './admin-audit-helper';\n`
    );
  }

  // Replace pattern A: 
  // // Audit log
  // try {
  //   const { data: userRes } = await supabase.auth.getUser();
  //   if (userRes?.user) {
  //     await supabase.from('audit_logs').insert([{
  //       user_id: ..., staff_email: ..., action: 'X', entity_type: 'Y', entity_id: z, metadata: {}
  //     }]);
  //   }
  // } catch (auditErr) {
  //   console.warn(...);
  // }
  content = content.replace(
    /\/\/ Audit log\s*\n\s*try \{\s*\n\s*const \{ data: userRes \} = await supabase\.auth\.getUser\(\);\s*\n\s*if \(userRes\?\.user\) \{\s*\n\s*await supabase\.from\('audit_logs'\)\.insert\(\[\s*\{([^}]+)\}\s*\]\);\s*\n\s*\}\s*\n\s*\} catch \([^)]+\) \{\s*\n\s*console\.warn\([^)]+\);\s*\n\s*\}/g,
    (match, body) => {
      const action = extractField(body, 'action');
      const entityType = extractField(body, 'entity_type');
      const entityId = extractFieldRaw(body, 'entity_id');
      const metadata = extractMetadataBlock(body);
      return `// Audit log (via secure RPC — SEC-01 fix)\n  await writeAuditLog(supabase, ${action}, ${entityType}, ${entityId}, ${metadata});`;
    }
  );

  // Replace pattern B: without the if (userRes?.user) guard
  content = content.replace(
    /\/\/ (?:Audit log|Record Audit Log|Audit Log)\s*\n\s*try \{\s*\n\s*const \{ data: userRes \} = await supabase\.auth\.getUser\(\);\s*\n\s*await supabase\.from\('audit_logs'\)\.insert\(\[\s*\{([^}]+)\}\s*\]\);\s*\n\s*\} catch[^{]*\{[^}]*\}/g,
    (match, body) => {
      const action = extractField(body, 'action');
      const entityType = extractField(body, 'entity_type');
      const entityId = extractFieldRaw(body, 'entity_id');
      const metadata = extractMetadataBlock(body);
      return `// Audit log (via secure RPC — SEC-01 fix)\n  await writeAuditLog(supabase, ${action}, ${entityType}, ${entityId}, ${metadata});`;
    }
  );

  if (content !== original) {
    fs.writeFileSync(filepath, content, 'utf8');
    const count = (original.match(/await supabase\.from\('audit_logs'\)\.insert/g) || []).length;
    console.log(`UPDATED: ${relPath} (${count} audit_logs.insert call(s))`);
    totalChanged++;
  } else {
    console.log(`NO CHANGE: ${relPath}`);
  }
}

console.log(`\nDone. ${totalChanged} file(s) updated.`);

function extractField(body, field) {
  const m = body.match(new RegExp(`${field}:\\s*(['"\`][^'"\`]+['"\`]|\\w+(?:\\s*\\?\\s*\\.\\s*\\w+)*)`));
  return m ? m[1] : `'UNKNOWN'`;
}

function extractFieldRaw(body, field) {
  const m = body.match(new RegExp(`${field}:\\s*([^,\\n]+)`));
  return m ? m[1].trim() : 'null';
}

function extractMetadataBlock(body) {
  const m = body.match(/metadata:\s*(\{[^{}]*\})/);
  return m ? m[1] : '{}';
}

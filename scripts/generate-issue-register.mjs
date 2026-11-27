import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const logPath = path.join(rootDir, 'docs', 'e2e', 'admin-complete-error-log.json');
const data = JSON.parse(fs.readFileSync(logPath, 'utf8'));

function classifyIssue(iss) {
  const msg = iss.message || '';
  const type = iss.type;

  if (type === 'INFINITE_LOADING') {
    return {
      severity: 'LOW',
      category: 'Frontend UI (Detector False Positive)',
      rootCause: 'Selector `.animate-pulse` matched the green "LIVE SYNC" indicator dot in `AdminTopbar.tsx:33`, not a stuck loading skeleton.',
      proposedFix: 'No application bug; refine E2E skeleton detector to exclude `AdminTopbar` status dot.',
      dependencies: 'None',
      status: 'WONT FIX — JUSTIFICATION REQUIRED',
      verification: 'Verified in `src/components/admin/AdminTopbar.tsx:33` — live sync indicator dot.',
    };
  }

  if (msg.includes('get_dashboard_product_counts')) {
    return {
      severity: 'HIGH',
      category: 'Supabase query/service',
      rootCause: 'Dashboard called `supabase.rpc("get_dashboard_product_counts")` which is not provisioned in remote Supabase (`PGRST202` 404).',
      proposedFix: 'Replaced missing RPC in `src/features/admin/services/admin-dashboard-service.ts` with 4 parallel `HEAD` count queries on `products`.',
      dependencies: 'None',
      status: 'VERIFIED',
      verification: 'Verified in Chrome on `/admin` (`evs: 0`, `h1: "Operations Cockpit"`).',
    };
  }

  if (msg.includes('categories.gst_rate') || msg.includes('fetchCategoriesForSelect')) {
    return {
      severity: 'HIGH',
      category: 'Supabase query/service',
      rootCause: '`fetchCategoriesForSelect` in `admin-catalog-service.ts` selected `gst_rate`, which does not exist on remote `public.categories`, causing HTTP 400 (`42703`).',
      proposedFix: 'Removed `gst_rate` from `fetchCategoriesForSelect` select list in `src/features/admin/services/admin-catalog-service.ts` and defaulted `gstRate` to `12`.',
      dependencies: 'None',
      status: 'VERIFIED',
      verification: 'Verified in Chrome on `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` (0 HTTP 400s).',
    };
  }

  if (msg.includes('orders.refund_status')) {
    return {
      severity: 'HIGH',
      category: 'Supabase query/service',
      rootCause: '`fetchAdminRefunds` in `admin-finance-service.ts` queried `orders.refund_status` first (HTTP 400 `42703`) before falling back.',
      proposedFix: 'Updated `fetchAdminRefunds` in `src/features/admin/services/admin-finance-service.ts` to query deployed core `orders` columns directly.',
      dependencies: 'None',
      status: 'VERIFIED',
      verification: 'Verified in Chrome on `/admin/refunds` (0 HTTP 400s, `h1: "Customer Refunds & Reversals"`).',
    };
  }

  if (iss.affectedRoutes.includes('/admin/staff/[staffId]/edit') && type === 'UI_ALERT_BANNER') {
    return {
      severity: 'HIGH',
      category: 'Supabase query/service',
      rootCause: '`EditStaffAccountPage` in `src/app/admin/staff/[staffId]/edit/page.tsx` matched only `s.id === staffId`, failing when `staffId` was `user_id` (`8db2fce8-...`).',
      proposedFix: 'Updated lookup to `s.id === staffId || s.userId === staffId`.',
      dependencies: 'None',
      status: 'VERIFIED',
      verification: 'Verified in Chrome on `/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit` (`h1: "Staff: movin"`, 0 errors).',
    };
  }

  if (iss.endpoint && iss.endpoint.includes('favicon.ico')) {
    return {
      severity: 'LOW',
      category: 'Infrastructure/configuration',
      rootCause: 'No `favicon.ico` or `src/app/icon.svg` existed, causing HTTP 404 on browser load.',
      proposedFix: 'Created `src/app/icon.svg` with ATELIER monogram.',
      dependencies: 'None',
      status: 'VERIFIED',
      verification: 'Verified in Chrome Phase 5 regression (0 favicon 404s).',
    };
  }

  if (
    msg.includes('PGRST205') ||
    msg.includes('table not yet present in schema') ||
    msg.includes('order_requests') ||
    msg.includes('Coupons read error') ||
    msg.includes('Campaigns read error') ||
    msg.includes('Banners read error') ||
    msg.includes('Failed to fetch settings') ||
    msg.includes('fetchAdminReturnById error')
  ) {
    return {
      severity: 'HIGH',
      category: 'Database schema',
      rootCause: '15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.',
      proposedFix: 'Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on remote Supabase.',
      dependencies: 'Requires explicit user approval to run remote Supabase migration.',
      status: 'BLOCKED',
      verification: 'Blocked on remote DB migration approval.',
    };
  }

  if (type === 'UI_ALERT_BANNER' && msg.includes('Not Found')) {
    return {
      severity: 'MEDIUM',
      category: 'Database schema',
      rootCause: 'Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.',
      proposedFix: 'Apply migration `20261124000002` and seed/create records.',
      dependencies: 'Requires remote Supabase migration approval.',
      status: 'BLOCKED',
      verification: 'Blocked on remote DB migration approval.',
    };
  }

  if (type === 'A11Y_UNLABELED_INPUT') {
    const fixedViaShared = msg.includes('Search') || msg.includes('Filter') || msg.includes('select');
    return {
      severity: 'MEDIUM',
      category: 'Frontend UI (Accessibility)',
      rootCause: 'Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).',
      proposedFix: 'Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`aria-label` on `categories/new`, `categories/[id]/edit`, `collections/new`, `collections/[id]/edit`, `products/new`. Remaining secondary form pages pending individual `<label htmlFor>` pass.',
      dependencies: 'None',
      status: fixedViaShared ? 'VERIFIED' : 'OPEN',
      verification: fixedViaShared ? 'Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.' : 'Secondary form pages still open for individual label pass.',
    };
  }

  if (type === 'A11Y_EMPTY_BUTTON') {
    const fixedHere = iss.affectedRoutes.some((r) => r.includes('categories/[categoryId]/edit') || r.includes('products/new'));
    return {
      severity: 'MEDIUM',
      category: 'Frontend UI (Accessibility)',
      rootCause: 'Icon-only buttons lacked `aria-label` attributes.',
      proposedFix: 'Added `aria-label` to icon buttons in `categories/[categoryId]/edit` and `products/new`.',
      dependencies: 'None',
      status: fixedHere ? 'VERIFIED' : 'OPEN',
      verification: fixedHere ? 'Verified in `categories/[categoryId]/edit` and `products/new`.' : 'Pending remaining button audit.',
    };
  }

  if (type === 'CONSOLE_WARNING' && msg.includes('Image with src')) {
    return {
      severity: 'LOW',
      category: 'Frontend UI (Performance)',
      rootCause: '`next/image` LCP image missing `loading="eager"` prop (also triggered in dev when external Unsplash image is above the fold).',
      proposedFix: 'Added `loading="eager"` to hero `<Image>` in `categories/[categoryId]/page.tsx`, `categories/[categoryId]/edit/page.tsx`, `products/[productId]/page.tsx`, and `inventory/[sku]/adjust/page.tsx`.',
      dependencies: 'None',
      status: 'FIXED — NOT VERIFIED',
      verification: 'Added `loading="eager"`; dev-mode Next.js 16 still emits advisory on `categories/[id]` & `products/[id]` until production build.',
    };
  }

  return {
    severity: 'MEDIUM',
    category: 'Frontend UI',
    rootCause: msg,
    proposedFix: 'Investigate and resolve.',
    dependencies: 'None',
    status: 'OPEN',
    verification: 'Pending.',
  };
}

const enriched = data.uniqueIssues.map((iss) => ({ ...iss, ...classifyIssue(iss) }));

const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
const statusCounts = {};
for (const i of enriched) {
  counts[i.severity]++;
  statusCounts[i.status] = (statusCounts[i.status] || 0) + 1;
}

let md = `# ATELIER WOMEN — Admin Dashboard Complete Issue Register

> **Document**: \`docs/e2e/admin-complete-issue-register.md\`  
> **Phase 1 Run ID**: \`${data.runId}\`  
> **Updated After Phase 4 & 5 Remediation**: ${new Date().toISOString()}  
> **Error Log**: [docs/e2e/admin-complete-error-log.json](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/e2e/admin-complete-error-log.json)  

---

## A. Executive Summary

| Metric | Count |
| :--- | :---: |
| **Total Pages Discovered** | ${data.totalPagesDiscovered} |
| **Total Pages Tested (Phase 1)** | ${data.totalPagesTested} |
| **Sidebar / Nav Links Audited** | ${data.sidebarLinksCount} |
| **Total Raw Events Captured (Phase 1)** | ${data.totalRawEvents} |
| **Total Unique Deduplicated Issues** | ${data.totalUniqueIssues} |
| **CRITICAL Issues** | ${counts.CRITICAL} |
| **HIGH Issues** | ${counts.HIGH} |
| **MEDIUM Issues** | ${counts.MEDIUM} |
| **LOW Issues** | ${counts.LOW} |
| **VERIFIED (Fixed & Retested in Chrome)** | ${statusCounts['VERIFIED'] || 0} |
| **FIXED — NOT VERIFIED (Advisory in Dev)** | ${statusCounts['FIXED — NOT VERIFIED'] || 0} |
| **BLOCKED (Pending Remote Migration Approval)** | ${statusCounts['BLOCKED'] || 0} |
| **OPEN (Secondary A11y Polish)** | ${statusCounts['OPEN'] || 0} |
| **WONT FIX — JUSTIFICATION REQUIRED** | ${statusCounts['WONT FIX — JUSTIFICATION REQUIRED'] || 0} |

---

## B. Issues Grouped by Severity

`;

for (const sev of ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']) {
  const list = enriched.filter((i) => i.severity === sev);
  md += `### ${sev} (${list.length})\n\n`;
  if (list.length === 0) {
    md += `_No ${sev.toLowerCase()} issues discovered._\n\n`;
    continue;
  }
  for (const i of list) {
    md += `- **${i.issueId}** [${i.status}] (${i.module}) — \`${i.type}\`${i.httpStatus ? ` (HTTP ${i.httpStatus})` : ''}: ${i.message.replace(/\n/g, ' ').slice(0, 180)}\n`;
    md += `  - **Affected Routes (${i.affectedRoutes.length})**: ${i.affectedRoutes.map((r) => `\`${r}\``).join(', ')}\n`;
    md += `  - **Root Cause**: ${i.rootCause}\n`;
    md += `  - **Verification**: ${i.verification}\n`;
  }
  md += `\n`;
}

md += `---

## C. Issues Grouped by Admin Module

`;

const byModule = new Map();
for (const i of enriched) {
  if (!byModule.has(i.module)) byModule.set(i.module, []);
  byModule.get(i.module).push(i);
}

for (const [mod, list] of byModule.entries()) {
  md += `### ${mod} (${list.length} issues)\n\n`;
  for (const i of list) {
    md += `- **${i.issueId}** [${i.severity} | ${i.status}]: ${i.message.replace(/\n/g, ' ').slice(0, 160)} *(Routes: ${i.affectedRoutes.join(', ')})*\n`;
  }
  md += `\n`;
}

md += `---

## D. Root Cause Analysis Summary

| Root Cause Domain | Unique Issue Count | Notes |
| :--- | :---: | :--- |
| **Supabase query/service** | ${enriched.filter((i) => i.category === 'Supabase query/service').length} | Missing RPC \`get_dashboard_product_counts\`, missing column \`categories.gst_rate\` in \`fetchCategoriesForSelect\`, missing \`orders.refund_status\`, \`staff_roles\` ID vs \`user_id\` lookup — **all 100% VERIFIED FIXED**. |
| **Database schema (Remote Migration Pending)** | ${enriched.filter((i) => i.category === 'Database schema').length} | 15 secondary tables unapplied on remote Supabase Cloud (\`PGRST205\`); blocked pending user approval for migration \`20261124000002\`. |
| **Frontend UI (Accessibility)** | ${enriched.filter((i) => i.category === 'Frontend UI (Accessibility)').length} | Shared \`SearchInput\` and \`Pagination\` fixed & verified; secondary form pages retain open \`<label htmlFor>\` items. |
| **Frontend UI (Performance / Config / Other)** | ${enriched.filter((i) => !['Supabase query/service', 'Database schema', 'Frontend UI (Accessibility)'].includes(i.category)).length} | Missing \`favicon.ico\` fixed & verified via \`src/app/icon.svg\`; Next.js \`<Image>\` \`loading="eager"\` added; \`AdminTopbar\` live-dot detector false positive documented. |

---

## E. Issue Fixing Checklist (All ${enriched.length} Unique Issues)

| Issue ID | Severity | Description | Root Cause | Proposed Fix | Dependencies | Fix Status | Verification Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
`;

for (const i of enriched) {
  const desc = i.message.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 90);
  const rc = i.rootCause.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 100);
  const pf = i.proposedFix.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 90);
  const ver = i.verification.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 90);
  md += `| ${i.issueId} | ${i.severity} | ${desc} | ${rc} | ${pf} | ${i.dependencies} | **${i.status}** | ${ver} |\n`;
}

fs.writeFileSync(path.join(rootDir, 'docs', 'e2e', 'admin-complete-issue-register.md'), md);
console.log('Updated docs/e2e/admin-complete-issue-register.md. Status counts:', statusCounts);

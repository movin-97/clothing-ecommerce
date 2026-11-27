// ==============================================================================
// ATELIER WOMEN — Admin Dashboard & Storefront Remediation Verification Suite
// Validates Route Integrity, Layout Scroll, Typography, Realtime & Data Source
// ==============================================================================

import fs from 'fs';
import path from 'path';

let passCount = 0;
let failCount = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  ✅ [PASS] ${testName}`);
    passCount++;
  } else {
    console.error(`  ❌ [FAIL] ${testName}${details ? ` -> ${details}` : ''}`);
    failCount++;
  }
}

console.log('\n================================================================');
console.log('ATELIER WOMEN — REMEDIATION VERIFICATION SUITE');
console.log('================================================================\n');

// ------------------------------------------------------------------------------
// Test Suite 1: Full Route & Link Integrity
// ------------------------------------------------------------------------------
console.log('--- SUITE 1: STOREFRONT & ADMIN ROUTE INTEGRITY ---');

const requiredRoutes = [
  'src/app/(store)/privacy/page.tsx',
  'src/app/(store)/privacy-policy/page.tsx',
  'src/app/(store)/terms/page.tsx',
  'src/app/(store)/terms-and-conditions/page.tsx',
  'src/app/(store)/shipping/page.tsx',
  'src/app/(store)/shipping-policy/page.tsx',
  'src/app/(store)/returns/page.tsx',
  'src/app/(store)/return-policy/page.tsx',
  'src/app/(store)/refund-policy/page.tsx',
  'src/app/(store)/size-guide/page.tsx',
  'src/app/(store)/garment-care/page.tsx',
  'src/app/(store)/contact/page.tsx',
  'src/app/(store)/about/page.tsx',
  'src/app/(store)/faq/page.tsx',
  'src/app/(store)/orders/page.tsx',
  'src/app/(store)/track-order/page.tsx',
  'src/app/(store)/categories/page.tsx',
  'src/app/(store)/campaign/autumn-winter-2026/page.tsx',
];

for (const routePath of requiredRoutes) {
  assert(fs.existsSync(routePath), `Route exists: ${routePath}`);
}

const adminPageContent = fs.readFileSync('src/app/admin/page.tsx', 'utf-8');
assert(
  !adminPageContent.includes('href="/admin/purchase-orders/new"') &&
  adminPageContent.includes('/admin/procurement/purchase-orders/new'),
  'Admin quick action link routes correctly to /admin/procurement/purchase-orders/new'
);

// ------------------------------------------------------------------------------
// Test Suite 2: Admin Dashboard Layout & Scroll Architecture
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 2: ADMIN LAYOUT & SCROLL ARCHITECTURE ---');

const adminLayoutContent = fs.readFileSync('src/app/admin/layout.tsx', 'utf-8');
assert(
  adminLayoutContent.includes('h-dvh overflow-hidden flex bg-[#FBFBF9] admin-typography'),
  'Admin shell uses fixed 100dvh viewport with overflow-hidden and admin-typography'
);
assert(
  adminLayoutContent.includes('document.body.style.overflow = \'hidden\''),
  'Mobile sidebar drawer enforces background body scroll locking'
);
assert(
  adminLayoutContent.includes('e.key === \'Escape\'') && adminLayoutContent.includes('setMobileSidebarOpen(false)'),
  'Mobile sidebar drawer handles Escape key dismissal gracefully'
);
assert(
  adminLayoutContent.includes('flex-1 min-h-0 overflow-y-auto overflow-x-hidden'),
  'Admin main workspace is an independent vertical scroll container with min-h-0'
);

const adminSidebarContent = fs.readFileSync('src/components/admin/AdminSidebar.tsx', 'utf-8');
assert(
  adminSidebarContent.includes('flex-1 min-h-0 overflow-y-auto'),
  'Admin sidebar navigation list has independent scrolling with flex-1 min-h-0'
);
assert(
  adminSidebarContent.includes('atelier_admin_sidebar_collapsed') &&
  adminSidebarContent.includes('atelier_admin_collapsed_groups'),
  'Admin sidebar persists user preferences for sidebar collapse and navigation groups'
);
assert(
  adminSidebarContent.includes('PanelLeftOpen') && adminSidebarContent.includes('PanelLeftClose'),
  'Admin sidebar provides explicit desktop collapse/expand controls'
);

// ------------------------------------------------------------------------------
// Test Suite 3: Typography Isolation & Tabular Figures
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 3: TYPOGRAPHY ISOLATION & TABULAR FIGURES ---');

const pageHeaderContent = fs.readFileSync('src/components/admin/AdminPageHeader.tsx', 'utf-8');
assert(
  !pageHeaderContent.includes('font-serif') && pageHeaderContent.includes('font-sans'),
  'AdminPageHeader uses enterprise font-sans instead of luxury font-serif'
);

const emptyStateContent = fs.readFileSync('src/components/admin/EmptyState.tsx', 'utf-8');
assert(
  !emptyStateContent.includes('font-serif') && emptyStateContent.includes('font-sans'),
  'EmptyState uses enterprise font-sans instead of luxury font-serif'
);

const errorStateContent = fs.readFileSync('src/components/admin/ErrorState.tsx', 'utf-8');
assert(
  !errorStateContent.includes('font-serif') && errorStateContent.includes('font-sans'),
  'ErrorState uses enterprise font-sans instead of luxury font-serif'
);

const confirmDialogContent = fs.readFileSync('src/components/admin/ConfirmationDialog.tsx', 'utf-8');
assert(
  !confirmDialogContent.includes('font-serif') && confirmDialogContent.includes('font-sans'),
  'ConfirmationDialog uses enterprise font-sans instead of luxury font-serif'
);

const rootLayoutContent = fs.readFileSync('src/app/layout.tsx', 'utf-8');
assert(
  rootLayoutContent.includes('Inter') && rootLayoutContent.includes('--font-admin'),
  'RootLayout configures Inter font variable --font-admin for enterprise usage'
);
assert(
  rootLayoutContent.includes('${inter.variable}'),
  'RootLayout injects inter.variable into the HTML element'
);

const globalsCssContent = fs.readFileSync('src/app/globals.css', 'utf-8');
assert(
  globalsCssContent.includes('--font-admin: var(--font-admin)'),
  'globals.css defines --font-admin design token'
);
assert(
  globalsCssContent.includes('.admin-typography') && globalsCssContent.includes('tabular-nums'),
  'globals.css configures .admin-typography with tabular-nums for numeric figures'
);
assert(
  globalsCssContent.includes('h1,') && globalsCssContent.includes('var(--font-serif)'),
  'globals.css preserves Cormorant Garamond luxury serif for storefront headings'
);

// ------------------------------------------------------------------------------
// Test Suite 4: Mock Data Decoupling
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 4: MOCK DATA DECOUPLING & SUPABASE INTEGRATION ---');

const newArrivalsContent = fs.readFileSync('src/components/storefront/home/NewArrivalsSection.tsx', 'utf-8');
assert(
  !newArrivalsContent.includes('from \'@/lib/mock-data/products\''),
  'NewArrivalsSection does not import from mock-data/products'
);
assert(
  newArrivalsContent.includes('getCatalogProducts'),
  'NewArrivalsSection queries catalog products dynamically'
);

const categorySectionContent = fs.readFileSync('src/components/storefront/home/CategorySection.tsx', 'utf-8');
assert(
  !categorySectionContent.includes('from \'@/lib/mock-data/products\''),
  'CategorySection does not import from mock-data/products'
);
assert(
  categorySectionContent.includes('getSupabaseBrowserClient'),
  'CategorySection queries Supabase categories table'
);

const trendingCollContent = fs.readFileSync('src/components/storefront/home/TrendingCollections.tsx', 'utf-8');
assert(
  !trendingCollContent.includes('from \'@/lib/mock-data/products\''),
  'TrendingCollections does not import from mock-data/products'
);
assert(
  trendingCollContent.includes('getSupabaseBrowserClient'),
  'TrendingCollections queries Supabase collections table'
);

const productCardContent = fs.readFileSync('src/components/storefront/product/ProductCard.tsx', 'utf-8');
assert(
  !productCardContent.includes('from \'@/lib/mock-data/products\''),
  'ProductCard does not import from mock-data/products'
);

const searchPageContent = fs.readFileSync('src/app/(store)/search/page.tsx', 'utf-8');
assert(
  !searchPageContent.includes('FALLBACK_PRODUCTS'),
  'Search page does not initialize with FALLBACK_PRODUCTS'
);

// ------------------------------------------------------------------------------
// Test Suite 5: Admin UI/UX & Product Catalog Standardization
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 5: ADMIN UI/UX & PRODUCT CATALOG STANDARDIZATION ---');

const toolbarContent = fs.readFileSync('src/components/admin/DataTableToolbar.tsx', 'utf-8');
assert(
  !toolbarContent.includes('max-w-2xl'),
  'DataTableToolbar removes restrictive max-w-2xl constraint'
);
assert(
  toolbarContent.includes('sm:w-80'),
  'DataTableToolbar provides generous width for search input'
);

const searchInputContent = fs.readFileSync('src/components/admin/SearchInput.tsx', 'utf-8');
assert(
  searchInputContent.includes('h-9'),
  'SearchInput enforces consistent 36px (h-9) enterprise control height'
);

const adminProductsContent = fs.readFileSync('src/app/admin/products/page.tsx', 'utf-8');
assert(
  adminProductsContent.includes('emptyTitle = `No garments matching "${search}"`') &&
  adminProductsContent.includes('emptyTitle = \'No garments match selected filters\'') &&
  adminProductsContent.includes('emptyTitle = \'Your product catalog is empty\''),
  'Product catalog dynamically distinguishes between empty catalog, search failure, and filter exclusions'
);

// ------------------------------------------------------------------------------
// Test Suite 6: Realtime Architecture & Channel Lifecycle
// ------------------------------------------------------------------------------
console.log('\n--- SUITE 6: SUPABASE REALTIME ARCHITECTURE ---');

assert(
  fs.existsSync('src/hooks/useRealtimeSync.ts'),
  'useRealtimeSync hook file exists'
);

const hookContent = fs.readFileSync('src/hooks/useRealtimeSync.ts', 'utf-8');
assert(
  hookContent.includes('.channel(') &&
  hookContent.includes('postgres_changes') &&
  hookContent.includes('removeChannel'),
  'useRealtimeSync subscribes to postgres_changes and guarantees channel teardown'
);

const pdpFormContent = fs.readFileSync('src/features/products/components/ProductPurchaseForm.tsx', 'utf-8');
assert(
  pdpFormContent.includes('useRealtimeSync') && pdpFormContent.includes('table: \'products\''),
  'ProductDetail purchase form connects to Realtime product stock updates'
);

const cartContextContent = fs.readFileSync('src/features/cart/context/CartContext.tsx', 'utf-8');
assert(
  cartContextContent.includes('useRealtimeSync') && cartContextContent.includes('table: \'coupons\''),
  'CartContext connects to Realtime coupon deactivation updates'
);
assert(
  cartContextContent.includes('reconcileCartWithLiveDatabase'),
  'CartContext reconciles cart items against live database'
);

// ------------------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------------------
console.log('\n================================================================');
console.log(`TOTAL TESTS: ${passCount + failCount} | PASSED: ${passCount} | FAILED: ${failCount}`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('🌟 ALL ADMIN-STOREFRONT REMEDIATION INTEGRITY TESTS PASSED 🌟\n');
  process.exit(0);
}

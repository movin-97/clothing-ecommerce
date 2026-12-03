# Front Store API Optimization — Final Report

**Phase 1: PASS for implementation and local/mock verification. Phase 2: PASS for local synthetic verification. Phase 3: PASS for implementation and local/browser verification.** The Search RPC availability remains an external deployment dependency; this phase did not change or claim to fix it.

## Summary and measured changes

The product detail server read now uses Next.js per-render `fetch` memoization with `cache: 'no-store'`. A direct request trace against the rebuilt production server measured product reads changing from **2 to 1**. Two separate direct product requests produced two product GETs total, confirming no cross-request reuse. The Size Guide modal changed from **2 modal-open reads to 0** when a valid initial guide exists. Settings, category, and collection routes were already one request each in the baseline and remain one.

Mocked Supabase integration tests cover profile update, address creation/edit/deletion/default selection, fresh-state reads, and wrong-owner isolation. No production customer session was used. Search returns `PGRST202`; read-only remote migration history confirms the defining migration is pending and was not applied.

## Targeted server-side request counts

| Operation | Baseline | Phase 1 | Phase 2 | Phase 3 |
| --- | ---: | ---: | ---: | ---: |
| Product detail SSR product reads | 2 | 1 per render | 1 per render | 1 per fresh 60-second Next cache entry; SSR count not independently traced |
| Size Guide modal reads with valid initial guide | 2 | 0 modal-open reads | 0 modal-open reads | 0 modal-open reads; unresolved guide lookup cached for 5 minutes |
| Public business settings | 1 | 1 | 1 | 1 (unchanged; not cached across requests) |
| Category metadata/page read | 1 | 1 | 1 | 1 per fresh 60-second Next cache entry; SSR count not independently traced |
| Collection metadata/page read | 1 | 1 | 1 | 1 per fresh 60-second Next cache entry; SSR count not independently traced |
| Profile/address mutation profile reads | Not recorded | 0 within successful address mutations; profile update service has 0 internal reads | 0 within successful address mutations | 0 within successful address mutations; private reads remain uncached |
| Repeated public listing/filter query in one storefront session | Baseline route replay did not exercise filter revisits | — | — | First changed sort: 1 RPC + 1 direct fallback GET; returning to a fresh cached sort key: 0 additional Supabase requests |
| Size Guide on PDP | Baseline reported 2 modal-open reads | 0 modal-open reads when a valid guide is already passed | — | Existing product/category resolver reads are cached for 5m; opening the modal issued 0 additional reads |

The previous audit's expected baseline values of 2 for settings/category/collection were not supported by the captured pre-change server trace. Mocked profile/address mutation tests are not remote browser counts; exact pre-change mutation counts were not present in the supplied baseline artifact.

## Public route replay

The same 28-route guest sequence was run against the current production build. Browser request totals matched baseline for Home (45), All Products (54), New Arrivals (57), Kurtis (55), Kurta Sets (54), Collections (41), collection detail (54), product detail (64), product revisit (60), categories (56/54/56), search (68/66/66), pagination URLs (64/64), Size Guide (32), and public CMS pages (35–36 except Garment Care 33). Existing search and missing CMS HTTP errors remained. Guest account route browser totals were My Orders 55 vs 59, Wishlist 42 vs 44, and Bag 43 vs 44; these framework/RSC counts are not presented as Supabase request savings.

## Code and test results

- Product detail SSR: one Supabase `products` GET per direct render, down from two.
- Settings/category/collection SSR: one relevant data GET each, matching baseline.
- Size Guide with actual published data: modal rendered the `Kurtis Size Guide` chart; opening caused zero additional `size_guides` requests.
- Size Guide mocked component tests: no initial guide fetched and displayed a matching synthetic category chart; valid initial guide caused zero resolver calls.
- Product page: metadata title and heading rendered as `GrowGym`; a size option could be selected without adding to cart.
- Mocked profile/address integration: 6/6 passed, including fresh reads after mutation and wrong-owner deletion isolation.
- TypeScript, full-project ESLint, and production build: passed. Build required rerun outside the sandbox after Windows `spawn EPERM`.

See [Phase 1 report](</C:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/audit/PHASE_1_IMPLEMENTATION_REPORT.md>) and [performance baseline](</C:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/audit/FRONT_STORE_PERFORMANCE_BASELINE.md>) for full measurements and test details.

## External Search RPC dependency

The frontend RPC name/argument names match the local SQL definition. Remote PostgREST returns `PGRST202`, and the read-only migration list shows these local migrations are missing remotely:

- `20261201000004_coupon_usage_reservations`
- `20261202000001_storefront_pagination_return_window` — defines `public.get_storefront_product_page`.

Neither migration was applied. Search remains externally blocked pending the approved migration workflow and remote verification. The existing direct product fallback still renders search results.

## Phase 3 public data cache

- One TanStack Query v5 `QueryClient` is provided from the existing `StorefrontProviders` boundary. It caches only public catalog and size-guide data; no auth, profile, address, cart, wishlist, review eligibility, payment, or order data is put in the query cache.
- Browser query defaults are 60 seconds stale time, 15 minutes garbage collection, focus refetch, and one retry. Size-guide results use 5 minutes stale time and 30 minutes garbage collection.
- Server-side public product, paginated listing, category, collection, variety, and related-product reads use Next.js Data Cache with a 60-second revalidation window. Published CMS page records use 300 seconds. Product detail's anon-key GET also has a 60-second revalidation window. The provider is request-local during server rendering and a singleton only within the mounted storefront client tree.
- Cache keys include normalized filter sets, exact search terms, page/page size, collection and new-arrival mode. First-page server data seeds only its exact initial key; it cannot seed a different page or filter. The existing Search RPC/direct-product fallback behavior is unchanged.
- Freshness is bounded by those TTLs and stale queries refresh on focus. There is no on-demand cache invalidation path wired to Admin CRUD in this phase; a catalog edit can therefore take up to 60 seconds and a CMS edit up to 5 minutes to appear in a warm cache. Checkout remains authoritative and does not use this cache.

### Phase 3 verification evidence

- Mocked query-cache checks: 7 assertions passed for key normalization/separation, concurrent same-key deduplication, fresh-value reuse, invalidation, and page/filter seed isolation.
- Local production browser run against the configured public Supabase endpoint: All Products first render made no browser Supabase request; changing sort made one `get_storefront_product_page` RPC and one direct-products fallback read; returning to the previous sort made no additional request. These are public read-only calls; no account or write flow was exercised.
- Product detail loaded and rendered. Its Size Guide resolver performed the expected product-specific then category lookup (2 reads because the product-specific record was absent); opening the modal made 0 additional `size_guides` reads.
- Route smoke: Categories, Collections, New Arrivals, Kurtis category, Kurta Sets collection, and Search rendered with no browser runtime exceptions.
- Nine viewport checks on `/products` (320, 375, 390, 430, 768, 1024, 1280, 1440, 1920 px): no horizontal overflow. Screenshots were saved outside the repository under the OS temp directory (`phase3-browser-artifacts`).
- These browser reads came from the local application configured with the project's public Supabase endpoint; they were not a mocked remote integration. No login, customer data, or database mutation was used. Server-to-Supabase request counts were not independently instrumented in this run, so no exact SSR request reduction is claimed beyond the configured Next revalidation behavior.
- `pnpm exec tsc --noEmit`: PASS. `pnpm run lint`: PASS. `pnpm run build`: PASS; 105 static pages generated. The first sandbox build attempt was blocked by Windows `spawn EPERM`; the same local build passed with worker-process permission.

## Scope and safety

- Admin Panel: not modified.
- Payment/checkout, pricing, shipping, coupons, and order lifecycle: not modified.
- Production customer data: not changed; mocked records were synthetic and in-memory.
- RLS/auth protections: no policies or authorization boundaries changed.
- Production deployment/configuration: none.
- Git operations: none.

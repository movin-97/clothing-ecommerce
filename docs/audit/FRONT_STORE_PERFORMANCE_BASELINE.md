# Front Store Performance Baseline

Captured before Phase 1 source changes on 2 December 2026. Environment: local production build served at `127.0.0.1:3001`, Chrome headless, fresh guest profile, current local environment configuration. Browser requests were observed with Chrome DevTools Protocol. The local app may make read-only requests to its configured Supabase project. No authentication, cart mutation, wishlist mutation, payment, refund, or database write was performed.

## Audit input availability

The requested `FRONT_STORE_API_AUDIT_REPORT.md` was not present in the workspace, including ignored files and `docs`, `scripts`, and `scratch`. The audit figures supplied in the task (50 routes, 54 operations, 11 repeated patterns, 7 potentially unnecessary patterns, 14 needing live verification) are treated as the reference input, but the report’s per-operation findings could not be checked. This baseline supplements those supplied figures with measured browser-network observations.

## Measurement method and limits

- Each row is one direct route navigation in a single sequential browser session. The browser cache and Next.js link prefetch can be warm for later rows; repeated navigation rows intentionally revisit earlier pages.
- Counts include browser requests observed during navigation and a 1.2 second settling window, including framework assets and any Next.js RSC/prefetch requests. `_rsc` requests are reported separately and are not treated as Supabase calls.
- Supabase host/path matching reports browser-visible Supabase HTTP requests only. Server-rendered Supabase requests are not visible in this capture. HTTP request counts are not database-operation counts or database-connection counts.
- Transfer sizes are browser-reported encoded response bytes. Navigation timing is browser Navigation Timing (`loadEventEnd` / `domContentLoadedEventEnd`), not a controlled cold-start benchmark.
- Authenticated account flows and profile/address mutations were not exercised because no authorized test account was provided. Cart/wishlist add/update/remove were not performed in the baseline; guest routes were opened without mutating localStorage.

## Measured navigation scenarios

| Scenario | Browser requests | Supabase HTTP | RPC | Edge | Auth | WebSocket | RSC | Repeated identical | HTTP errors | Transfer bytes | Navigation load ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 45 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 485,926 | 1,596 |
| All Products | 54 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 144,797 | 98 |
| New Arrivals | 57 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 62,376 | 149 |
| Kurtis | 55 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 81,241 | 810 |
| Kurta Sets | 54 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 37,269 | 738 |
| Collections | 41 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 80,490 | 27 |
| Collection detail (`kurti-sets`) | 54 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 42,705 | 921 |
| Product detail (`growgym`) | 64 | 8 | 2 | 0 | 0 | 0 | 8 | 0 | 0 | 70,124 | 543 |
| Product listing after product | 64 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 24,558 | 44 |
| Same product revisit | 60 | 4 | 1 | 0 | 0 | 0 | 8 | 0 | 0 | 46,633 | 612 |
| Category A (Kurtis) | 56 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 37,563 | 724 |
| Category B (Kurta Sets) | 54 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 37,267 | 827 |
| Return to category A | 56 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 37,564 | 747 |
| Search `kurti` | 68 | 6 | 3 | 0 | 0 | 0 | 10 | 2 | 2 | 55,724 | 56 |
| Clear search | 66 | 4 | 2 | 0 | 0 | 0 | 10 | 2 | 2 | 49,513 | 25 |
| Repeat search `kurti` | 66 | 4 | 2 | 0 | 0 | 0 | 10 | 2 | 2 | 42,928 | 29 |
| Pagination URL page 2 | 64 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 47,970 | 38 |
| Pagination URL page 1 | 64 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 47,970 | 41 |
| Size Guide | 32 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 1 | 17,299 | 496 |
| CMS About | 35 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 20,193 | 278 |
| CMS Shipping | 36 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 47,344 | 463 |
| CMS Returns | 36 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 28,262 | 290 |
| CMS Garment Care | 33 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 1 | 16,209 | 482 |
| CMS Privacy | 36 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 19,939 | 258 |
| CMS Terms | 36 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 20,186 | 312 |
| My Orders (guest) | 59 | 0 | 0 | 0 | 0 | 0 | 24 | 0 | 0 | 70,158 | 55 |
| Wishlist (guest route only) | 44 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 38,394 | 22 |
| Bag (guest route only) | 44 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 38,347 | 23 |

## Baseline findings and known conditions

1. A focused trace of `/search?q=kurti` identified two browser `POST` responses with HTTP 404 to Supabase `/rest/v1/rpc/get_storefront_product_page`. No headers, tokens, request bodies or search query were logged in that trace. `getStorefrontProductPage()` has a direct published-products fallback in source. This is an existing remote RPC availability discrepancy and redundant failed request pattern; it is not fixed as part of baseline capture.
2. Product detail and repeat visits produced 8 and 4 browser-visible Supabase HTTP requests respectively, including 2 and 1 RPC calls. Other observed catalog route data appears server-rendered; browser instrumentation cannot count those server-to-Supabase calls.
3. Search scenarios each had two repeated identical browser requests and two HTTP errors. The RPC 404s above account for the two errors in the focused trace.
4. `/size-guide` and `/garment-care` each returned one HTTP error because their CMS records are not published/present in the configured project at the time of this capture. This is a pre-existing CMS condition.
5. No browser-visible Auth, Edge Function or Realtime WebSocket calls occurred in this unauthenticated route-only baseline. This does not imply those systems are unused on authenticated interactions.
6. The “pagination page 1/2” scenarios were URL navigation checks, not clicking the pagination control; they do not verify pagination interaction behavior.

### Server-rendered Supabase HTTP trace

A temporary Node `fetch` observer (stored outside the repository) recorded only request method, Supabase hostname, path, response status and duration. It did not record query strings, headers, bodies or response content. One direct server request per route produced:

| Route | Server Supabase HTTP observations |
| --- | --- |
| `/products/growgym` | `GET /rest/v1/products` x2 (same product read used by `generateMetadata` and page); `GET /rest/v1/store_settings` x1 |
| `/category/kurtis` | category x1; varieties x1; catalog RPC x1 (404); direct product fallback x1; store settings x1 |
| `/collections/kurti-sets` | collection x1; catalog RPC x1 (404); direct product fallback x1; store settings x1 |
| `/` | categories x1; varieties x1; collections x1; campaigns x1; products x1; banners x1; store settings x1 |

The product detail route confirms one repeatable server Supabase HTTP duplicate before Phase 1. Category and collection metadata/page functions are both called by source, but this trace observed one HTTP read for each metadata table; Next.js/Supabase fetch memoization may already coalesce those calls. Business settings similarly produced one HTTP request per route despite separate root metadata/layout calls. This is an HTTP trace, not a direct count of PostgreSQL statements.

## Not measured

No authorized test account was available for profile editing, addresses, order details, cart persistence, wishlist persistence, account switching, cross-tab synchronization, or authenticated Realtime. No cart/wishlist item was added or changed. A new authenticated profile must not be used unless the user authorizes a suitable test account and safe test data.

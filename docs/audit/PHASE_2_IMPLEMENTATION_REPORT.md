# Phase 2 Implementation Report

**Scope:** AuthContext initialization, redundant staff/profile/address reads, cart and wishlist auth-event cascades, context-available `auth.getUser()` calls, and coupon Realtime subscription lifecycle. Phase 3 is out of scope.

## Baseline (recorded before implementation)

Baseline comes from the checked-in source flow and deterministic request-path counting. No live customer session or production account was used.

| Scenario | Before: observable auth/API work |
| --- | --- |
| Existing session, initial startup | `auth.getSession()` plus `INITIAL_SESSION`; each branch can check `is_current_user_staff` and fetch profile and addresses. Duplicate work is possible. |
| Cart load for authenticated user | One `auth.getUser()` for metadata, plus fallback `carts`/`cart_items` reads when metadata has no items. |
| Wishlist load for authenticated user | One `auth.getUser()` for metadata, plus fallback `wishlists`/`wishlist_items` reads when metadata has no items. |
| Cart persistence (`USER_UPDATED`) | `auth.updateUser()` can trigger staff check and profile/address refresh; full user object change reruns cart and wishlist loading. |
| Wishlist persistence (`USER_UPDATED`) | Same staff/profile/address refresh and cart/wishlist load cascade. |
| Coupon Realtime | One `coupons` channel is created for each mounted CartProvider, including guest sessions with empty carts. |
| Cross-tab cache propagation | Auth metadata events could trigger reloads; user-scoped localStorage writes existed, but no direct cache storage listener was present in either provider. |

The Supabase call counts are captured as request-path counts, not network timings. The duplicate startup branches are event-order dependent, so they are reported as a possible 1–2 staff/profile checks rather than as guaranteed duplicate requests.

## Implementation

- `AuthContext` now uses `INITIAL_SESSION` from the single auth listener for startup; the parallel `getSession()` initialization was removed. Async staff/profile work is queued outside the Supabase auth callback, and a generation guard prevents a slow response for an old identity from overwriting the current user.
- Staff checks and profile/address loads run once on an identity transition. Token refreshes and cart/wishlist-only `USER_UPDATED` events no longer repeat those reads. Login and the auth event share a per-user pending check and a five-second result window to avoid a duplicate staff RPC during sign-in. The cache is keyed by user ID and cleared on logout.
- Auth user formatting no longer mutates Supabase's user object. A metadata-only cart/wishlist event does not replace the AuthContext user reference.
- Cart and wishlist providers now depend on the authenticated user ID for identity sync. Their fetch services accept the context's authenticated user and verify its ID matches the requested user before using Auth metadata; they no longer call `auth.getUser()` for this read.
- Cart and wishlist state is associated with its owning user ID. Data is hidden while the active identity changes, and only that identity's cache is applied. Storage listeners propagate user-scoped cache changes across tabs without triggering another remote fetch.
- The cart coupon Realtime channel is enabled only while the cart has items or a coupon remains applied. Existing channel cleanup handles transitions to disabled and unmount.
- Guest cart merge, authenticated cart merge, wishlist merge, metadata persistence, and user-scoped keys remain in place. No schema, migration, remote setting, payment, checkout, coupon validation, shipping, order, or Admin code changed.

## Request Comparison

Counts below are request-path counts for the stated scenario. Profile and address are separate SQL reads inside one `getUserProfile` call. Cart/wishlist fallback table reads remain conditional on empty Auth metadata and are not eliminated.

| Scenario / request | Before | After |
| --- | ---: | ---: |
| Existing session bootstrap: `auth.getSession()` | 1 | 0 |
| Existing session bootstrap: `is_current_user_staff` | Up to 2 (session check plus `INITIAL_SESSION`) | 1 |
| Existing session bootstrap: `profiles` read | Up to 2 | 1 |
| Existing session bootstrap: `user_addresses` read | Up to 2 | 1 |
| Login staff check across service + auth event | Up to 2 | 1 for same user within the sign-in check window |
| Cart metadata fetch: `auth.getUser()` | 1 | 0 |
| Wishlist metadata fetch: `auth.getUser()` | 1 | 0 |
| Cart or wishlist `USER_UPDATED`: staff/profile/address reads | 1 staff + 1 profile + 1 address per event | 0 |
| Cart or wishlist `USER_UPDATED`: cart/wishlist reloads | 1 cart fetch + 1 wishlist fetch; each could call `auth.getUser()` | 0 remote reloads; user-scoped storage event updates the other tab |
| Coupon subscription for empty guest cart | 1 channel | 0 channels |
| Coupon subscription for nonempty cart | 1 channel | 1 channel; removed when cart becomes empty (unless a coupon remains applied) |

The `Up to 2` baseline reflects the two independently implemented initialization paths. The provider harness executed the new event flow; no pre-change binary or live baseline account was available, so pre-change figures are source-path counts rather than a second live run.

## Verification

Executed in a temporary synthetic harness outside the project, with mocked Supabase and no customer credentials or production writes:

- Existing synthetic session: exactly one staff check and one profile load.
- Mocked `loginUser` plus its `SIGNED_IN` event: one shared staff check and one profile load; mocked `logoutUser` signs out and clears the short-lived staff-check cache.
- Cart/wishlist-only `USER_UPDATED`: no extra staff check or profile load.
- `TOKEN_REFRESHED`: no extra staff check.
- Switch from synthetic customer A to B: a new independent staff check and profile load.
- Parallel and immediate repeated staff checks for the same user: one RPC.
- Cart and wishlist fetch from matching Auth context: zero `auth.getUser()` calls.
- Auth metadata with a different user ID: ignored for both cart and wishlist.
- Guest cart merge combines quantities for the same item; wishlist merge deduplicates by product ID.
- Coupon Realtime lifecycle: disabled for empty cart, one channel for active cart, channel removed when disabled.

Quality gates:

- `pnpm run lint` — PASS, exit 0.
- `pnpm exec tsc --noEmit` — PASS, exit 0 (run after the production build to avoid concurrent `.next/types` generation).
- `pnpm run build` - PASS, all 105 static pages generated. One public `/products` data read timed out during prerender and recovered on retry; no database writes occurred. Windows process spawning required an approved unsandboxed build after the sandbox returned `spawn EPERM`.

### Browser Verification (completed 2026-12-02)

The prior zero-login result was a harness issue. The earlier script clicked `data-testid="login"` on the probe page, but the probe page had no such control; it also tried to select `data-testid="customer"`, which was not part of that page. That route could not submit the actual login form, so it never exercised the login service. This is now established from the script selectors and the probe DOM. The rerun used the real `/login` form (`#login-email`, `#login-password`, “Sign In to Elavin”) and observed a password-grant POST to the configured Supabase client URL with HTTP 200.

The browser run used headless Chrome, two pages in one BrowserContext, a disposable Next app copy, and an isolated localhost Supabase HTTP mock with synthetic users A and B. Browser requests to any other origin were blocked. The actual browser client URL in both tabs was `http://127.0.0.1:54321`. No remote Supabase, production customer account, or production data was used.

| Browser scenario | Result / observed evidence |
| --- | --- |
| Login in Tab A and shared session in Tab B | PASS; the actual login form received HTTP 200 from the local mock and the same synthetic user became authenticated in Tab B. |
| Cart add, quantity update, remove | PASS; item and quantity changes synchronized to Tab B, including empty-cart state after removal. |
| Wishlist update | PASS; the synthetic item synchronized to Tab B. |
| Logout and customer switch | PASS; logout hid cart, wishlist, and profile state in both tabs; customer B received no customer A state. |
| Return to customer A and page refresh | PASS; customer A’s identity returned after switching away, and the session survived a full page refresh. Customer B’s isolation was separately asserted with empty cart/wishlist state. |
| Token refresh | PASS; identity remained stable; profile/address and staff-RPC counts did not increase during the measured refresh interval after both tabs had completed initial profile loading. |
| Expired refresh token | PASS; Supabase Auth `refreshSession` returned an error for the synthetic invalid refresh token (mock response HTTP 400), and neither tab exposed an authenticated identity. The one 400 console entry is the expected rejected synthetic refresh response. |
| Coupon Realtime lifecycle | PASS; each tab had one channel and one `postgres_changes` handler while the cart was nonempty; quantity update kept exactly one channel/handler; removing the last item removed all channels in both tabs. No duplicate handler registrations were observed. |
| Browser errors / network isolation | No page errors; no external origins were requested. One expected console-level HTTP 400 occurred for the invalid synthetic refresh-token test. |

The final mocked browser request counters after the run were: `authGetUser=0`, `staffRpc=5`, `profiles=5`, `addresses=5`, `cartsRead=2`, `wishlistsRead=2`, and `refreshGrant=2` (one successful refresh and one intentionally rejected expired-token refresh). The mock counters were reset after the first login to isolate subsequent scenario activity; three actual form login submissions were observed in the browser, each returning HTTP 200. Profile/address reads include the per-tab identity transitions for the two synthetic users. They are not presented as a remote production baseline.

The browser auth observer recorded `SIGNED_IN`, `INITIAL_SESSION`, and `TOKEN_REFRESHED` in Tab A. Cross-tab session changes were verified through the rendered authenticated identity and private-state output in both tabs. Before/after request expectations remain in the Request Comparison table above; the browser counts here are the directly observed after-run mock counts.

### Final Quality Gates (2026-12-02)

- `node %TEMP%\phase2-auth.mock.test.cjs` — PASS; synthetic Node integration checks for single initial staff/profile load, no `USER_UPDATED`/token-refresh cascade, identity isolation, zero context-driven `auth.getUser()` calls, merge behavior, and coupon-channel empty/active/empty lifecycle.
- Two-tab Playwright Core / Chrome run — PASS for the scenarios above.
- `pnpm run lint` — PASS, exit 0 (full ESLint).
- `pnpm exec tsc --noEmit` — PASS, exit 0.
- `pnpm run build` — PASS, exit 0; all 105 static pages generated. The sandboxed first attempt returned Windows `spawn EPERM`; the same build then completed with local worker-process permission. No code changes were needed for that environment restriction.

No application implementation files were changed during this verification turn. The temporary browser route and instrumentation were removed from the project after testing. Actual remote Supabase authentication/Realtime integration remains NOT TESTED because no isolated remote test project or authorized synthetic account was available; the browser checks above are explicitly mocked.

## Gate and Remaining Verification

**Phase 2 verification gate: PASS (local synthetic browser/mock scope).** The prior login blocker was caused by the obsolete harness selector, not by the application: its selector did not exist in the probe DOM. The corrected harness used the actual login form and completed the two-tab scenarios. Remote Supabase integration is separately NOT TESTED and remains an external verification dependency. No Phase 3 work was started.

## Search RPC dependency

The previously documented Search RPC `PGRST202` deployment dependency is unchanged and was not modified in this phase.

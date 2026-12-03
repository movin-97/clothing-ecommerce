# Front Store Sharing, Navigation Progress, Scroll Progress, and Floating Actions

**Status:** Implemented and verified locally on 2026-12-02  
**Scope:** Customer facing storefront only. No Admin, backend, database, payment, or production configuration changes.

## Implementation

- `ProductShare` is the single share implementation used beside Wishlist on product cards and beside Wishlist/Add to Bag actions on product details. It shares the product name, a shortened existing description, and an absolute URL built from the current storefront origin and the product slug. It prefers `navigator.share`; cancellation is silent. Unsupported/failed native sharing falls back to Clipboard API and the existing toast system, including a failure toast if copying is unavailable. The share button prevents the product card's link behavior and does not toggle Wishlist.
- Product detail metadata includes a canonical product URL, Open Graph title/description/image, and a large Twitter image card. The existing product image URLs supply link previews; no image download or extra request was added for sharing.
- `GlobalProgressBar` is mounted once inside `StorefrontProviders`, which is only used by the Front Store layout. It is one 2px bar with navigation and scroll modes. Navigation progress starts from eligible same-origin anchor clicks, browser back/forward, and the existing programmatic navigation calls through `navigateWithProgress`. Path and query changes finish the animation; hash-only links, external links, downloads, new-tab links, and unchanged routes are ignored. A 15-second safety timer prevents a stuck state. Scroll mode uses passive listeners, `requestAnimationFrame`, and `ResizeObserver`; it writes width directly to the DOM and gives active navigation visual priority.
- `GlobalFloatingActions` is also mounted once in the Front Store provider. Back to Top appears after 300px and uses smooth scrolling unless reduced motion is requested. The actions sit above the bottom safe-area inset and remain within the viewport at tested sizes.
- The WhatsApp action reads the existing public `whatsappSupportNumber` setting from the business-settings context. It uses a `wa.me` URL with a friendly encoded message and secure external-link attributes when a valid number is present. If the setting is empty or invalid, it links to Contact and announces that WhatsApp is not configured; it does not invent a number.

## WhatsApp Configuration Dependency

The centralized source is the existing `general.whatsappSupportNumber` field in the `store_settings` settings row, exposed through `PublicBusinessSettings`. The existing Admin General Settings form already edits that value. The local browser run received no valid configured number, so the verified WhatsApp chat link could not be exercised; the Contact fallback rendered correctly. Set this field to the verified official number with country code before expecting direct WhatsApp chat. No setting was changed as part of this task.

## Files Changed

- Added `src/features/products/components/ProductShare.tsx`.
- Added `src/components/storefront/layout/GlobalProgressBar.tsx`.
- Added `src/components/storefront/layout/GlobalFloatingActions.tsx`.
- Added `src/lib/navigation-progress.ts`.
- Updated `src/components/storefront/layout/StorefrontProviders.tsx` to mount the global components only in the storefront.
- Updated `src/components/storefront/product/ProductCard.tsx` and `src/features/products/components/ProductPurchaseForm.tsx` with the reusable share action.
- Updated `src/app/(store)/products/[slug]/page.tsx` with product social metadata.
- Instrumented existing customer side programmatic navigation in `src/components/storefront/layout/Header.tsx`, `src/components/storefront/layout/MobileNavigation.tsx`, `src/components/storefront/layout/ProfileDropdown.tsx`, `src/app/(store)/verify-email/page.tsx`, `src/app/(store)/checkout/CheckoutClientView.tsx`, `src/app/(store)/account/addresses/[addressId]/page.tsx`, `src/app/(store)/account/addresses/page.tsx`, `src/app/(store)/account/addresses/new/page.tsx`, `src/app/(store)/account/profile/edit/page.tsx`, `src/app/(store)/login/page.tsx`, `src/app/(store)/order-confirmation/[orderId]/OrderConfirmationClientView.tsx`, `src/app/(store)/search/page.tsx`, `src/app/(store)/register/page.tsx`, and `src/app/(store)/reset-password/ResetPasswordClient.tsx`. Ordinary links across header, footer, products, categories, collections, and account are covered by the shared document-level listener.

No Admin source, migration, Supabase function, payment service, database data, or package dependency was changed.

## Verification

- Focused browser checks used a disposable headless Chrome profile against the local production build, with mocked Web Share and Clipboard APIs. Native share payload used the correct product URL; cancellation did not copy; unsupported sharing copied the URL; clipboard failure displayed an error toast. Product detail share used the same product URL and Open Graph/Twitter image metadata was present.
- Navigation browser checks passed for a product card Link, footer Contact link, category route (`/category/kurtis`), collection route (`/collections/kurti-sets`), progress start/completion, and browser history. The progress bar returned to scroll mode after navigation.
- Scroll checks passed: top 0%, mid-page approximately 50%, and bottom 100% of the bar track. The Back to Top control appeared/hidden at the expected threshold and passed both smooth-scroll and reduced-motion checks.
- Responsive browser checks passed at 320, 375, 390, 430, 768, 1024, 1280, 1440, and 1920 CSS pixels. The share action, progress bar, and floating controls remained visible/in bounds; document width did not exceed the viewport. Screenshots were saved outside the project under the system temporary directory: `elavin-mobile-sharing-progress.png` and `elavin-desktop-sharing-progress.png`.
- Browser sharing was mocked; no actual OS share sheet or external WhatsApp conversation was launched. No authenticated customer, payment, or production write was used.
- API impact: the new client components introduce no Supabase reads, mutations, or HTTP requests. Product sharing reuses product props; WhatsApp reuses the existing business-settings context; the metadata uses the existing product render data path.
- `pnpm exec tsc --noEmit`: **PASS**.
- `pnpm run lint`: **PASS**.
- `pnpm run build`: **PASS** (all routes compiled).

## Remaining Dependency

The direct chat URL uses the Contact page's published `supportPhone`, as requested. The separate `general.whatsappSupportNumber` value was invalid or did not match in the tested public settings. The Contact page labels its published number for WhatsApp, and the URL matched the Contact telephone link, but the external WhatsApp account was not opened; its live registration is not independently verified.

## Responsive UI and WhatsApp Follow-up — 2026-12-03

This section supersedes the earlier WhatsApp fallback behavior above. The follow-up task required the published Contact number to be the destination. The Contact page reads `supportPhone` and labels it “Telephone & WhatsApp Concierge”; the local public settings showed that the separate `whatsappSupportNumber` value was invalid or did not match. The floating action now uses the centralized Contact `supportPhone` as the source of truth, normalizes it to digits for `wa.me`, and does not route to Contact. The number is masked here as `+91 22 **** 4800`. The locally verified `wa.me` number matched the Contact page `tel:` link. The external WhatsApp account was not opened, so its live registration remains unverified.

### Root causes

- Product card controls used two visible 40px circles positioned independently from the top-left badges, so the circles could encroach on promotional labels and covered more of the garment image than needed.
- Product detail actions shared one mobile flex row with a fixed-width quantity selector plus two padded, labeled `flex-1` buttons. Their combined minimum width exceeded the content area on narrow screens.
- The old WhatsApp action relied only on `general.whatsappSupportNumber`; that setting was blank, so the component rendered a Contact link despite the Contact page publishing `supportPhone` as its Telephone & WhatsApp Concierge channel.

### Responsive fixes

- Product cards reserve separate horizontal space for promotional labels and the two action targets. On mobile each action keeps a 44×44px touch target while its visible circle and icon are smaller; desktop keeps the existing 40×40px controls.
- The product detail mobile action row uses a constrained grid: 112px for quantity controls and two flexible action columns. Quantity increment/decrement retain 44px touch targets. Desktop layout is unchanged.
- The WhatsApp control uses the recognizable green mark globally. Product pages receive a contextual prefilled message with product name and canonical URL; other pages use the general greeting. The link opens in a new tab with `noopener noreferrer`. Invalid contact numbers produce a clear unavailable toast instead of redirecting elsewhere.

### Follow-up verification

- Product listing and detail layouts passed at 320, 375, 390, 430, 768, 1024, 1280, 1440, and 1920 CSS pixels. Share and Wishlist touch targets were 44×44px on mobile; promotional-label and action regions did not overlap; quantity, Wishlist, and Share remained in viewport; document width did not exceed viewport width.
- WhatsApp URL digits matched the Contact page telephone destination. The general prefilled message matched the requested greeting. The product message included the rendered product name and canonical product URL. Green icon, `_blank`, and `noopener noreferrer` were verified. No external WhatsApp page was launched.
- Floating WhatsApp and Back-to-Top controls both remained visible, in bounds, and separated by the intended gap while scrolled.
- Updated screenshots are outside the project under the system temporary directory: `elavin-mobile-card-responsive.png`, `elavin-desktop-card-responsive.png`, `elavin-mobile-pdp-responsive.png`, and `elavin-desktop-pdp-responsive.png`.
- Follow-up `pnpm exec tsc --noEmit`, `pnpm run lint`, and `pnpm run build`: **PASS**.

### Follow-up files changed

- `src/components/storefront/product/ProductCard.tsx`
- `src/features/products/components/ProductPurchaseForm.tsx`
- `src/features/products/components/ProductShare.tsx`
- `src/components/storefront/layout/GlobalFloatingActions.tsx`
- `docs/audit/FRONT_STORE_SHARING_NAV_PROGRESS_REPORT.md`

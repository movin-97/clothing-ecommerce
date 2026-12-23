# Product Image Display & Hover-Only Zoom Fix Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## Root Cause
Product photography across cards, PDP gallery, thumbnails, cart, wishlist, and order summaries used `object-cover` (often combined with `scale-[1.03]` / `scale-105` / `scale-150`), cropping garments and zooming by default.

## Changes Applied
| Component | Update |
| :--- | :--- |
| [ProductCard.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/storefront/product/ProductCard.tsx) | Switched primary & hover images to `object-contain object-center p-1.5`; removed `group-hover:scale-[1.03]` (cross-fade hover only, no zoom/crop). Covers Homepage, Featured, New Arrivals, Listings, Category, Collection, Search, Related. |
| [ProductGallery.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/components/ProductGallery.tsx) | Thumbnails & main hero image switched to `object-contain object-center`. Reduced hover zoom from `scale-150` to subtle desktop-only `motion-safe:lg:scale-[1.08]` on pointer enter (`scale-100` by default & on touch devices; respects `prefers-reduced-motion`). |
| [CartItemRow.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/cart/components/CartItemRow.tsx) | Switched to `object-contain object-center p-0.5`; removed hover scale. |
| [WishlistCard.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/wishlist/components/WishlistCard.tsx) | Switched to `object-contain object-center p-1.5`; removed hover scale. |
| [OrderCard.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/orders/components/OrderCard.tsx), [ExchangeModal.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/orders/components/ExchangeModal.tsx), [CheckoutClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/(store)/checkout/CheckoutClientView.tsx), [OrderConfirmationClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/(store)/order-confirmation/[orderId]/OrderConfirmationClientView.tsx), [orders/[orderId]/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/(store)/account/orders/[orderId]/page.tsx) | Switched product thumbnails to `object-contain object-center p-0.5`. |

**Editorial Banners Preserved:** Hero, Campaign, Category, and Collection cover banners intentionally keep `object-cover`.

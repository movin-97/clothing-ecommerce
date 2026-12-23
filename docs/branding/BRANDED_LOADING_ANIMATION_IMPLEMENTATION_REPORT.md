# Brand-Based Global Loading Animation Report — Elavin Fashion Hub

**Date:** 2026-12-23

## 1. Design Rationale
Inspired by the official Brand Kit's restrained luxury aesthetic (Deep Burgundy `#5B0B2D` + Champagne Gold `#D8B46F` on Warm Ivory `#FBFBF9`):
- **Dynamic logo present:** Subtle opacity/scale breathing animation (`efh-logo-breathe`, 2.2s ease-in-out) with a delicate Burgundy→Champagne Gold sliding hairline progress bar (`efh-hairline-sweep`, 1.5s) underneath. Zero distortion, bouncing, or spinning of the artwork.
- **Logo empty or failed:** Displays **only** the minimal Burgundy→Champagne Gold hairline progress sweep — zero fake logo, zero monogram, zero broken image.

## 2. Integration Points
- [src/components/shared/feedback/BrandedLoader.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/shared/feedback/BrandedLoader.tsx) — Reusable dynamic loader reading live `logoUrl` / `storeName` from `useBusinessSettings()`, with `delayMs` flash-prevention guard, `onError` logo fallback, `role="status"`, `aria-live="polite"`, and `sr-only` label.
- [src/app/loading.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/loading.tsx) — Next.js App Router root loading segment (`delayMs={150}`).
- [src/app/admin/layout.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/layout.tsx) — Replaces the old generic `E` monogram spinner during staff auth verification (`delayMs={150}`).
- [src/app/globals.css](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/globals.css) — Defines `@keyframes efh-logo-breathe` and `@keyframes efh-hairline-sweep`, automatically disabled under `@media (prefers-reduced-motion: reduce)`.

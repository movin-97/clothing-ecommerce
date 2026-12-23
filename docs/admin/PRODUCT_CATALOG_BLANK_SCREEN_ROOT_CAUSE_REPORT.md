# Product Catalog Blank Screen Root Cause Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Routes:** `/admin/products/new` & `/admin/products/[productId]/edit`  
**Date:** 2026-12-23

---

## Root Causes Identified & Fixed

1. **`sr-only` file-input focus scroll jump inside `overflow-hidden` `AdminShell`:**
   - Both `Upload Primary` and `Add Images` `<label>` controls in [ColorWiseGalleryEditor.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/components/ColorWiseGalleryEditor.tsx) contained `<input type="file" className="sr-only" />` with no `relative` positioning on the label.
   - Inside `AdminShell`'s `fixed inset-0 overflow-hidden` / `<main className="overflow-y-auto">` scroll region, focusing the `position: absolute` `sr-only` input jumped `<main>` scroll unexpectedly — leaving a blank white area visible below the top bar while the fixed `Primary Image Uploaded` toast stayed visible!
   - **Fix:** Switched file inputs to `className="hidden"` and added `relative overflow-hidden` on both `<label>` triggers.
2. **Explicit thumbnail dimensions:** Replaced `h-24 w-18` with explicit `h-24 w-[72px]` so primary image preview dimensions never collapse.
3. **Section-level Error Boundary containment:** Added [SectionErrorBoundary.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/admin/SectionErrorBoundary.tsx) around `<ColorWiseGalleryEditor />` in both Product Create and Edit pages so any unexpected render error inside the gallery shows a scoped retry banner instead of blanking out the entire Product Catalog form.
4. **URL & broken-image guards:** Maintained `isSafeImageSrc()` and per-URL `onError` fallback handling.

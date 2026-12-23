# Color-Wise Gallery Accordion UI Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Component:** [ColorWiseGalleryEditor.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/components/ColorWiseGalleryEditor.tsx)  
**Date:** 2026-12-23

---

## Implemented Accordion Behavior

- **Section title:** `Product Photography – Color Galleries`
- **Single-open compact expansion:** One color gallery expands at a time; first color expands on initial load; newly added color auto-expands immediately.
- **Lifted persistent state:** Gallery data lives in parent `colors[]` state keyed by stable `color.id`; collapsing never unmounts persistent state or cancels in-flight uploads.
- **Collapsed header summary:** Color swatch, primary image thumbnail (when set), color name + `(Default)` label, `X / 6 images` counter, status pill (`No images`, `Primary Set`, `6 / 6 images`, `Uploading`, `Upload failed`), and expand/collapse chevron.
- **Capacity constants:** `MAX_ADDITIONAL_IMAGES_PER_COLOR = 5`, `MAX_TOTAL_IMAGES_PER_COLOR = 6` (`1 Primary + up to 5 Additional`).
- **Accessibility:** Native `<button>` triggers with `aria-expanded`, `aria-controls`, visible `focus-visible` ring, keyboard Enter/Space support, and `role="alert"` error banners.

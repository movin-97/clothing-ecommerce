---
name: accessibility-and-inclusive-design
description: >-
  Enforces WCAG 2.2 Level AA accessibility standards, keyboard navigation, focus management,
  ARIA semantics, and screen reader compatibility across ATELIER Women. Use when building or
  auditing interactive components, modals, mobile drawers, form inputs, or product galleries.
---

# Accessibility & Inclusive Design (WCAG 2.2 AA) — ATELIER Women

This skill enforces digital accessibility compliance across every customer and administrative interface. Luxury e-commerce must be welcoming, intuitive, and fully operable by every individual, including users relying on screen readers, keyboard-only navigation, screen magnifiers, or reduced-motion settings.

---

## 1. Non-Negotiable Accessibility Anchors

1. **Semantic HTML First**: Use native `<button>`, `<a>`, `<nav>`, `<header>`, `<main>`, `<section>`, and `<aside>` before reaching for ARIA workarounds.
2. **Keyboard Operability**: Every action achievable with a mouse or touch must be 100% operable via keyboard:
   - `Tab` / `Shift+Tab`: Navigate through interactive focusables in natural reading order.
   - `Enter` / `Space`: Activate buttons, toggles, and select options.
   - `Escape`: Instantly dismiss open dialogs, filter drawers, search dropdowns, and mobile menus.
   - Arrow keys: Navigate within radio groups (size selectors) and image thumbnail strips.
3. **Visible Focus Indicators**: Never set `outline: none` without providing a distinct `focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2`.
4. **Color Contrast Ratios**:
   - Standard body text: Minimum **4.5:1** contrast ratio against its background.
   - Large text (≥ 18pt or bold 14pt): Minimum **3:1** contrast ratio.
   - UI component boundaries & icons: Minimum **3:1** contrast ratio against adjacent canvas.

---

## 2. Component-Specific Accessibility Patterns

### 2.1 Dialogs & Slide-Over Drawers (Modal, CartDrawer, FilterDrawer)
- Root element must carry `role="dialog"` (or `role="alertdialog"` for destructive actions) and `aria-modal="true"`.
- Must link to its title via `aria-labelledby="dialog-title"`.
- **Focus Trap**: When the modal opens, trap keyboard focus within the dialog; pressing `Tab` on the last element wraps to the first.
- **Background Scroll Lock**: Add `overflow: hidden` to `document.body` while open.
- **Focus Restoration**: When closed, return keyboard focus to the triggering element.

### 2.2 Size Selector (PDP)
- Use standard radio group semantics:
  - Container: `role="radiogroup"` with `aria-label="Select garment size"`.
  - Size pills: `role="radio"` with `aria-checked={selectedSize === size}`.
  - Disabled pills (out of stock): `aria-disabled="true"` with explanatory text ("Size XS - Sold Out").

### 2.3 Image Thumbnails & Galleries
- Main image: `alt={product.name}`.
- Thumbnail buttons: `aria-label={`View photo ${index + 1} of ${totalImages}`}`.
- Secondary/hover images inside links must be marked `aria-hidden="true"` to prevent redundant screen reader announcements.

---

## 3. Accessibility Audit Checklist

- [ ] Interactive elements have minimum touch targets of `44x44px` (or `p-2` on compact icons).
- [ ] No information is communicated by color alone (e.g., error fields include an icon or text message, not just red border).
- [ ] Motion animations wrapped in `@media (prefers-reduced-motion: reduce)` or Framer Motion reduced-motion hooks.
- [ ] Screen reader announcements configured for dynamic updates (`role="status"` for toasts, `role="alert"` for form errors).
- [ ] Form input labels clearly visible; placeholder text is not used as a replacement for labels.

---

## 4. Prohibited Practices

- ❌ **NO clickable `<div>` elements**: Never attach `onClick` to a `<div>` or `<span>` without `role="button"`, `tabIndex={0}`, and `onKeyDown` handlers. Prefer native `<button>`.
- ❌ **NO outline suppression**: Never write `outline-none` without immediately providing `focus-visible:ring-...`.
- ❌ **NO missing alt attributes**: Every image must have an `alt` attribute (descriptive for content, `alt=""` or `aria-hidden="true"` for purely decorative icons).
- ❌ **NO keyboard traps that cannot be escaped**: Users must always be able to exit a modal via the `Escape` key.

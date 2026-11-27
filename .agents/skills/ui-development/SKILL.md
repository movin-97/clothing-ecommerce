---
name: ui-development
description: >-
  Establishes premium women's fashion UI implementation standards for ATELIER Women.
  Use when designing, implementing, styling, or refining storefront pages, admin views,
  and layout components to ensure visual consistency, editorial elegance, real interactions,
  and strict alignment with the approved design system.
---

# UI Development Standards — ATELIER Women

This skill governs the visual design, component styling, layout construction, and interactive behavior across all storefront and admin pages. Every interface must embody the approved **ATELIER Women** luxury aesthetic: minimalism, sophisticated typography, restrained neutral palettes, tactile editorial imagery, and purposeful micro-interactions.

---

## 1. Approved Brand & Design Direction

- **Brand Scope**: Exclusively women's luxury fashion. No menswear, unisex placeholders, or fast-fashion clutter.
- **Aesthetic Tone**: Architectural minimalism, generous whitespace, understated luxury (inspired by COS, Massimo Dutti, ZARA Origins, The Row).
- **Core Visual Pillars**:
  1. *Typography*: Editorial serif headings (`font-serif`, Cormorant Garamond) paired with crisp, clean geometric sans-serif body and labels (`font-sans`, Plus Jakarta Sans).
  2. *Color Harmony*: Warm Ivory (`#FBFBF9`), Soft Sand (`#F4F1EA`), Deep Charcoal (`#141413`), Warm Taupe (`#9E8975`), and delicate warm borders (`#E8E5DF`).
  3. *Aspect Ratios*: Editorial portrait ratios (`3:4` or `4:5` for garment visuals, `21:9` for campaign hero banners).
  4. *Tactile Restraint*: Thin 1px borders, subtle 2xs shadows, zero garish gradients or saturated accent colors.

---

## 2. Execution Workflow

When building or updating any UI page or component:

```mermaid
flowchart TD
    A["1. Inspect Existing Implementations"] --> B["2. Check Design Tokens & Shared Primitives"]
    B --> C["3. Compose Semantic Layout (RSC + Client Slices)"]
    C --> D["4. Wire Real Interactive States"]
    D --> E["5. Verify Responsive Viewports (320px to 1920px)"]
    E --> F["6. Validate Accessibility & Focus Rings"]
```

1. **Inspect First**: Examine colocated components in `src/components/shared/` and `src/components/storefront/`. Never build a custom input, button, or modal when an approved primitive exists.
2. **Reuse Tokens**: Use Tailwind CSS v4 design tokens and CSS variables defined in [src/app/globals.css](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/globals.css). Never use arbitrary hardcoded hex codes (`bg-[#234234]`) when a token exists.
3. **Preserve Navigation**: The primary navigation in [src/config/navigation.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/config/navigation.ts) (New Arrivals, Dresses, Kurtas & Sets, Collections) is the single source of truth. Never modify header navigation without explicit user instruction.
4. **Wire Real Interactions**: Buttons, selectors, and tabs must trigger real logic or explicit callbacks with visual feedback. No dead or decorative-only controls.
5. **Handle Full State Spectrum**: Every view must gracefully handle Loading, Empty, Error, Active, Disabled, and Success states.

---

## 3. UI Implementation Checklist

- [ ] Page-specific layout tailored to user intent (editorial gallery, structured form, or operational dashboard).
- [ ] Heading hierarchy: Exactly one `<h1>` per page using `font-serif tracking-tight text-[#141413]`.
- [ ] Category kickers / subtitles: Uppercase tracked micro-labels (`text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]`).
- [ ] Interactive controls support `:hover`, `:active`, `:focus-visible`, and `disabled` states.
- [ ] Responsive padding: Mobile container `px-4 sm:px-6 lg:px-8` with max width `max-w-7xl mx-auto`.
- [ ] Shared form elements imported from `@/components/shared/forms`.
- [ ] Shared feedback elements (Toast, Modal, Skeletons) imported from `@/components/shared/feedback`.
- [ ] Breadcrumbs included on all discovery and account sub-pages.
- [ ] Transitions and animations are restrained (`duration-300` or `duration-500` ease-out), respecting `prefers-reduced-motion`.

---

## 4. Prohibited Practices

- ❌ **NO generic or template layouts**: Do not paste generic SaaS or ecommerce card layouts with rounded badges, colorful gradients, or heavy drop-shadows.
- ❌ **NO arbitrary design language**: Do not introduce dark mode toggles, neon badges, or bright blue primary buttons.
- ❌ **NO decorative dead buttons**: Never render a `<button>` that has no `onClick`, form action, or disabled attribute.
- ❌ **NO destructive layout overrides**: Never modify `(store)/layout.tsx`, `Header.tsx`, or `AnnouncementBar.tsx` while working on an individual page.
- ❌ **NO unstyled native alerts**: Never use `window.alert()` or `window.confirm()`. Always use custom accessible modals and toasts from `@/components/shared`.

---

## 5. Verification & Validation

1. **Visual Consistency Check**: Confirm colors match Ivory (`#FBFBF9`), Charcoal (`#141413`), Sand (`#F4F1EA`), and Taupe (`#9E8975`).
2. **Lint & Type Validation**: Run `pnpm run lint` and `pnpm run typecheck` to verify zero styling or markup errors.
3. **Interactive Verification**: Validate that all buttons, accordions, tabs, and form inputs respond with immediate visual feedback.

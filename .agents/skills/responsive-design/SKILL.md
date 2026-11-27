---
name: responsive-design
description: >-
  Enforces multi-device responsive design standards and strict 9-viewport testing
  for ATELIER Women. Use when building or reviewing layouts, navigation drawers,
  data grids, dialogs, forms, or editorial galleries to eliminate horizontal scroll,
  clipping, touch target issues, or visual overlap across mobile, tablet, and desktop screens.
---

# Responsive Design Standards & 9-Viewport Protocol — ATELIER Women

This skill governs multi-device layout architecture, fluid typography, touch optimization, and rigorous automated viewport validation. The ATELIER Women storefront and admin console must render flawlessly across every standard screen size from compact mobile handsets to ultrawide desktop monitors.

---

## 1. Mandatory 9 Target Viewports

Every page and major layout component must be verified across the following 9 canonical viewports:

| # | Viewport | Target Device Profile | Device Type | Minimum Height | Mobile Flag |
| :- | :--- | :--- | :--- | :--- | :--- |
| **1** | **320px** | iPhone SE (Compact Handset) | Mobile | 568px | `true` |
| **2** | **375px** | iPhone Mini / Standard Android | Mobile | 667px | `true` |
| **3** | **390px** | iPhone 12 / 13 / 14 / 15 Standard | Mobile | 844px | `true` |
| **4** | **430px** | iPhone Pro Max / Plus Devices | Mobile | 932px | `true` |
| **5** | **768px** | iPad Mini / Portrait Tablet | Tablet | 1024px | `false` |
| **6** | **1024px** | iPad Pro / Small Laptop Screen | Laptop / Tablet | 768px | `false` |
| **7** | **1280px** | Standard Desktop / MacBook Air | Desktop | 800px | `false` |
| **8** | **1440px** | Large Desktop / MacBook Pro 16" | Desktop | 900px | `false` |
| **9** | **1920px** | Full HD Desktop / External Monitor | Ultrawide | 1080px | `false` |

---

## 2. Responsive Layout Principles

### 2.1 Mobile-First Authoring
- Author CSS rules mobile-first (default styles apply to 320px–767px).
- Enhance progressively using Tailwind responsive breakpoints:
  - `sm:` (640px) — Larger mobile landscape / small tablet.
  - `md:` (768px) — Portrait tablet.
  - `lg:` (1024px) — Landscape tablet / small laptop (desktop sidebar collapse threshold).
  - `xl:` (1280px) — Standard desktop container.
  - `2xl:` (1536px) — Large desktop container.

### 2.2 Breakpoint Adaptation Table

| Component | Mobile (320px–767px) | Tablet (768px–1023px) | Desktop (1024px–1920px) |
| :--- | :--- | :--- | :--- |
| **Navigation** | Slide-over drawer with backdrop | Slide-over drawer or compact nav | Full horizontal navbar with dropdowns |
| **Product Grid** | 2 columns (`grid-cols-2 gap-3 sm:gap-4`) | 3 columns (`md:grid-cols-3 gap-6`) | 4 columns (`lg:grid-cols-4 gap-8`) |
| **Product Filters** | Bottom/side slide-over drawer | Slide-over drawer | Sticky left sidebar (`lg:col-span-1`) |
| **PDP Layout** | Single column; swipeable carousel | Stacked or compact 2-column | Split 2-column: sticky buy-box right, zoom gallery left |
| **Cart / Checkout** | Full-width single column | Single column with sticky summary | 2 columns: form 7 cols, order summary 5 cols |
| **Admin Tables** | Card-based stacked list or horizontal scroll container | Responsive scrollable table | Full data grid with sticky header |

---

## 3. Responsive Verification Checklist

- [ ] **Zero Horizontal Overflow**: `document.documentElement.scrollWidth <= window.innerWidth` across all 9 viewports.
- [ ] **No Content Overlap**: Text blocks, floating badges, and headers never overlap images or adjacent controls.
- [ ] **No Text Truncation / Ellipsis Clamping Failure**: Prices, titles, and buttons wrap naturally without clipping.
- [ ] **Touch Targets**: All interactive elements (buttons, links, pills, checkboxes) meet minimum touch target size (44x44px or padded touch boundary).
- [ ] **Modal & Drawer Scroll Lock**: When mobile navigation or filter drawers open, `overflow: hidden` is applied to `<body>` to prevent background scroll-bleed.
- [ ] **Fluid Typography**: Headings scale gracefully (e.g., `text-2xl sm:text-3xl lg:text-4xl`).
- [ ] **Form Inputs on iOS**: Form input font-size must be at least `16px` (`text-base` or `text-sm sm:text-xs`) to prevent Safari mobile auto-zoom.

---

## 4. Prohibited Practices

- ❌ **NO arbitrary negative margins causing scroll**: Never use `-mx-4` without parent container `overflow-hidden` or compensating padding.
- ❌ **NO fixed desktop widths**: Never use fixed pixel widths (e.g., `w-[1200px]`); always use max-widths (`max-w-7xl w-full`).
- ❌ **NO un-tested viewport claims**: Never claim a page is responsive without actual automated or visual verification.
- ❌ **NO hidden desktop content on mobile without dedicated mobile representation**: Do not hide crucial pricing or actions on mobile.

---

## 5. Automated Verification via Chrome DevTools Protocol (CDP)

When testing responsiveness, run an automated script (e.g., using Node.js and Chrome `--remote-debugging-port`) setting `Emulation.setDeviceMetricsOverride` for all 9 viewports, verifying:
1. `document.title` and main heading exist.
2. `document.documentElement.scrollWidth <= window.innerWidth`.
3. Capture high-resolution screenshots at `1440px` (desktop) and `375px` (mobile) to verify visual alignment.

---
name: performance-optimization
description: >-
  Governs Core Web Vitals (LCP, INP, CLS), React Server Component (RSC) efficiency,
  image optimization, bundle size minimization, and font loading for ATELIER Women.
  Use when analyzing page speed, optimizing Next.js rendering, or fixing performance regressions.
---

# Performance Optimization & Core Web Vitals — ATELIER Women

This skill enforces strict performance discipline, zero layout shifts, optimized asset delivery, and efficient server-client component boundaries. In luxury e-commerce, speed directly correlates with brand perception, customer trust, and conversion rates.

---

## 1. Core Web Vitals & Target Thresholds

| Metric | Full Name | Luxury Target | Maximum Acceptable | Optimization Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **LCP** | Largest Contentful Paint | **< 1.8s** | 2.5s | Server Component SSR + `priority` on hero/primary image |
| **INP** | Interaction to Next Paint | **< 100ms** | 200ms | Lightweight event handlers, `useTransition`, debounced search |
| **CLS** | Cumulative Layout Shift | **< 0.02** | 0.05 | Explicit `aspect-[3/4]` containers, font-display swap, zero ad shifts |
| **FCP** | First Contentful Paint | **< 1.0s** | 1.8s | Static prerendering (`generateStaticParams`, ISR) |

---

## 2. Server vs. Client Component Separation

```text
┌────────────────────────────────────────────────────────┐
│             SERVER COMPONENT (Default - RSC)           │
│  page.tsx                                              │
│  • Direct Supabase / PostgreSQL queries                   │
│  • Zero client JavaScript bundle cost                  │
│  • Generates initial HTML with all products / data     │
│  • Instant LCP; fully crawlable for search engines     │
└───────────────────────────┬────────────────────────────┘
                            │ Passes data as props
┌───────────────────────────┴────────────────────────────┐
│            CLIENT COMPONENT ('use client')             │
│  ClientView.tsx                                        │
│  • Leaves heavy HTML rendering to the server           │
│  • Handles ONLY user interaction (filters, sort, modal)│
│  • Uses initial data immediately (Zero skeleton flash) │
└────────────────────────────────────────────────────────┘
```

- **Rule**: Default every file to a Server Component. Add `'use client'` only to leaf nodes requiring `useState`, `useEffect`, browser event listeners, or custom hooks.

---

## 3. Next.js Image Optimization Protocol

1. **Always Use `next/image`**: Never use unoptimized raw `<img>` tags.
2. **Explicit Aspect Ratios**: Always wrap images in a container with a fixed aspect ratio (`aspect-[3/4]`, `aspect-[21/9]`) to eliminate Cumulative Layout Shift (CLS).
3. **Responsive Sizes Attribute Mandatory**:
   ```tsx
   <Image
     src={primaryImage}
     alt={product.name}
     fill
     sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
     priority={isHero}
     className="object-cover object-center"
   />
   ```
4. **Reserve `priority` for Viewport Entry Assets**: Apply `priority` exclusively to the first visible hero image or the primary PDP garment photo. Never add `priority` to below-the-fold grid items.

---

## 4. Font & Asset Optimization

- Google Fonts (`Cormorant Garamond` and `Plus Jakarta Sans`) are loaded via `next/font/google` in `src/app/layout.tsx`.
- Configured with `subsets: ['latin']`, `display: 'swap'`, and exported as CSS variables `--font-serif` and `--font-sans`.
- Zero render-blocking external `@import url('https://fonts.googleapis.com...')` statements in CSS.

---

## 5. Prohibited Practices

- ❌ **NO massive third-party script bundles**: Do not inject marketing trackers or heavy analytics without defer/lazyOnload.
- ❌ **NO un-memoized expensive filtering**: For in-memory filtering of 100+ items, use `useMemo` or push filtering down to PostgreSQL.
- ❌ **NO layout-shifting banners**: Never dynamically insert announcement banners after initial paint without reserving space.
- ❌ **NO oversized raw images**: Never serve uncompressed 10MB camera originals; let `next/image` resize and transcode to WebP/AVIF automatically.

# Dependency Matrix & Technology Specifications

> **Modernization Baseline**: Active Stable Releases as of November 16, 2026  
> **Key Frameworks**: Next.js `16.4.5`, React `19.3.1`, Tailwind CSS `4.3.3`, Node.js `22.x/24.x`  
> **Package Manager**: pnpm `v11.21.0` with Turborepo `v2.4.4`  

---

## 1. Monorepo Build Tooling & Base Packages

| Package Name | Target Version | Scope | Official Source / Ecosystem Docs | Purpose & Justification |
| :--- | :--- | :--- | :--- | :--- |
| `turbo` | `^2.4.4` | Root Dev | [turbo.build](https://turbo.build) | Turborepo task pipeline orchestrator with remote caching and terminal UI. |
| `typescript` | `^5.7.3` | Root Dev / Base | [typescriptlang.org](https://www.typescriptlang.org) | Strict typechecking, isolated declarations, and exact optional property checks. |
| `prettier` | `^3.5.1` | Root Dev | [prettier.io](https://prettier.io) | Consistent code formatting with Tailwind CSS v4 class sorting. |
| `eslint` | `^9.20.1` | Root Dev | [eslint.org](https://eslint.org) | ESLint 9 Flat Config standard, maintaining compatibility with `@next/eslint-plugin-next`. |
| `firebase-tools` | `^13.31.0` | Root Dev | [firebase.google.com/docs/cli](https://firebase.google.com/docs/cli) | Official Firebase CLI for local emulators and Cloud Functions deployment. |

---

## 2. Frontend Applications (`apps/storefront`, `apps/admin`)

| Package Name | Target Version | Scope | Official Docs | Compatibility & Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `next` | `^16.4.5` | Storefront & Admin | [nextjs.org/docs](https://nextjs.org/docs) | Next.js 16 App Router with async request APIs (`await params`), Turbopack default bundler, and React 19.3 Actions. |
| `react` | `^19.3.1` | Storefront & Admin | [react.dev](https://react.dev) | React 19.3 provides stable React Server Components, `useActionState`, `useOptimistic`, and direct document metadata. |
| `react-dom` | `^19.3.1` | Storefront & Admin | [react.dev](https://react.dev) | Paired React DOM release. Compatible with modern streaming server rendering. |
| `tailwindcss` | `^4.3.3` | UI Packages & Apps | [tailwindcss.com](https://tailwindcss.com) | Tailwind CSS v4 CSS-first architecture. Uses Lightning CSS Rust engine (`@tailwindcss/oxide`) via `@theme` directives. |
| `@tailwindcss/postcss`| `^4.3.3` | UI Packages & Apps | [tailwindcss.com](https://tailwindcss.com) | Official PostCSS plugin for Tailwind CSS v4 compilation. |
| `framer-motion` | `^12.4.7` | UI & Storefront | [motion.dev](https://motion.dev) | Motion 12 hardware-accelerated animations with strict `prefers-reduced-motion` compliance. |
| `lucide-react` | `^0.475.0` | Storefront & Admin | [lucide.dev](https://lucide.dev) | Tree-shakeable SVG icon primitives. |
| `react-hook-form` | `^7.54.2` | Storefront & Admin | [react-hook-form.com](https://react-hook-form.com) | High-performance uncontrolled form state management. |
| `@hookform/resolvers`| `^3.10.0` | Storefront & Admin | [react-hook-form.com](https://react-hook-form.com) | Standard bridge between React Hook Form and Zod schemas. |
| `zod` | `^3.24.2` | Shared / Apps | [zod.dev](https://zod.dev) | Isomorphic schema declaration and validation library. Used for request boundaries and environment validation. |
| `@tanstack/react-query`| `^5.66.1` | Storefront & Admin | [tanstack.com/query](https://tanstack.com/query) | Client-side server-state caching, background revalidation, and optimistic mutations. |
| `zustand` | `^5.0.3` | Storefront & Admin | [zustand.docs.pmnd.rs](https://zustand.docs.pmnd.rs) | Minimal client-only UI state store using React 19 `useSyncExternalStore`. |
| `embla-carousel-react` | `^8.5.2` | Storefront | [embla-carousel.com](https://www.embla-carousel.com) | Mobile touch-optimized carousel for product banners and PDP galleries. |
| `firebase` | `^11.4.0` | Client App / Web | [firebase.google.com/docs/web](https://firebase.google.com/docs/web) | Web Client SDK for Phone Auth, App Check, and real-time listeners. Zero Node.js modules. |

---

## 3. Backend Cloud Functions (`functions`) & Server Packages

| Package Name | Target Version | Scope | Official Docs | Compatibility & Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `firebase-functions` | `^6.3.2` | Functions | [firebase.google.com/docs/functions](https://firebase.google.com/docs/functions) | Cloud Functions v2 on Cloud Run in `asia-south1` with `concurrency: 80`. |
| `firebase-admin` | `^13.2.0` | Server-Only Package | [firebase.google.com/docs/admin](https://firebase.google.com/docs/admin) | Server-only Node.js SDK isolated in `@fashion-platform/firebase/server`. |
| `server-only` | `^0.0.1` | Server Packages | [npmjs.com/package/server-only](https://www.npmjs.com/package/server-only) | Compile-time guard preventing server modules from entering browser bundles. |
| `razorpay` | `^2.9.5` | Functions | [razorpay.com/docs](https://razorpay.com/docs) | Official Razorpay Node.js SDK for Orders API and Refunds API. |
| `@google-cloud/tasks` | `^5.5.0` | Functions | [cloud.google.com/tasks/docs](https://cloud.google.com/tasks/docs) | Managed background job scheduler for dynamic TTL inventory expirations. |
| `@google-cloud/secret-manager`| `^5.6.0` | Functions | [cloud.google.com/secret-manager/docs](https://cloud.google.com/secret-manager/docs) | Runtime secret injection for payment and courier credentials. |

---

## 4. Testing Frameworks (`vitest`, `playwright`)

| Package Name | Version | Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `vitest` | `^3.0.5` | Monorepo Test | Fast Vite-native unit testing runner. |
| `@playwright/test` | `^1.50.1` | Monorepo E2E | Cross-browser automated end-to-end testing suite. |
| `@firebase/rules-unit-testing`| `^4.0.1` | Functions Test | Programmatic testing of Firestore security rules against local emulators. |

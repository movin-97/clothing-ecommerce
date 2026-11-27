---
name: design-system-management
description: >-
  Manages, extends, and protects the single source of truth for design tokens, typography,
  and shared UI component primitives. Use when authoring new reusable components, modifying
  globals.css tokens, updating Tailwind theme definitions, or preventing styling drift.
---

# Design System Management — ATELIER Women

This skill governs the governance and maintenance of design tokens, shared component libraries, and CSS architectural conventions. The design system enforces brand integrity across both the customer-facing storefront and the staff admin portal.

---

## 1. Single Source of Truth for Tokens

All visual tokens are centralized in [src/app/globals.css](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/globals.css) utilizing Tailwind CSS v4 `@theme` directives and CSS custom properties.

### Token Registry

| Category | Token Name | Value | Purpose |
| :--- | :--- | :--- | :--- |
| **Canvas / Background** | `--background` | `#FBFBF9` | Primary page backdrop (Warm Ivory) |
| **Surface (Default)** | `--surface` | `#FFFFFF` | Card, container, and dialog background |
| **Surface (Muted)** | `--surface-muted` | `#F4F1EA` | Image placeholders, subtle backgrounds (Soft Sand) |
| **Surface (Subtle)** | `--surface-subtle` | `#FAF8F5` | Secondary callouts, accordion content |
| **Text (Primary)** | `--foreground` | `#141413` | Deep charcoal for headings, body copy, active states |
| **Text (Secondary)** | `--secondary` | `#706E6B` | Muted charcoal for descriptions, metadata, placeholders |
| **Accent / Luxury** | `--accent` | `#9E8975` | Warm taupe for category kickers, borders, subtle highlights |
| **Borders** | `--border` | `#E8E5DF` | Structural dividers, card borders, input borders |
| **Borders (Subtle)** | `--border-subtle` | `#F0ECE4` | Light internal item separators |
| **Typography (Serif)** | `--font-serif` | Cormorant Garamond | Editorial headings (`h1`–`h4`), pull quotes, branding |
| **Typography (Sans)** | `--font-sans` | Plus Jakarta Sans | UI controls, labels, tables, navigation, dense content |

---

## 2. Shared Component Library Structure

All reusable primitives reside strictly under `src/components/shared/`:

```text
src/components/shared/
├── index.ts                     # Public API barrel export
├── forms/
│   ├── Button.tsx               # Primary, secondary, outline, ghost, destructive, loading
│   ├── Input.tsx                # Text, email, password with label, error, leading/trailing icons
│   ├── Textarea.tsx             # Multiline inputs with character counters & luxury focus
│   ├── Select.tsx               # Accessible dropdown with custom SVG chevron
│   ├── Checkbox.tsx             # Accessible checkbox with custom brand check indicator
│   ├── Radio.tsx                # Accessible radio button with brand dot indicator
│   └── Label.tsx                # Tracked uppercase labels with required/optional chips
├── feedback/
│   ├── Toast.tsx                # Toast provider, toast hook, and auto-dismiss notifications
│   ├── Modal.tsx                # Accessible dialog with backdrop, escape-close, and scroll lock
│   ├── Skeleton.tsx             # Pulse skeletons for text, cards, and avatars
│   ├── EmptyState.tsx           # Standardized zero-result view with icon, title, copy, CTA
│   └── Badge.tsx                # Status pills (New, Sale, Sold Out, Pending, Confirmed)
└── layout/
    ├── Breadcrumb.tsx           # Accessible navigation trail with schema support
    ├── Container.tsx            # Standardized viewport bounds (max-w-7xl)
    ├── Divider.tsx              # 1px border separator with optional center label
    └── PageHeader.tsx           # Editorial page title block with kicker and description
```

---

## 3. Extending the Component Library

When creating a new shared primitive:
1. **Identify Reusability**: Ensure the component is required in at least 2 distinct feature slices (e.g., both Storefront and Admin). Feature-specific UI belongs in `src/features/<feature>/components/`.
2. **Strict Props Interface**: Define explicit TypeScript props extending standard HTML attributes (`React.ButtonHTMLAttributes<HTMLButtonElement>`, etc.).
3. **Variant Standardization**: Use `clsx` and `tailwind-merge` for class composition.
4. **Export via Barrel**: Immediately export the new component from `src/components/shared/index.ts`.
5. **Colocate Types**: Colocate component props with the implementation file; export them alongside the component.

---

## 4. Prohibited Practices

- ❌ **NO arbitrary hardcoded styles**: Avoid `style={{ margin: 13 }}` or random Tailwind classes like `text-[#451278]`.
- ❌ **NO duplicated primitives**: Never implement a local `<button>` or `<input>` inside a feature folder when `@/components/shared/forms` has the primitive.
- ❌ **NO unvetted third-party UI libraries**: Do not install `@shadcn/ui`, `MUI`, `Chakra`, or `Ant Design`. The repository has its own custom, accessible design system.
- ❌ **NO CSS-in-JS runtimes**: Do not introduce styled-components or emotion. Tailwind CSS v4 is the sole styling mechanism.

---

## 5. Verification & Governance

- Verify that all shared components pass `pnpm run lint` and `pnpm run typecheck`.
- Reference [docs/implementation/shared-ui-foundation.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/shared-ui-foundation.md) for detailed primitive APIs and usage examples.

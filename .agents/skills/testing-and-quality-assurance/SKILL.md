---
name: testing-and-quality-assurance
description: >-
  Governs TypeScript type-checking, ESLint enforcement, Next.js production builds,
  automated browser testing via Chrome DevTools Protocol (CDP), and truth-in-testing standards.
  Use before completing any phase or page to validate code quality and execute regression test suites.
---

# Testing & Quality Assurance Standards — ATELIER Women

This skill enforces rigorous automated verification, truth-in-testing standards, and comprehensive quality gates. An implementation is never complete until it passes typecheck, lint, build, and automated browser interaction suites with zero errors.

---

## 1. Truth in Testing & Status Integrity

- **Never mark testing complete when writing design specifications.**
- **Never claim a test passed without running the execution command.**
- Explicitly report verification status using four precise categories:
  - `PASSED`: Command or test script executed and returned exit code 0 with all assertions satisfied.
  - `FAILED`: Test executed and failed assertion or exited with a non-zero exit code (document exact error).
  - `BLOCKED`: Test could not execute due to environment or network restrictions.
  - `NOT TESTED`: Feature implemented but automated verification not yet executed.

---

## 2. Core Quality Gates (Pre-Completion Protocol)

Before marking any task, page, or phase as verified, execute these three mandatory gates in the terminal:

```mermaid
flowchart LR
    A["1. pnpm run lint"] --> B["2. pnpm run typecheck"]
    B --> C["3. pnpm run build"]
    C --> D["4. Automated Browser Test (CDP)"]
```

| Gate | Command | Passing Criteria | Remediations |
| :--- | :--- | :--- | :--- |
| **ESLint** | `pnpm run lint` | Exit code 0 (0 errors, 0 warnings) | Fix syntax, remove unused imports, resolve React hook rules |
| **TypeScript** | `pnpm run typecheck` | Exit code 0 (0 errors) | Strict typing; resolve branded type errors; zero `any` |
| **Production Build** | `pnpm run build` | Exit code 0 (All routes compiled) | Resolve SSR mismatches, dynamic params unwrap, Next.js Suspense |

> [!NOTE]
> On Windows, `pnpm run build` requires `BypassSandbox: true` to permit Google Font asset retrieval and parallel worker trace compilation.

---

## 3. The 19 Critical User Journeys to Automate

Every major feature must map to at least one automated journey test:

1. **Homepage to PLP**: Click "Explore All Curations" -> Loads `/products`.
2. **PLP to PDP**: Click product card -> Navigates to `/products/[slug]`.
3. **Search to Selection**: Search "silk" -> Results list silk dresses -> Click item.
4. **Filter & Sort**: Select "Dresses", sort by "Price: High to Low" -> Grid updates.
5. **Variant Selection**: Choose size 'M' -> Selected pill state activates.
6. **Add to Bag**: Click "Add to Bag" -> Feedback toast appears; badge counter increments.
7. **Bag Quantity**: Increment quantity to 2 -> Subtotal doubles.
8. **Remove from Bag**: Remove item -> Empty bag state renders.
9. **Wishlist**: Click heart icon -> Fills heart; item added to wishlist.
10. **Customer Auth**: Register new account with strong password -> Redirects to `/account`.
11. **Address Management**: Add new Mumbai address with 6-digit PIN -> Saved to address list.
12. **Checkout Validation**: Proceed without address -> Validation flags missing fields.
13. **Payment Initiation**: Click "Pay" -> Creates server order; opens Razorpay modal.
14. **Payment Verification**: Submit valid signature -> Redirects to `/checkout/success`.
15. **Order History**: Navigate to `/account/orders` -> Displays newly placed order.
16. **Admin Product CRUD**: Admin creates "Silk Scarf" -> Appears in catalog.
17. **Admin Stock Adjust**: Admin deducts 2 units -> Inventory balance updates with audit log.
18. **Manual Shipping Update**: Admin records courier "Blue Dart" & AWB -> Order transitions to `SHIPPED`.
19. **Return Request**: Customer clicks "Request Return" on delivered order -> Return record created.

---

## 4. Automated Browser Testing via Chrome DevTools Protocol (CDP)

When running automated browser verification:
- Connect to headless Chrome via WebSocket CDP URL.
- Test across all **9 viewports** (320px, 375px, 390px, 430px, 768px, 1024px, 1280px, 1440px, 1920px).
- Verify DOM elements, input values, error messages, and dialog visibility.
- Save high-resolution PNG screenshots to the artifact directory.
- Output a structured `test-results.json` log with individual assertion metrics.

---

## 5. Prohibited Practices

- ❌ **NO `--force` or `--legacy-peer-deps`**: Never suppress package installation errors.
- ❌ **NO bypassing linting with `eslint-disable`**: Fix the root cause instead of suppressing linter rules.
- ❌ **NO suppressing TypeScript with `@ts-ignore`**: Fix the types properly.
- ❌ **NO fake test reports**: Never report that tests ran when they were not executed.

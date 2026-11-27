---
name: component-state-and-feedback-management
description: >-
  Governs UI interaction states (loading, empty, error, success, disabled, out-of-stock)
  and feedback mechanisms across all components. Use when implementing async data fetching,
  form submissions, button processing, skeletons, toast notifications, dialogs, or empty states.
---

# Component State & Feedback Management — ATELIER Women

This skill enforces unambiguous, immediate visual feedback across every component and page state. No customer or administrator should ever wonder whether a click registered, whether data is loading, or whether a payment or database operation succeeded.

---

## 1. The Complete State Matrix

Every interactive component and page must explicitly handle the states applicable to its lifecycle:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                            COMPONENT LIFECYCLE                              │
├──────────────┬──────────────┬──────────────┬──────────────┬─────────────────┤
│   LOADING    │    EMPTY     │    ERROR     │   SUCCESS    │      OTHER      │
├──────────────┼──────────────┼──────────────┼──────────────┼─────────────────┤
│ • Skeletons  │ • No Results │ • Network    │ • Toast      │ • Disabled      │
│ • Spinners   │ • Empty Cart │ • Database   │ • Banner     │ • Read-Only     │
│ • Progress   │ • No Orders  │ • Auth Exp   │ • Modal      │ • Sold Out      │
│ • Dimmed UI  │ • No Address │ • Validation │ • Inline     │ • Confirmation  │
└──────────────┴──────────────┴──────────────┴──────────────┴─────────────────┘
```

---

## 2. State Implementation Guidelines

### 2.1 Loading States
- **Initial Page & Section Loads**: Use dedicated pulse skeletons from `src/components/shared/feedback/Skeleton.tsx` or `src/features/products/components/ProductSkeletons.tsx`.
- **In-Place Feedback**: Prefer local skeleton grids or spinner buttons over disruptive full-screen modal loaders.
- **Button Submissions**: When a form is submitting, disable the button and render a small inline spinner (`Button loading={true}`). Prevent multiple clicks and duplicate submissions.
- **Image Loading**: Use Next.js `<Image>` with `placeholder="blur"` or container background `#F4F1EA` to eliminate layout shift during asset loading.

### 2.2 Empty States
- Always use the shared `<EmptyState />` component from `src/components/shared/feedback/EmptyState.tsx`.
- Required elements:
  1. Restrained icon (`Search`, `ShoppingBag`, `Heart`, `MapPin`, `Package`).
  2. Clear heading (`No Garments Found`, `Your Shopping Bag is Empty`).
  3. Contextual guidance explanation.
  4. Primary action button (`Explore All Curations`, `Start Shopping`).

### 2.3 Error States
- **Inline Field Errors**: Render beneath invalid inputs using `text-xs text-rose-700` and `role="alert"`.
- **Form-Level Errors**: Render an alert banner above the form actions for general authentication or network failures.
- **Async Recovery**: Provide a "Retry" button rather than forcing a page reload when network or database calls fail.
- **Security-Conscious Messaging**: Never leak internal database stack traces, backend error codes, or internal paths to customers. Use `formatAuthError` or domain-specific friendly strings.

### 2.4 Success States
- **Toasts**: Auto-dismissing notifications (3–4 seconds duration) for lightweight actions:
  - Added to Bag (with item name and size).
  - Saved to Wishlist.
  - Address Added / Updated.
  - Link Copied.
- **Full Confirmations**: Dedicated confirmation screens or modals for high-gravity events:
  - Order Confirmed (`/checkout/success`).
  - Password Changed.
  - Return Request Logged.

---

## 3. Feedback Checklist

- [ ] Every button that triggers an asynchronous promise shows a loading state and is disabled while pending.
- [ ] Submitting a form twice in rapid succession is blocked by state guards (`isSubmitting` flag or `disabled={isLoading}`).
- [ ] Destructive operations (Delete Address, Cancel Order, Remove Staff) require explicit confirmation dialogs before execution.
- [ ] Out-of-stock garments display a clear "Sold Out" pill and disable the "Add to Bag" action.
- [ ] Validation errors are cleared as soon as the user corrects the invalid input.

---

## 4. Prohibited Practices

- ❌ **NO silent failures**: Never catch an error with an empty `catch {}` block that leaves the UI frozen in a loading state.
- ❌ **NO ambiguous buttons**: Never leave a button active without feedback while an asynchronous request is in flight.
- ❌ **NO jarring content shifts**: Never render blank screens before data arrives; always render skeleton placeholders matching the exact target dimensions.
- ❌ **NO native browser alert/confirm dialogues**: All confirmations must use accessible React modal primitives.

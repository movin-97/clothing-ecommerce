---
name: customer-experience-and-user-journey
description: >-
  Governs end-to-end customer shopping journeys, friction reduction, conversion flow integrity,
  and user experience continuity for ATELIER Women. Use when designing, evaluating, or refactoring
  user workflows across discovery, PDP, cart, checkout, order tracking, returns, and account portals.
---

# Customer Experience & Connected User Journey — ATELIER Women

This skill enforces seamless continuity, transparent pricing, and friction-free interaction across every step of the customer shopping journey. The platform is conceived as one unified luxury shopping experience where every transition is intuitive, predictable, and reassuring.

---

## 1. The 24 Connected Journey Stages

Every interaction belongs to one of these 24 core stages:

```mermaid
flowchart LR
    subgraph Discovery
        A1["1. Homepage"] --> A2["2. Category"]
        A2 --> A3["3. PLP"]
        A3 --> A4["4. Search"]
        A4 --> A5["5. Filters & Sort"]
    end

    subgraph Evaluation
        A5 --> B1["6. Selection"]
        B1 --> B2["7. PDP"]
        B2 --> B3["8. Size & Color"]
        B3 --> B4["9. Size Guide"]
        B4 --> B5["10. Stock Status"]
    end

    subgraph Purchase
        B5 --> C1["11. Wishlist"]
        B5 --> C2["12. Shopping Bag"]
        C2 --> C3["13. Cart Editing"]
        C3 --> C4["14. Address"]
        C4 --> C5["15. Delivery Info"]
        C5 --> C6["16. Checkout"]
        C6 --> C7["17. Razorpay"]
        C7 --> C8["18. Order Confirm"]
    end

    subgraph PostPurchase
        C8 --> D1["19. Order History"]
        D1 --> D2["20. Order Tracking"]
        D2 --> D3["21. Profile"]
        D3 --> D4["22. Addresses"]
        D4 --> D5["23. Returns/Refunds"]
        D5 --> D6["24. Concierge Support"]
    end
```

---

## 2. Core UX Guidelines

### 2.1 Transparent Pricing & Zero Hidden Charges
- All prices displayed throughout PLP, PDP, Bag, and Checkout must be in Indian Rupees (INR, ₹).
- Clearly itemize:
  - Base price (`₹11,490`)
  - Original MRP (`₹13,990`) and Discount Badge (`18% OFF`)
  - GST breakdown (Included in pricing, noted as "Taxes included")
  - Delivery Fee (e.g., "Free Express Shipping on all luxury curations")
  - Final Payable Amount (Must match Razorpay order amount exactly to the rupee)
- Never inject unannounced handling fees or hidden checkout surcharges.

### 2.2 Preserving Customer State & Selections
- **Size & Color Memory**: If a customer selects Size 'M' and navigates back or opens the Size Guide, their selection must remain selected.
- **Cart Retention**: The shopping bag must persist across page refreshes and browser tabs using client-side store persistence.
- **Form Data Safeguards**: If a customer encounters a validation error on address entry or login, never clear valid fields.

### 2.3 Instant Feedback on Every Action
- **Add to Bag**: Immediate button transition (loading spinner → checkmark icon + "Added to Bag") alongside a toast notification detailing the garment and selected size.
- **Wishlist Toggle**: Animated heart icon fill and instant toast confirmation.
- **Validation**: Attempting to add to bag without choosing a size must immediately highlight the size selector with a clear inline message ("Please select your size").

### 2.4 Mobile Shopping Comfort
- Sticky bottom action bar on mobile PDP ("Add to Bag — ₹8,990") so customers never have to scroll back up to purchase.
- Generous tap targets (minimum 44x44px).
- Zero intrusive promotional popups, floating spin-wheels, or disruptive overlays.

---

## 3. Customer Journey Quality Checklist

- [ ] Clear breadcrumb trail allowing customers to navigate up the category hierarchy (`Atelier > Dresses > Silk Slip Dress`).
- [ ] Meaningful empty states on Cart, Wishlist, Search, and Orders with direct one-click exploration links ("Discover New Arrivals").
- [ ] Accessible Size Guide available directly beside the size selector on every PDP.
- [ ] Stock availability clearly shown ("In Stock", "Only 2 pieces remaining", or "Sold Out").
- [ ] Checkout form organized into logical steps (Delivery Address → Review & Payment).
- [ ] Payment failure screen provides clear explanation and a single-click "Retry Payment" action without resetting the cart.
- [ ] Post-purchase confirmation displays Order ID, summary of garments, estimated dispatch date, and track order link.

---

## 4. Prohibited Practices

- ❌ **NO dead ends**: Every empty state, 404 page, or error page must provide a CTA guiding the customer back to active curations.
- ❌ **NO forced resets**: Never clear form fields or reset shopping carts on recoverable errors.
- ❌ **NO deceptive UX (Dark Patterns)**: No pre-checked subscriptions, countdown timers that fake urgency, or hidden fees.
- ❌ **NO disruptive popups**: Never block the customer's view with newsletter popups during product evaluation or checkout.

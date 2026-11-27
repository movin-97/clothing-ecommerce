# Product Discovery & Customer Purchase Workflow

> **Scope**: Customer Experience from Discovery to Cart Staging and Checkout Initiation  
> **Target UX**: Modern, fast, fashion-forward e-commerce experience inspired by leading fashion retailers  
> **Platforms Supported**: Official Own-Brand Storefront (Desktop & Mobile Web, Future Mobile App)

---

## 1. End-to-End Customer Purchase Journey

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Shopper
    participant Storefront as Next.js Storefront (RSC + Client)
    participant CloudFunctions as Cloud Functions v2
    participant Firestore as Cloud Firestore
    participant CloudTasks as Google Cloud Tasks
    participant Razorpay as Razorpay Orders API

    Customer->>Storefront: 1. Browses Category / Collection on PLP (/category/[slug])
    Storefront->>Customer: 2. Renders instant server-rendered grid with facet filters (Size, Fit, Color, Price)
    Customer->>Storefront: 3. Selects garment card to open PDP (/products/[slug])
    Storefront->>Customer: 4. Renders PDP: high-res zoomable gallery, size selector, fabric specs, size guide & pincode checker
    Customer->>Storefront: 5. Inputs pincode & checks delivery timeline (e.g., "Expected in 2-3 days")
    Customer->>Storefront: 6. Selects Color ('Obsidian Black') and Size ('L') -> Clicks "Add to Bag"
    Storefront->>Customer: 7. Opens slide-out <CartDrawer /> showing item, free shipping progress bar, and upsell carousel
    Customer->>Storefront: 8. Applies promo coupon "FIRST10" & clicks "Proceed to Checkout"
    
    Storefront->>Storefront: 9. Navigates to /checkout (Enters Shipping Address & Phone OTP authentication)
    Customer->>Storefront: 10. Selects Payment Method: "Online Payment (UPI / Cards / NetBanking)"
    Customer->>Storefront: 11. Clicks "Pay & Place Order"
    
    Storefront->>CloudFunctions: 12. POST /api/checkout/initiate (cartId, address, couponCode)
    CloudFunctions->>Firestore: 13. runTransaction() -> Authoritative price calculation & atomic stock reservation
    alt Stock Unavailable
        Firestore-->>CloudFunctions: Insufficient Stock
        CloudFunctions-->>Storefront: 409 Conflict: "Selected size is sold out"
        Storefront-->>Customer: Displays out-of-stock toast and returns to cart
    else Stock Available
        CloudFunctions->>Firestore: Create reservation token in inventoryReservations/{orderId}_{sku}
        CloudFunctions->>Firestore: Create Order (status: PENDING_PAYMENT)
        CloudFunctions->>CloudTasks: Enqueue dynamic TTL Auto-Release Task (5 or 15 mins)
        CloudFunctions->>Razorpay: orders.create({ amount: totalInPaise, currency: 'INR', receipt: orderId })
        Razorpay-->>CloudFunctions: Returns { razorpayOrderId, amount, currency }
        CloudFunctions-->>Storefront: Returns { orderId, razorpayOrderId, amount, currency }
    end

    Storefront->>Customer: 14. Launches Razorpay Standard Modal / UPI Intent
    Customer->>Storefront: 15. Authorizes payment via UPI app (Google Pay / PhonePe / Paytm)
    Storefront->>CloudFunctions: 16. Submits razorpay_payment_id & signature to /api/payments/verify
    CloudFunctions->>CloudFunctions: 17. Verifies HMAC-SHA256 signature
    CloudFunctions->>Firestore: 18. Transitions Order -> CONFIRMED, Commits Stock
    CloudFunctions-->>Storefront: 19. Returns confirmation payload
    Storefront->>Customer: 20. Redirects to /order-success?orderId=... with tracking & delivery estimate
```

---

## 2. Product Discovery & Merchandising Architecture

### 2.1 Product Listing Page (PLP) (`/category/[slug]`, `/collections/[slug]`)
1. **Server-Side Generation with ISR**: PLP routes are rendered using Next.js Server Components with `revalidate = 300` (5 minutes) for optimal Core Web Vitals (LCP < 2.0s).
2. **Faceted Filtering**:
   - **Size**: XS, S, M, L, XL, XXL, 3XL.
   - **Fit**: Oversized, Relaxed, Slim, Regular, Boxy.
   - **Fabric / Material**: 100% French Terry Cotton, Linen Blend, Supima, Denim, Twill.
   - **Colorway**: Visual color swatch picker with multiple options per parent product.
   - **Price Range**: Dynamic price slider.
   - **Sort Orders**: "New Arrivals", "Trending / Bestsellers", "Price: Low to High", "Price: High to Low", "Discount %".
3. **URL State Synchronization**: All filter selections update URL search parameters (`?size=L&fit=oversized&sort=price_asc`), allowing direct sharing, bookmarking, and search engine crawling.

### 2.2 Product Details Page (PDP) (`/products/[slug]`)
1. **Visual Asset Showcase**:
   - Multi-angle high-resolution imagery with desktop cursor zoom (2x magnifying glass) and mobile swipe carousel.
   - Video preview: 15-second loop showing garment drape, drape movement, and model sizing context.
2. **Variant Selection**:
   - **Color Selector**: Displays thumbnail swatches of other available colors of the same style.
   - **Size Matrix**: Pill selector indicating stock states:
     - Available: Normal clickable pill.
     - Low Stock: "Only 2 left" urgency badge.
     - Out of Stock: Strikethrough with "Notify Me" waitlist button.
3. **Interactive Size Guide & Fit Predictor**:
   - Modal drawer with exact garment measurements in Centimeters and Inches (Chest, Length, Shoulder, Sleeve).
   - Model reference: "Model is 6'1\" wearing size L for an oversized fit".
4. **Pincode & Delivery Serviceability Checker**:
   - Inline input for 6-digit Indian PIN code.
   - Validates serviceability against an internal postal zone lookup table.
   - Renders estimated delivery date range (e.g., "Delivery in 2-4 business days") and COD eligibility flag.

---

## 3. Cart Staging & Slide-Out Bag (`<CartDrawer />`)

1. **Optimistic UI Updates**: Adding an item instantly slides out the mini-cart drawer without blocking network latency, powered by client state (Zustand + local storage persistence).
2. **Free Shipping Progress Meter**:
   - Visual progress bar calculating remaining threshold (e.g., "Add ₹401 more to unlock FREE Express Delivery!").
3. **Coupon Code Engine**:
   - Client-side validation against active coupon schemas.
   - Real-time cart total recalculation showing instant savings breakdown (Subtotal, Coupon Discount, Estimated GST, Delivery Fee).
4. **Stock Reservation Boundary**: Items resting in the cart do NOT hold physical stock. Reservation occurs strictly when the shopper initiates checkout.

---

## 4. Checkout Initiation & Address Management

1. **Single-Page / Express 3-Step Flow**:
   - **Step 1: Contact & Identification**: Fast phone number entry with OTP or pre-filled customer profile.
   - **Step 2: Delivery Address**:
     - Pincode auto-fills City and State via Indian postal database lookup.
     - Supports saving multiple addresses tagged as Home, Work, or Other.
   - **Step 3: Payment Selection**:
     - Pre-selected UPI & Online Payments (Razorpay).
     - Cash on Delivery (COD) toggle with optional COD convenience fee and OTP verification.
2. **Server-Side Price Validation**:
   - All cart item prices submitted by the client are strictly ignored by the backend.
   - Cloud Functions fetches authoritative product SKU prices from Firestore `/products` and computes final payable amounts server-side.

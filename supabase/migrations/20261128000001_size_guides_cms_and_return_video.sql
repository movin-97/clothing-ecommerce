-- ==============================================================================
-- ELAVIN FASHION HUB — Dynamic Size Guides, Admin CMS Pages & Return Video Proof
-- Migration: 20261128000001_size_guides_cms_and_return_video.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ADMIN-MANAGED SIZE GUIDES (`public.size_guides`)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.size_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category_slug TEXT,
    variety_slug TEXT,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    columns JSONB NOT NULL DEFAULT '[]'::jsonb,
    rows JSONB NOT NULL DEFAULT '[]'::jsonb,
    default_unit TEXT NOT NULL DEFAULT 'inches' CHECK (default_unit IN ('inches', 'cm')),
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_size_guides_category ON public.size_guides(category_slug) WHERE is_published = TRUE;
CREATE INDEX IF NOT EXISTS idx_size_guides_variety ON public.size_guides(variety_slug) WHERE is_published = TRUE;
CREATE INDEX IF NOT EXISTS idx_size_guides_product ON public.size_guides(product_id) WHERE is_published = TRUE;

ALTER TABLE public.size_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published size guides" ON public.size_guides;
CREATE POLICY "Public read published size guides"
    ON public.size_guides FOR SELECT
    USING (is_published = TRUE OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff manage size guides" ON public.size_guides;
CREATE POLICY "Staff manage size guides"
    ON public.size_guides FOR ALL
    TO authenticated
    USING (public.is_staff(auth.uid()))
    WITH CHECK (public.is_staff(auth.uid()));

-- Seed default Kurtis & Kurti Sets size guides (idempotent)
INSERT INTO public.size_guides (slug, title, description, category_slug, columns, rows, default_unit, is_published)
VALUES
(
    'kurtis-standard-guide',
    'Kurtis Measurement Guide',
    'Garment-ready measurements for Elavin Fashion Hub Kurtis (Printed Straight, Chikankari, A-Line, Short, and Anarkali Kurtis). Measure over light undergarments for the closest fit.',
    'kurtis',
    '[
      {"key":"bust","label":"Bust"},
      {"key":"waist","label":"Waist"},
      {"key":"hip","label":"Hip"},
      {"key":"shoulder","label":"Shoulder"},
      {"key":"length","label":"Length"}
    ]'::jsonb,
    '[
      {"size":"XS","inches":{"bust":"34","waist":"28","hip":"37","shoulder":"14","length":"42"},"cm":{"bust":"86.5","waist":"71","hip":"94","shoulder":"35.5","length":"106.5"}},
      {"size":"S","inches":{"bust":"36","waist":"30","hip":"39","shoulder":"14.5","length":"43"},"cm":{"bust":"91.5","waist":"76","hip":"99","shoulder":"37","length":"109"}},
      {"size":"M","inches":{"bust":"38","waist":"32","hip":"41","shoulder":"15","length":"44"},"cm":{"bust":"96.5","waist":"81.5","hip":"104","shoulder":"38","length":"112"}},
      {"size":"L","inches":{"bust":"40","waist":"34","hip":"43","shoulder":"15.5","length":"44.5"},"cm":{"bust":"101.5","waist":"86.5","hip":"109","shoulder":"39.5","length":"113"}},
      {"size":"XL","inches":{"bust":"42","waist":"36","hip":"45","shoulder":"16","length":"45"},"cm":{"bust":"106.5","waist":"91.5","hip":"114.5","shoulder":"40.5","length":"114.5"}},
      {"size":"XXL","inches":{"bust":"44","waist":"38","hip":"47","shoulder":"16.5","length":"45.5"},"cm":{"bust":"112","waist":"96.5","hip":"119.5","shoulder":"42","length":"115.5"}}
    ]'::jsonb,
    'inches',
    TRUE
),
(
    'kurti-sets-standard-guide',
    'Kurti Sets Measurement Guide',
    'Coordinated kurta and bottom measurements for Straight Kurta + Pant, Palazzo, Anarkali, 3-Piece, and Sharara Sets.',
    'kurti-sets',
    '[
      {"key":"bust","label":"Bust"},
      {"key":"waist","label":"Waist"},
      {"key":"hip","label":"Hip"},
      {"key":"kurta_length","label":"Kurta Length"},
      {"key":"bottom_length","label":"Bottom Length"}
    ]'::jsonb,
    '[
      {"size":"XS","inches":{"bust":"34","waist":"28","hip":"37","kurta_length":"43","bottom_length":"38"},"cm":{"bust":"86.5","waist":"71","hip":"94","kurta_length":"109","bottom_length":"96.5"}},
      {"size":"S","inches":{"bust":"36","waist":"30","hip":"39","kurta_length":"44","bottom_length":"38.5"},"cm":{"bust":"91.5","waist":"76","hip":"99","kurta_length":"112","bottom_length":"98"}},
      {"size":"M","inches":{"bust":"38","waist":"32","hip":"41","kurta_length":"44.5","bottom_length":"39"},"cm":{"bust":"96.5","waist":"81.5","hip":"104","kurta_length":"113","bottom_length":"99"}},
      {"size":"L","inches":{"bust":"40","waist":"34","hip":"43","kurta_length":"45","bottom_length":"39.5"},"cm":{"bust":"101.5","waist":"86.5","hip":"109","kurta_length":"114.5","bottom_length":"100.5"}},
      {"size":"XL","inches":{"bust":"42","waist":"36","hip":"45","kurta_length":"45.5","bottom_length":"40"},"cm":{"bust":"106.5","waist":"91.5","hip":"114.5","kurta_length":"115.5","bottom_length":"101.5"}},
      {"size":"XXL","inches":{"bust":"44","waist":"38","hip":"47","kurta_length":"46","bottom_length":"40.5"},"cm":{"bust":"112","waist":"96.5","hip":"119.5","kurta_length":"117","bottom_length":"103"}}
    ]'::jsonb,
    'inches',
    TRUE
)
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 2. ADMIN-MANAGED PUBLIC CONTENT PAGES (`public.cms_pages`)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    eyebrow TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    content_markdown TEXT NOT NULL DEFAULT '',
    hero_image TEXT,
    seo_title TEXT,
    seo_description TEXT,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_pages_slug_published ON public.cms_pages(slug) WHERE is_published = TRUE;

ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published cms pages" ON public.cms_pages;
CREATE POLICY "Public read published cms pages"
    ON public.cms_pages FOR SELECT
    USING (is_published = TRUE OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff manage cms pages" ON public.cms_pages;
CREATE POLICY "Staff manage cms pages"
    ON public.cms_pages FOR ALL
    TO authenticated
    USING (public.is_staff(auth.uid()))
    WITH CHECK (public.is_staff(auth.uid()));

INSERT INTO public.cms_pages (slug, title, eyebrow, description, content_markdown, seo_title, seo_description, is_published)
VALUES
(
    'about',
    'About Elavin Fashion Hub',
    'Our House',
    'Elavin Fashion Hub is a dedicated women''s ethnic wear label focused on everyday Kurtis and coordinated Kurti Sets.',
    E'## Who We Are\n\nElavin Fashion Hub is an independent women''s clothing brand centered exclusively on breathable, well-tailored Kurtis and coordinated Kurti Sets designed for daily comfort and festive occasions.\n\n## Our Product Focus\n\nWe curate two focused categories:\n- **Kurtis**: Printed Straight Kurti, Chikankari Kurti, A-Line Kurti, Short Kurti, and Anarkali / Flared Kurti.\n- **Kurti Sets**: Straight Kurta + Pant Set, Kurta + Palazzo Set, Anarkali Kurta Set, Embroidered 3-Piece Kurta Set, and Sharara Kurta Set.\n\nEvery silhouette is paired with approved breathable fabrics including Pure Cotton, Cotton / Modal, Cotton Cambric, Combed Cotton, Cotton Viscose, Cotton Blend, and Georgette.\n\n## Transparent Pricing & Direct Care\n\nAll listed prices are in Indian Rupees (INR) and are inclusive of applicable GST. Orders are fulfilled directly by our team with manual dispatch verification and tracking updates.',
    'About Us | Elavin Fashion Hub',
    'Learn about Elavin Fashion Hub, our focused women''s Kurtis and Kurti Sets catalog, and our commitment to quality fabrics.',
    TRUE
),
(
    'our-story',
    'Our Story',
    'Brand Journey',
    'How Elavin Fashion Hub brings thoughtful silhouettes, breathable cotton weaves, and dependable sizing to modern women''s wardrobes.',
    E'## Crafted Around Everyday Wearability\n\nElavin Fashion Hub was built around a simple goal: making well-proportioned Kurtis and coordinated Kurti Sets effortless to discover, size, and wear across seasons.\n\n## Focused Curation Over Clutter\n\nRather than stocking thousands of unrelated garments, our catalog concentrates on ten core silhouettes across Kurtis and Kurti Sets—refining fabric breathability, fit consistency across XS to XXL, and clear color-accurate photography.\n\n## Direct Storefront Experience\n\nFrom transparent GST-inclusive INR pricing to pincode-verified State & Union Territory shipping rates, every step of our storefront is managed directly by the Elavin Fashion Hub team.',
    'Our Story | Elavin Fashion Hub',
    'Read the story behind Elavin Fashion Hub and our focused approach to women''s Kurtis and Kurti Sets.',
    TRUE
),
(
    'shipping',
    'Shipping & Delivery',
    'Logistics & Rates',
    'Pan-India State & Union Territory shipping charges, 500g base weight calculation, and ₹1,500 free shipping eligibility.',
    E'## Pan-India Coverage\n\nElavin Fashion Hub delivers across serviceable Indian States and Union Territories based on your 6-digit delivery PIN code.\n\n## Free Shipping Eligibility\n\n- **Orders of ₹1,500 or above** (after coupon discounts, before shipping) qualify for **FREE shipping** across India.\n- **Orders below ₹1,500** attract the configured shipping charge for your destination State or Union Territory.\n\n## State / UT 500g Weight-Slab Calculation\n\nShipping charges are calculated from your delivery PIN code using the configured per-500g base rate for your State or Union Territory, subject to the configured maximum shipping fee cap. You can preview your exact shipping charge in the Shopping Bag or Checkout before completing payment.\n\n## Dispatch & Tracking\n\nOnce your order is packed and dispatched by our fulfillment team, your courier partner name and Air Waybill (AWB) tracking number are recorded on your order and visible in **My Account → Orders & Dispatches**.',
    'Shipping & Delivery | Elavin Fashion Hub',
    'Review Elavin Fashion Hub Pan-India State/UT shipping rates, 500g weight slabs, and ₹1,500 free shipping rules.',
    TRUE
),
(
    'returns',
    'Return & Exchange Policy',
    'Client Assurance',
    'Mandatory unboxing video proof requirement, Admin review, inspection, and Razorpay refund or exchange workflow.',
    E'## Mandatory Unboxing Video Proof Requirement\n\n- Customers **must record a continuous, unedited unboxing video** while opening the delivered package.\n- The video must clearly show the sealed outer package, shipping label, and the product received.\n- **Return and exchange requests are accepted only when valid unboxing video proof is submitted** with the request.\n- Requests submitted without the required unboxing video proof are **not eligible** for return or exchange under this policy.\n- Submitting an unboxing video allows our team to review your claim; all requests remain subject to Admin verification and quality inspection.\n\n## Return & Exchange Workflow\n\n1. **Customer Request**: Submit a product-level return or exchange request from **My Account → Orders** along with your unboxing video proof.\n2. **Admin Review & Approval**: Our team inspects the submitted unboxing video and request details to approve or reject the request.\n3. **Product Receipt**: Approved returns are collected/received back at our warehouse.\n4. **Quality Inspection**: Returned items are inspected to confirm condition, tags, and packaging.\n5. **Refund or Exchange**: Approved refunds are processed back to your original Razorpay payment method after confirmation, or a replacement size/item is dispatched for approved exchanges.',
    'Return & Exchange Policy | Elavin Fashion Hub',
    'Read Elavin Fashion Hub''s Return & Exchange Policy, including the mandatory unboxing video proof requirement.',
    TRUE
),
(
    'terms',
    'Terms & Conditions',
    'Store Terms',
    'Terms governing purchases, pricing, order fulfillment, and use of the Elavin Fashion Hub storefront.',
    E'## 1. Use of Storefront\n\nBy accessing or placing an order on Elavin Fashion Hub, you agree to these Terms & Conditions along with our Shipping & Delivery, Return & Exchange, and Privacy policies.\n\n## 2. Pricing & GST\n\nAll prices are listed in Indian Rupees (INR) and are inclusive of applicable Goods and Services Tax (GST).\n\n## 3. Orders & Availability\n\nOrders are confirmed upon successful payment verification via Razorpay. If an item becomes unavailable after payment due to an inventory discrepancy, our team will notify you and issue a full refund to your original payment source.\n\n## 4. Returns, Exchanges & Cancellations\n\nReturn and exchange requests are governed by our Return & Exchange Policy, including the mandatory unboxing video proof requirement. Staff-initiated order cancellations include a recorded cancellation reason visible in your order history.\n\n## 5. Contact & Governance\n\nFor order or policy questions, please reach our concierge via the Contact details configured in Store Settings.',
    'Terms & Conditions | Elavin Fashion Hub',
    'Terms and conditions governing orders, GST-inclusive INR pricing, and returns on Elavin Fashion Hub.',
    TRUE
),
(
    'privacy',
    'Privacy Policy',
    'Data Handling',
    'How Elavin Fashion Hub collects, stores, and protects customer account, order, and payment data.',
    E'## 1. Information We Collect\n\nWe collect only the information needed to operate your account and fulfill your orders: your name, email address, phone number, delivery addresses, order items, and any return/exchange proof you submit.\n\n## 2. Authentication & Access Control\n\nCustomer authentication and database access are enforced via Supabase Auth and PostgreSQL Row Level Security (RLS), ensuring customers can access only their own profile, addresses, wishlist, cart, and orders.\n\n## 3. Payment Processing\n\nOnline payments are processed through Razorpay. Elavin Fashion Hub does not store raw credit/debit card numbers or CVV codes on our servers.\n\n## 4. Your Controls\n\nYou can review or update your profile and saved addresses from **My Account**, or contact our support email for account assistance.',
    'Privacy Policy | Elavin Fashion Hub',
    'Learn how Elavin Fashion Hub handles customer account, order, and payment information.',
    TRUE
)
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 3. RETURN & EXCHANGE UNBOXING VIDEO PROOF (`public.order_requests` + Storage)
-- ------------------------------------------------------------------------------
ALTER TABLE public.order_requests
    ADD COLUMN IF NOT EXISTS unboxing_video_url TEXT,
    ADD COLUMN IF NOT EXISTS video_verification_status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (video_verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'MISSING')),
    ADD COLUMN IF NOT EXISTS admin_video_notes TEXT;

INSERT INTO storage.buckets (id, name, public)
VALUES ('return-proofs', 'return-proofs', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Customers upload own return proofs" ON storage.objects;
CREATE POLICY "Customers upload own return proofs"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'return-proofs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Customers and staff read return proofs" ON storage.objects;
CREATE POLICY "Customers and staff read return proofs"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'return-proofs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_staff(auth.uid())
        )
    );

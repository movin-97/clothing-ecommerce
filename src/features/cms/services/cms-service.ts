// ==============================================================================
// ELAVIN FASHION HUB — Admin-Managed Public Content Pages (CMS) Service
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export type CmsPageSlug =
  | 'about'
  | 'our-story'
  | 'shipping'
  | 'returns'
  | 'terms'
  | 'privacy'
  | (string & {});

export interface CmsPageRecord {
  id: string;
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  contentMarkdown: string;
  heroImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
  updatedAt: string;
}

export interface UpsertCmsPagePayload {
  id?: string;
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  contentMarkdown: string;
  heroImage?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  isPublished: boolean;
}

export const DEFAULT_CMS_PAGES: Record<string, CmsPageRecord> = {
  about: {
    id: 'default-cms-about',
    slug: 'about',
    title: 'About Elavin Fashion Hub',
    eyebrow: 'Our House',
    description:
      "Elavin Fashion Hub is a dedicated women's ethnic wear label focused on everyday Kurtis and coordinated Kurti Sets.",
    contentMarkdown: `## Who We Are

Elavin Fashion Hub is an independent women's clothing brand centered exclusively on breathable, well-tailored Kurtis and coordinated Kurti Sets designed for daily comfort and festive occasions.

## Our Product Focus

We curate two focused categories:
- **Kurtis**: Printed Straight Kurti, Chikankari Kurti, A-Line Kurti, Short Kurti, and Anarkali / Flared Kurti.
- **Kurti Sets**: Straight Kurta + Pant Set, Kurta + Palazzo Set, Anarkali Kurta Set, Embroidered 3-Piece Kurta Set, and Sharara Kurta Set.

Every silhouette is paired with approved breathable fabrics including Pure Cotton, Cotton / Modal, Cotton Cambric, Combed Cotton, Cotton Viscose, Cotton Blend, and Georgette.

## Transparent Pricing & Direct Care

All listed prices are in Indian Rupees (INR) and are inclusive of applicable GST. Orders are fulfilled directly by our team with manual dispatch verification and tracking updates.`,
    heroImage: null,
    seoTitle: 'About Us | Elavin Fashion Hub',
    seoDescription:
      "Learn about Elavin Fashion Hub, our focused women's Kurtis and Kurti Sets catalog, and our commitment to quality fabrics.",
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  'our-story': {
    id: 'default-cms-our-story',
    slug: 'our-story',
    title: 'Our Story',
    eyebrow: 'Brand Journey',
    description:
      "How Elavin Fashion Hub brings thoughtful silhouettes, breathable cotton weaves, and dependable sizing to modern women's wardrobes.",
    contentMarkdown: `## Crafted Around Everyday Wearability

Elavin Fashion Hub was built around a simple goal: making well-proportioned Kurtis and coordinated Kurti Sets effortless to discover, size, and wear across seasons.

## Focused Curation Over Clutter

Rather than stocking thousands of unrelated garments, our catalog concentrates on ten core silhouettes across Kurtis and Kurti Sets—refining fabric breathability, fit consistency across XS to XXL, and clear color-accurate photography.

## Direct Storefront Experience

From transparent GST-inclusive INR pricing to pincode-verified State & Union Territory shipping rates, every step of our storefront is managed directly by the Elavin Fashion Hub team.`,
    heroImage: null,
    seoTitle: 'Our Story | Elavin Fashion Hub',
    seoDescription:
      "Read the story behind Elavin Fashion Hub and our focused approach to women's Kurtis and Kurti Sets.",
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  shipping: {
    id: 'default-cms-shipping',
    slug: 'shipping',
    title: 'Shipping & Delivery',
    eyebrow: 'Logistics & Rates',
    description:
      'Pan-India State & Union Territory shipping charges, 500g base weight calculation, and ₹1,500 free shipping eligibility.',
    contentMarkdown: `## Pan-India Coverage

Elavin Fashion Hub delivers across serviceable Indian States and Union Territories based on your 6-digit delivery PIN code.

## Free Shipping Eligibility

- **Orders of ₹1,500 or above** (after coupon discounts, before shipping) qualify for **FREE shipping** across India.
- **Orders below ₹1,500** attract the configured shipping charge for your destination State or Union Territory.

## State / UT 500g Weight-Slab Calculation

Shipping charges are calculated from your delivery PIN code using the configured per-500g base rate for your State or Union Territory, subject to the configured maximum shipping fee cap. You can preview your exact shipping charge in the Shopping Bag or Checkout before completing payment.

## Dispatch, Cancellations & Post-Delivery

Once your order is packed and dispatched by our fulfillment team, your courier partner name and Air Waybill (AWB) tracking number are recorded on your order and visible in **My Account → Orders & Dispatches**.

- **Orders cannot be cancelled once dispatched.**
- **Delivered orders cannot be cancelled.**
- **Size exchange is the only normal post-delivery product resolution option.**`,
    heroImage: null,
    seoTitle: 'Shipping & Delivery | Elavin Fashion Hub',
    seoDescription:
      'Review Elavin Fashion Hub Pan-India State/UT shipping rates, 500g weight slabs, and ₹1,500 free shipping rules.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  returns: {
    id: 'default-cms-returns',
    slug: 'returns',
    title: 'Size Exchange & No-Return Policy',
    eyebrow: 'Client Assurance',
    description:
      'Elavin Fashion Hub does not accept normal product returns. Size exchange only is available for eligible delivered orders.',
    contentMarkdown: `## No-Return Policy

Elavin Fashion Hub does not accept normal product returns or return-for-refund requests. We offer **size exchange only** for eligible delivered orders, subject to our exchange policy.

## Size Exchange Eligibility & Rules

- Size exchange is available **only after successful delivery** (DELIVERED status) within the configured eligibility window.
- **Only the size of the same purchased product can be exchanged.** Color and product/design cannot be changed.
- The requested replacement size must be available in inventory.
- **Admin approval is required**, and all requests are subject to product condition and quality inspection requirements.
- Customers **must record and submit a continuous, unedited unboxing video** showing the sealed parcel and garment received.

## Size Exchange Workflow

1. **Customer Request**: Submit a Size Exchange request from **My Account → Orders & Dispatches** along with your unboxing video proof and desired size.
2. **Admin Review & Approval**: Our team verifies your unboxing video and stock availability before approving the exchange.
3. **Original Item Receipt & Inspection**: The original garment is received and inspected to confirm unworn condition with tags intact.
4. **Replacement Dispatch**: Once approved and processed, the replacement size is dispatched with courier tracking.`,
    heroImage: null,
    seoTitle: 'Size Exchange & No-Return Policy | Elavin Fashion Hub',
    seoDescription:
      'Elavin Fashion Hub does not accept normal product returns. Learn about our Size-Exchange-Only policy for eligible delivered orders.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  terms: {
    id: 'default-cms-terms',
    slug: 'terms',
    title: 'Terms & Conditions',
    eyebrow: 'Store Terms',
    description:
      'Terms governing purchases, pricing, order fulfillment, and use of the Elavin Fashion Hub storefront.',
    contentMarkdown: `## 1. Use of Storefront

By accessing or placing an order on Elavin Fashion Hub, you agree to these Terms & Conditions along with our Shipping & Delivery, Return & Exchange, and Privacy policies.

## 2. Pricing & GST

All prices are listed in Indian Rupees (INR) and are inclusive of applicable Goods and Services Tax (GST).

## 3. Orders & Availability

Orders are confirmed upon successful payment verification via Razorpay. If an item becomes unavailable after payment due to an inventory discrepancy, our team will notify you and issue a full refund to your original payment source.

## 4. Cancellations & Size Exchanges

Orders cannot be cancelled once dispatched or delivered. Elavin Fashion Hub does not accept normal product returns or return-for-refund requests; size exchange only is available for eligible delivered orders subject to our Size Exchange Policy and mandatory unboxing video proof requirement. Pre-dispatch cancellations include a recorded reason visible in your order history.

## 5. Contact & Governance

For order or policy questions, please reach our concierge via the Contact details configured in Store Settings.`,
    heroImage: null,
    seoTitle: 'Terms & Conditions | Elavin Fashion Hub',
    seoDescription:
      'Terms and conditions governing orders, GST-inclusive INR pricing, and returns on Elavin Fashion Hub.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  privacy: {
    id: 'default-cms-privacy',
    slug: 'privacy',
    title: 'Privacy Policy',
    eyebrow: 'Data Handling',
    description:
      'How Elavin Fashion Hub collects, stores, and protects customer account, order, and payment data.',
    contentMarkdown: `## 1. Information We Collect

We collect only the information needed to operate your account and fulfill your orders: your name, email address, phone number, delivery addresses, order items, and any return/exchange proof you submit.

## 2. Authentication & Access Control

Customer authentication and database access are enforced via Supabase Auth and PostgreSQL Row Level Security (RLS), ensuring customers can access only their own profile, addresses, wishlist, cart, and orders.

## 3. Payment Processing

Online payments are processed through Razorpay. Elavin Fashion Hub does not store raw credit/debit card numbers or CVV codes on our servers.

## 4. Your Controls

You can review or update your profile and saved addresses from **My Account**, or contact our support email for account assistance.`,
    heroImage: null,
    seoTitle: 'Privacy Policy | Elavin Fashion Hub',
    seoDescription:
      'Learn how Elavin Fashion Hub handles customer account, order, and payment information.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
};

function mapCmsRow(row: Record<string, unknown>): CmsPageRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    eyebrow: typeof row.eyebrow === 'string' ? row.eyebrow : '',
    description: typeof row.description === 'string' ? row.description : '',
    contentMarkdown: typeof row.content_markdown === 'string' ? row.content_markdown : '',
    heroImage: typeof row.hero_image === 'string' ? row.hero_image : null,
    seoTitle: typeof row.seo_title === 'string' ? row.seo_title : null,
    seoDescription: typeof row.seo_description === 'string' ? row.seo_description : null,
    isPublished: Boolean(row.is_published),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

export async function fetchPublishedCmsPage(slug: CmsPageSlug): Promise<CmsPageRecord> {
  const supabase = getSupabaseBrowserClient();
  const fallback = DEFAULT_CMS_PAGES[slug] ?? {
    id: `default-cms-${slug}`,
    slug,
    title: slug,
    eyebrow: 'Information',
    description: '',
    contentMarkdown: '',
    heroImage: null,
    seoTitle: null,
    seoDescription: null,
    isPublished: true,
    updatedAt: new Date().toISOString(),
  };

  if (!supabase) return fallback;

  const { data, error } = await supabase
    .from('cms_pages')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle();

  if (error || !data) {
    return fallback;
  }

  return mapCmsRow(data as Record<string, unknown>);
}

export async function fetchAllCmsPagesAdmin(): Promise<{
  pages: CmsPageRecord[];
  migrationPending: boolean;
}> {
  const supabase = getSupabaseBrowserClient();
  const defaultsList = Object.values(DEFAULT_CMS_PAGES);
  if (!supabase) return { pages: defaultsList, migrationPending: true };

  const { data, error } = await supabase
    .from('cms_pages')
    .select('*')
    .order('slug', { ascending: true });

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      return { pages: defaultsList, migrationPending: true };
    }
    throw new Error(error.message || 'Failed to load content pages');
  }

  return {
    pages: (data || []).map((row) => mapCmsRow(row as Record<string, unknown>)),
    migrationPending: false,
  };
}

export async function upsertCmsPageAdmin(payload: UpsertCmsPagePayload): Promise<CmsPageRecord> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const record = {
    ...(payload.id && !payload.id.startsWith('default-') ? { id: payload.id } : {}),
    slug: payload.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    title: payload.title.trim(),
    eyebrow: payload.eyebrow.trim(),
    description: payload.description.trim(),
    content_markdown: payload.contentMarkdown,
    hero_image: payload.heroImage?.trim() || null,
    seo_title: payload.seoTitle?.trim() || null,
    seo_description: payload.seoDescription?.trim() || null,
    is_published: payload.isPublished,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('cms_pages')
    .upsert(record, { onConflict: 'slug' })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to save content page');
  }

  return mapCmsRow(data as Record<string, unknown>);
}

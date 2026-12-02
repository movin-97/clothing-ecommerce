// ==============================================================================
// ELAVIN FASHION HUB — Admin-Managed Public Content Pages (CMS) Service
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { mapCmsRow, type CmsPageRecord, type CmsPageSlug, type UpsertCmsPagePayload } from './cms-page-model';

export type { CmsPageRecord, CmsPageSlug, UpsertCmsPagePayload } from './cms-page-model';

export const DEFAULT_CMS_PAGES: Record<string, CmsPageRecord> = {
  about: {
    id: 'default-cms-about',
    slug: 'about',
    title: 'About Elavin Fashion Hub',
    eyebrow: 'Curated Women’s Fashion',
    description:
      'Elavin Fashion Hub is an independent online retailer curating women’s Kurtis and Kurta Sets from selected suppliers for everyday, work and occasion wear.',
    contentMarkdown: `## About Elavin Fashion Hub

Elavin Fashion Hub is an independent women’s fashion retailer. We source garments from wholesale suppliers and vendors, select products for our online store, and sell them directly to customers. We are a retailer and reseller; we do not claim to manufacture or design every garment.

## A focused collection

Kurtis and Kurta Sets are our primary categories. The collection includes styles such as Printed Straight, Chikankari, A-Line, Short and Anarkali / Flared Kurtis, along with Straight Kurta + Pant, Kurta + Palazzo, Anarkali, Embroidered 3-Piece and Sharara Sets where available.

## How we curate

We review the product information supplied to us, including available fabric, size, colour and care details, before listing an item. Product pages provide the information available for that specific garment. Fabric names and construction can vary by product; please use each listing and garment label rather than assuming one description applies to the whole collection.

## Clothes for different days

Our selection is intended for everyday ethnic wear, college and casual outfits, workwear and occasion styling. Fit, finish and availability vary by item, so review the individual product details and published size chart before ordering.

## A clear store experience

We aim to present product details, INR pricing, delivery charges and store policies clearly. Orders are processed through the website and delivery updates are made available through the customer order experience. For help with sizing or an order, use the support contact details published on this site.

Explore the current selection in [Collections](/collections).`,
    heroImage: null,
    seoTitle: 'Elavin Fashion Hub | Curated Women’s Kurtis & Kurta Sets',
    seoDescription: 'Meet Elavin Fashion Hub, an independent retailer curating women’s Kurtis and Kurta Sets for everyday, workwear and occasion styling.',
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
      'See how destination serviceability, configured State and Union Territory rates, parcel weight and eligible free shipping determine delivery charges.',
    contentMarkdown: `## Delivery coverage and serviceability

We deliver to serviceable addresses across India. Enter a valid six-digit PIN code during checkout to check whether delivery is available at your address. The live schedule below shows the currently configured State and Union Territory rates.

## How shipping is calculated

The checkout uses the destination’s configured rate and the parcel weight in the configured weight slabs, subject to the displayed maximum charge. The exact shipping quote is shown in the bag or checkout before payment. The table below is connected to the current store configuration; it is not a separate rate list maintained in this text.

Eligible free shipping is determined from merchandise after coupon discounts and before shipping is added. The live threshold and rate settings are shown below. If a PIN code is not serviceable, checkout will not provide a delivery quote for it.

## Order confirmation, packing and tracking

An order is confirmed after payment is verified. The fulfilment team then processes and packs the order. Once dispatched, available courier and tracking details can be viewed from [My Account → Orders](/account/orders). Order status may update as fulfilment progresses.

Processing and transit can be affected by service availability, public holidays, weather and other operational delays. If tracking is unavailable or an order is delayed, contact the store using the support details shown on this website.

## Cancellation and after-delivery requests

Cancellation depends on the order’s fulfilment status. The customer order screen accepts cancellation requests for review; an order cannot be cancelled through that request after dispatch or delivery. For eligible post-delivery requests, see the [Return & Exchange Policy](/returns).`,
    heroImage: null,
    seoTitle: 'Shipping & Delivery | Elavin Fashion Hub',
    seoDescription:
      'Understand India delivery coverage, PIN-code serviceability and how configured shipping rates, parcel weight and coupon-adjusted free-shipping eligibility work.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  returns: {
    id: 'default-cms-returns',
    slug: 'returns',
    title: 'Return & Exchange Policy',
    eyebrow: 'Returns, Exchanges & Product Concerns',
    description:
      'Eligible standard Return or Exchange requests must be initiated within 168 hours of delivery. Product concerns are reviewed through the available order or support process.',
    contentMarkdown: `## Standard eligibility window

The standard Return and Exchange request window is **7 days (168 hours) from the actual delivery timestamp** recorded for the order. Eligibility begins only when the order reaches Delivered; it is not counted from order placement, payment or dispatch. At exactly 168 hours after delivery, the standard window has expired.

For example, if an order is marked delivered at 3:00 pm on 10 June, the standard request window ends before 3:00 pm on 17 June. Requests are subject to review and the item-specific conditions below.

## How to request a return or exchange

Open [My Account → Orders](/account/orders), select the delivered order and use the request option available for that order. The current account workflow supports size-exchange requests and product-issue requests; if a standard return option is not shown for your order, contact customer support before sending an item. Do not dispatch a parcel until the team confirms the next steps.

## Size exchanges

The current in-account exchange workflow is for a different size of the same item, subject to eligibility, condition review and replacement stock. It does not promise a change of product or colour. Follow the instructions shown for your order and retain the original tags and packaging while the request is reviewed.

## Damaged, defective, wrong or misdescribed items

Report a damaged or defective item promptly through the issue-request option in your account or by contacting support. The standard verification process requires an **unedited, continuous unboxing video** that starts before opening the parcel, shows the sealed package and shipping label, records the opening without cuts, and shows the garment and the issue clearly. Include the order ID and supporting photographs when contacting the team.

For a wrong, incorrect or materially misdescribed item, provide the order ID and clear photographs so the concern can be checked. The unboxing evidence requirement applies to damaged or defective claims under the standard verification process; it does not replace consumer rights that apply under law.

## Review, shipping and refunds

The team reviews each request and confirms whether it can be handled, what return method applies, and whether any shipping cost applies before you send an item. Return pickup and shipping responsibility are not represented here as free or guaranteed because they depend on the reviewed case and current operational instructions.

A refund is not confirmed merely by submitting a request. Where a return and refund are approved, the payment team processes the refund through the supported payment workflow; status is subject to the payment provider and will be reflected in the order or refund status when available. No processing time is promised by this policy.

## Requests after the standard window

The standard 168-hour fit or preference request window does not remove rights or remedies that may apply to defective, deficient, incorrect, spurious or misdescribed goods under applicable consumer law. Contact support with the order details so the concern can be reviewed. For requests outside the standard window, use the support contact details published on this site.

For available order actions, visit [My Account → Orders](/account/orders). For delivery details, read the [Shipping & Delivery Policy](/shipping).`,
    heroImage: null,
    seoTitle: 'Return & Exchange Policy India | 7-Day Eligibility | Elavin Fashion Hub',
    seoDescription: 'Read the 168-hour delivered-order Return and Exchange request window, size-exchange process and evidence guidance for damaged product claims.',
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
    contentMarkdown: `## 1. Store and these terms

These terms apply to use of the Elavin Fashion Hub online store and orders placed through it. The store is operated under the brand name Elavin Fashion Hub. The legal entity name, registered address, GSTIN (if applicable) and jurisdiction details have not been verified for publication; no separate legal identity is represented here.

By using the store, you agree to these terms and the related [Shipping & Delivery](/shipping), [Return & Exchange](/returns) and [Privacy](/privacy) policies, subject to applicable consumer law.

## 2. Accounts and website use

Provide accurate account, contact and delivery information, protect your sign-in credentials and tell us if you suspect unauthorised account access. Do not misuse the website, interfere with its operation, submit unlawful content or attempt unauthorised access to accounts or systems.

## 3. Products, descriptions and availability

Product descriptions, sizes, fabric details, images and stock information are provided for the listed item. Colours may appear differently across displays and lighting. Check the product page, available size chart and garment information before ordering. Availability can change and an item may become unavailable before fulfilment is complete.

## 4. Prices, taxes and coupons

Prices are displayed in Indian Rupees. Product selling prices include applicable GST; the checkout shows the payable total and any applicable delivery charge. Coupons are subject to their displayed eligibility, validity and usage conditions and are applied through checkout. A displayed offer does not alter the product price or shipping rules outside its terms.

## 5. Orders and payments

Submitting checkout details is an order request. The order is confirmed after payment is verified and the order is accepted for fulfilment. Razorpay processes online payments; payment details are handled according to the [Privacy Policy](/privacy) and Razorpay’s own terms. Do not treat a browser redirect or payment initiation screen alone as confirmation. If payment is reported successful but the order status is unclear, contact support with the order reference.

If stock or another fulfilment issue prevents an accepted order from being completed, the team will contact the customer and handle any payment adjustment or refund through the supported workflow and applicable law. A refund is not promised before review and processing.

## 6. Dispatch, delivery and cancellation

Delivery availability and charges depend on PIN-code serviceability and the configured shipping quote shown before payment. Dispatch and tracking details are shown in the customer order area when available. A customer may submit a cancellation request before dispatch through the order screen; requests are reviewed against the order’s current fulfilment state. Orders cannot be cancelled through that workflow after dispatch or delivery. See [Shipping & Delivery](/shipping) for details.

## 7. Returns, exchanges and product concerns

Eligible standard Return or Exchange requests must be initiated within 168 hours of the actual Delivered timestamp, subject to review and the available order workflow. Size exchange is supported for a different size of the same item when eligible and stock is available. If a standard return option is not available in the account, contact support before sending an item. Damaged or defective claims require continuous, unedited unboxing video evidence under the standard verification process. These terms do not limit any statutory consumer rights. See the full [Return & Exchange Policy](/returns).

Approved refunds are processed through the supported payment workflow; request submission alone does not confirm approval, amount or completion time.

## 8. Intellectual property and service availability

Store text, images, branding and other materials are owned by or used with permission of their respective rights holders and may not be reused without authorisation. The website may be unavailable or interrupted for maintenance, network failures or circumstances outside our control. We will take reasonable operational steps to restore service; this does not exclude rights provided by law.

## 9. Questions, grievances and updates

Use the customer support contact details displayed on this site for order or policy questions. Applicable E-Commerce Rules require a designated Grievance Officer and prescribe acknowledgement and redress timelines, including acknowledgement within 48 hours and redress within one month. The officer’s name, designation and dedicated contact details require confirmation and are not invented in this copy; customer support is not represented as that officer. We may update these terms by publishing a revised version with an updated date. Applicable Indian law governs, subject to mandatory consumer protections and the jurisdiction rules that apply; no specific court jurisdiction is stated here because the registered business location has not been verified.`,
    heroImage: null,
    seoTitle: 'Terms & Conditions | Elavin Fashion Hub',
    seoDescription:
      'Review Elavin Fashion Hub online shopping terms for INR pricing, Razorpay payments, order fulfilment, cancellation requests and the 168-hour return and exchange window.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  privacy: {
    id: 'default-cms-privacy',
    slug: 'privacy',
    title: 'Privacy Policy',
    eyebrow: 'Data Handling',
    description:
      'Learn what account, address, shopping, order and payment-related information the store uses, how service providers support the site, and how to contact us about privacy.',
    contentMarkdown: `## 1. Scope and applicable law

This notice describes personal information handled through the Elavin Fashion Hub website and its account, shopping and order features. Indian data-protection and consumer laws may apply. The Digital Personal Data Protection Act, 2023 and the Digital Personal Data Protection Rules, 2025 have staged commencement dates; this notice does not represent that every provision is already in force. We will update our practices and notice as applicable provisions commence. This notice is not a substitute for legal advice.

## 2. Information handled

Depending on how you use the store, information may include:
- Account and profile details such as name, email address and mobile number.
- Delivery or billing address details and PIN code.
- Cart, wishlist and product selections.
- Order items, totals, fulfilment status, dispatch and delivery details.
- Payment identifiers and transaction status returned by Razorpay. Payment credentials are entered into the payment provider’s flow; the store does not ask customers to send card numbers or CVV through support.
- Return, exchange or cancellation request details, reasons, notes and any evidence provided through an available request or support channel.
- Messages or information you choose to send to the store by email, telephone or an external messaging service.
- Technical and authentication information needed to operate sign-in, sessions, security and service troubleshooting.

## 3. How information is used

Information is used to create and secure accounts, maintain customer shopping features, calculate and fulfil orders, communicate order status, verify payments, assess customer requests, respond to support enquiries, protect the service and meet applicable obligations.

## 4. Authentication, sessions and storage

The store uses Supabase Authentication and a PostgreSQL database. Row Level Security policies are used to restrict access to customer-owned records. Browser cookies or session storage may support authentication and the shopping experience. The application also uses Supabase Storage for supported private evidence-upload functionality. The current customer issue workflow may direct customers to send video evidence through WhatsApp; WhatsApp is an external service with its own privacy terms. Do not include unnecessary personal information in evidence.

## 5. Payment provider and other processors

Razorpay processes online payments and returns payment identifiers and status for order reconciliation. Supabase provides authentication, database and storage infrastructure. Website hosting is provided through the deployed hosting platform. These providers process information under their own terms and technical arrangements. We do not publish secret keys or payment credentials in this notice.

## 6. Sharing and disclosure

Information may be made available to service providers involved in hosting, authentication, payment processing, storage, communications or order fulfilment, and may be disclosed where required by law or necessary to protect rights and prevent misuse. The delivery information needed to fulfil an order may be shared with the relevant delivery service arranged for that order. We do not claim that no third party processes information.

## 7. Retention and security

Information is retained as needed for account operation, order and request history, payment reconciliation, security and applicable legal or accounting obligations. A verified fixed retention schedule is not currently available for this notice. The application uses authentication controls, database access policies and private storage configurations where applicable; no online service can promise absolute security.

## 8. Your choices and requests

You can review or update available profile and address details through My Account. To request account assistance, correction or deletion, contact the store using the support details published on this site and identify the relevant account or order. Requests may require verification and may be limited where information must be retained for an order, payment, security or legal obligation. This notice does not promise complete anonymity or unlimited deletion.

## 9. Children

The store is intended for adults making purchases for themselves or their household. Do not knowingly create an account or submit a child’s personal information without appropriate authority. If you believe a child’s information was submitted inappropriately, contact customer support.

## 10. Analytics, updates and contact

No dedicated third-party analytics SDK was identified in the reviewed storefront source. This is a source-code audit finding, not a guarantee about hosting or infrastructure logs. We may update this notice when services, practices or legal requirements change. For privacy questions, use the customer support details shown on this site. A designated statutory Grievance Officer and verified legal entity details must be confirmed before they can be stated here.`,
    heroImage: null,
    seoTitle: 'Privacy Policy | Elavin Fashion Hub',
    seoDescription:
      'Read how Elavin Fashion Hub handles account, delivery, order, payment and request information and how customers can contact the store about privacy.',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  'size-guide': {
    id: 'default-cms-size-guide',
    slug: 'size-guide',
    title: "Women's Size Guide",
    eyebrow: 'Fit & Measurements',
    description: 'Use the published Kurtis and Kurta Sets charts, then compare your measurements with the chart notes and product fit details.',
    contentMarkdown: `## Choose a size using the published chart

Start with the published category chart below and the fit notes on the individual product page. The chart values are maintained in the Admin Size Guides section; this guide does not replace or estimate those measurements.

## How to measure

### Bust

Stand naturally and wrap a flexible tape around the fullest part of the bust, keeping it level across the back. Keep the tape comfortably close without pulling it tight.

### Waist

Measure around your natural waist, generally the narrowest part of the torso. Keep the tape level and allow it to sit comfortably.

### Hips

With feet together, measure around the fullest part of the hips and seat. Keep the tape parallel to the floor.

### Shoulder and garment length

Where the selected chart or product provides shoulder or length measurements, compare those figures with a garment that fits you well. Do not assume every style uses identical shoulder, sleeve or length proportions.

## Body measurements and garment measurements

Check the chart description and product notes to see what the listed measurements represent. Body measurements describe the wearer; garment measurements describe the finished item and include design ease. Do not compare one directly with the other without accounting for that difference.

## Kurtis, Kurta Sets and silhouette

Choose the relevant published Kurtis or Kurta Sets chart. Straight styles generally follow a straighter outline; A-line styles widen toward the hem; Anarkali or flared styles have more volume through the lower body. These are silhouette descriptions, not guarantees of a particular fit. Product cut, fabric and construction can change how a size feels.

If your measurements fall between two sizes, review the product’s fit notes and the chart’s measurement type. Consider whether you prefer a closer or more relaxed fit; if uncertain, contact customer support with the product name and measurements before ordering.

## Size assistance

For help choosing between sizes, use the support contact details published on this site and include the product name and your measurements.`,
    heroImage: null,
    seoTitle: "Women's Size Guide India | Kurti & Kurta Set Size Chart | Elavin Fashion Hub",
    seoDescription: 'Compare the published Kurtis and Kurta Sets size charts and learn how to measure bust, waist, hips, shoulders and garment length.',
    isPublished: false,
    updatedAt: new Date().toISOString(),
  },
  'garment-care': {
    id: 'default-cms-garment-care',
    slug: 'garment-care',
    title: 'Fabric & Care Guide',
    eyebrow: 'Everyday Garment Care',
    description: 'Practical care guidance for the fabrics listed across Elavin Fashion Hub Kurtis and Kurta Sets.',
    contentMarkdown: `## Start with the garment label

Always follow the care label and the product-specific instructions first. Fabric names alone do not confirm fibre percentages, finishing, colourfastness or whether a garment can be machine washed. When a label is missing or unclear, contact support before using a treatment that could damage the garment.

## Care by fabric name

The catalog uses the fabric names below on some products. The feel, drape and required care can vary with construction, blend and finish; check each product listing and garment label.

### Pure Cotton

Cotton garments are commonly used for everyday Kurtis and sets. Their weight, surface and drape vary by weave and finish. Follow the label; where washing is permitted, use a mild detergent and avoid leaving the garment wet in a pile. Dry as directed and iron at the label’s recommended setting.

### Combed Cotton

This catalog label identifies a cotton fabric category, but does not state a product’s yarn specification or finish. Check the product and care label. If washing is permitted, use a gentle cycle or hand wash as directed, dry fully before storage and use the label’s ironing guidance.

### Cotton Cambric

Cotton Cambric is listed on selected garments; its exact weight and finish are product-specific. Follow the garment label for washing and drying. Use a suitable iron setting and avoid prolonged direct heat on prints or trims.

### Cotton / Modal

The name indicates a cotton/modal category on selected listings; exact proportions and construction are not inferred here. Follow the product care label. If it permits washing, use a gentle method, avoid wringing or prolonged soaking, and dry and iron as instructed.

### Cotton Viscose

Selected products use this catalog fabric name. Drape and care needs depend on the garment’s actual construction and proportions. Follow the label; where permitted, use a gentle wash, handle wet fabric carefully and avoid high heat unless the label allows it.

### Cotton Blend

“Cotton Blend” does not identify the other fibre or its percentage. Check the individual product details and label for the correct treatment. Use the gentlest care method permitted by the label and do not assume all blends can be washed or ironed alike.

### Georgette

Georgette is listed for selected products, but the name alone does not establish fibre content or finish. Check the label before washing. Avoid snagging, twisting or high heat; use only the listed wash or professional-care method and store the garment clean and dry.

## General garment care

- Read the care label before cleaning, drying or ironing.
- Separate light and dark colours where appropriate and follow any colour-care instructions.
- Avoid harsh detergents and unnecessary repeated washing.
- Do not leave wet garments folded or piled for an extended period.
- Dry and store garments only when clean and completely dry.
- Follow garment-specific instructions for embroidery, embellishments, prints and trims.
- Store folded garments in a clean, dry place and avoid crushing delicate details.`,
    heroImage: null,
    seoTitle: 'Women’s Kurti Fabric Guide & Kurta Set Care | Elavin Fashion Hub',
    seoDescription: 'Practical care guidance for cotton, cotton-modal, cambric, viscose, cotton-blend and georgette garments, with each product’s care label as the source of truth.',
    isPublished: false,
    updatedAt: new Date().toISOString(),
  },
};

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

  const pageBySlug = new Map((data || []).map((row) => {
    const page = mapCmsRow(row as Record<string, unknown>);
    return [page.slug, page] as const;
  }));
  for (const defaultPage of defaultsList) {
    if (!pageBySlug.has(defaultPage.slug)) pageBySlug.set(defaultPage.slug, defaultPage);
  }

  return {
    pages: Array.from(pageBySlug.values()).sort((a, b) => a.slug.localeCompare(b.slug)),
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

---
name: seo-optimization
description: >-
  Governs technical SEO, Next.js metadata generation, Open Graph tags, canonical URLs,
  Schema.org JSON-LD structured data, robots.txt, sitemaps, and search indexation control
  for ATELIER Women. Use when authoring pages, layouts, product schema, or auditing search visibility.
---

# Search Engine Optimization (SEO) Standards — ATELIER Women

This skill enforces Google Search Central compliance, semantic HTML markup, structured data accuracy, and strict indexation controls across ATELIER Women. Public luxury catalog pages must achieve maximum organic discoverability while private transactional routes remain strictly shielded from search engines.

---

## 1. Indexation & Robots Policy

| Route Group | Indexation Policy | Implementation Mechanism |
| :--- | :--- | :--- |
| **Homepage (`/`)** | `index, follow` | Static export with canonical URL |
| **Catalog PLP (`/products`)** | `index, follow` | Server Component `metadata` |
| **Categories (`/category/[slug]`)** | `index, follow` | Dynamic `generateMetadata()` |
| **Collections (`/collections/[slug]`)**| `index, follow` | Dynamic `generateMetadata()` |
| **Product PDP (`/products/[slug]`)** | `index, follow` | Dynamic `generateMetadata()` + JSON-LD |
| **Search Results (`/search?q=...`)** | `noindex, follow` | `robots: { index: false, follow: false }` |
| **Auth Pages (`/login`, `/register`)** | `noindex, nofollow` | Static layout `metadata.robots` |
| **Account Pages (`/account/*`)** | `noindex, nofollow` | Account layout `metadata.robots` |
| **Checkout Pages (`/checkout/*`)** | `noindex, nofollow` | Checkout layout `metadata.robots` |
| **Admin Portal (`/admin/*`)** | `noindex, nofollow` | Admin layout `metadata.robots` |

---

## 2. Dynamic Metadata Pattern (`generateMetadata`)

All dynamic catalog routes must implement Next.js `generateMetadata()`:

```typescript
import type { Metadata } from 'next';
import { getProductBySlugOrId } from '@/features/products';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlugOrId(slug);

  if (!product) {
    return { title: 'Product Not Found | ATELIER', robots: { index: false } };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://atelierwomen.com';
  const canonicalUrl = `${siteUrl}/products/${product.slug}`;

  return {
    title: `${product.name} | ATELIER Women`,
    description: product.description.slice(0, 160),
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${product.name} | ATELIER Women`,
      description: product.description.slice(0, 160),
      url: canonicalUrl,
      siteName: 'ATELIER Women',
      images: product.images.map((img) => ({ url: img, width: 1200, height: 1600, alt: product.name })),
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description: product.description.slice(0, 160),
      images: [product.images[0]],
    },
  };
}
```

---

## 3. Schema.org JSON-LD Structured Data

Public product pages must output valid, schema-compliant JSON-LD strictly matching visible content:

```tsx
export function ProductJsonLd({ product }: { product: CatalogProduct }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images,
    description: product.description,
    sku: product.id,
    brand: {
      '@type': 'Brand',
      name: 'ATELIER Women',
    },
    offers: {
      '@type': 'Offer',
      url: `https://atelierwomen.com/products/${product.slug}`,
      priceCurrency: 'INR',
      price: product.basePrice,
      availability:
        product.stockStatus === 'IN_STOCK'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
```

---

## 4. Semantic HTML & Content Hierarchy

1. **Exactly one `<h1>` per page**: The primary page or garment title.
2. **Sequential Heading Hierarchy**: Never skip from `<h1>` to `<h4>`; maintain `<h1>` → `<h2>` → `<h3>`.
3. **Descriptive Image Alt Text**: Always provide real contextual text (e.g., `alt="Zari Embroidered Chanderi Kurta Set on model"`). Never leave `alt=""` on product imagery.
4. **Internal Linking**: Use clean Next.js `<Link href="/category/dresses">` elements rather than JavaScript `onClick` navigation, ensuring search engine web-crawlers can discover links.

---

## 5. Prohibited Practices

- ❌ **NO fake reviews or ratings in JSON-LD**: Never inject fabricated `aggregateRating` schema.
- ❌ **NO indexing search or filter query parameters**: Prevent duplicate content penalties by excluding faceted query URLs from `sitemap.xml`.
- ❌ **NO missing alt text**: Every product image must have informative alt text.
- ❌ **NO exposing customer private data in metadata**: Never output user names or emails into `<meta>` tags.

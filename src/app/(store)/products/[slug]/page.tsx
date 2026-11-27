import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/shared';
import {
  getProductBySlugOrId,
  getRelatedProducts,
  ProductDetailInteractive,
  RelatedProducts,
  ProductReviewsSection,
} from '@/features/products';

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlugOrId(slug);

  if (!product) {
    return {
      title: 'Product Not Found',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: {
      title: `${product.name} | Elavin Fashion Hub`,
      description: product.description.slice(0, 160),
      images: product.images.map((img) => ({ url: img })),
    },
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;
  const { product, source } = await getProductBySlugOrId(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = await getRelatedProducts(
    product.id,
    product.categoryId,
    8
  );

  // Schema.org Structured Data
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images,
    description: product.description,
    brand: {
      '@type': 'Brand',
      name: 'Elavin Fashion Hub',
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: product.basePrice,
      availability:
        product.stockStatus === 'OUT_OF_STOCK'
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: '/' },
      { '@type': 'ListItem', position: 2, name: 'Catalog', item: '/products' },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.categoryName,
        item: `/category/${product.categoryId}`,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: product.name,
        item: `/products/${product.slug}`,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Catalog', href: '/products' },
            { label: product.categoryName, href: `/category/${product.categoryId}` },
            { label: product.name },
          ]}
          className="mb-8"
        />

        {/* Color-Synchronized Two Column Product Detail */}
        <ProductDetailInteractive product={product} source={source} />

        {/* Related Products Section */}
        <RelatedProducts
          products={relatedProducts}
          title="Harmonizing Silhouettes"
          subtitle="Explore coordinating garments from the same Elavin collection"
        />

        {/* Product Reviews & Client Testimonials Section */}
        <ProductReviewsSection
          productId={product.id}
          productName={product.name}
        />
      </div>
    </div>
  );
}

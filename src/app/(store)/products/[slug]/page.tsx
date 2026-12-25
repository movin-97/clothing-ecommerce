import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/shared';
import {
  ProductDetailInteractive,
  RelatedProducts,
} from '@/features/products';
import {
  getProductBySlugOrIdForRender,
  getRelatedProductsForRender,
} from '@/features/products/services/product-server-service';
import { getSiteUrl } from '@/lib/config/site-url';

export const dynamic = 'force-dynamic';

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlugOrIdForRender(slug);

  if (!product) {
    return {
      title: 'Product Not Found',
      robots: { index: false, follow: false },
    };
  }

  const productPath = `/products/${encodeURIComponent(product.slug)}`;
  const productUrl = new URL(productPath, getSiteUrl()).toString();
  const productDescription = product.description.slice(0, 160);
  const shareImage = product.images[0];

  return {
    title: product.name,
    description: productDescription,
    alternates: { canonical: productUrl },
    openGraph: {
      type: 'website',
      url: productUrl,
      siteName: 'Elavin Fashion Hub',
      title: `${product.name} | Elavin Fashion Hub`,
      description: productDescription,
      images: product.images.map((img) => ({ url: img, alt: product.name })),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.name} | Elavin Fashion Hub`,
      description: productDescription,
      ...(shareImage ? { images: [shareImage] } : {}),
    },
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;
  const { product, source } = await getProductBySlugOrIdForRender(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = await getRelatedProductsForRender(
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
            { label: product.categoryName, href: `/category/${product.categoryId}` }
          ]}
          className="mb-8"
        />

        {/* Color-Synchronized Two Column Product Detail */}
        <ProductDetailInteractive product={product} source={source} />

        {/* Related Products Section */}
        <RelatedProducts
          products={relatedProducts}
          productId={product.id}
          categoryId={product.categoryId}
          title="Harmonizing Silhouettes"
          subtitle="Explore coordinating garments from the same Elavin collection"
        />
      </div>
    </div>
  );
}

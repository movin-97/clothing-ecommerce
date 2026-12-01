import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getCollectionBySlug,
  getStorefrontProductPage,
} from '@/features/products';
import { CollectionClientView } from './CollectionClientView';

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const collection = await getCollectionBySlug(slug);

  if (!collection) {
    return {
      title: 'Collection Not Found',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: collection.title,
    description: collection.editorialNarrative,
    openGraph: {
      title: `${collection.title} | Elavin Fashion Hub`,
      description: collection.editorialNarrative,
      images: [{ url: collection.bannerImage }],
    },
  };
}

export default async function CollectionDetailPage({
  params,
}: CollectionPageProps) {
  const { slug } = await params;
  const collection = await getCollectionBySlug(slug);

  if (!collection) {
    notFound();
  }

  const result = await getStorefrontProductPage({}, { page: 1, collectionSlug: slug });

  return (
    <CollectionClientView
      collection={collection}
      initialProducts={result.products}
      initialTotalCount={result.totalCount}
      initialPageCount={result.pageCount}
    />
  );
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/shared';
import { EmptyCollectionState } from '@/components/storefront/common/EmptyCollectionState';
import {
  getCollectionBySlugForRender,
  getStorefrontProductPageForRender,
} from '@/features/products/services/product-server-service';
import { CollectionClientView } from './CollectionClientView';

export const dynamic = 'force-dynamic';

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

const HEADER_COLLECTION_LABELS: Record<string, string> = {
  kurtis: 'Kurtis',
  'kurta-sets': 'Kurta Sets',
  'kurti-sets': 'Kurta Sets',
};

function normalizeSlug(raw: string): string {
  const cleaned = decodeURIComponent(raw).trim().toLowerCase();
  if (cleaned === 'kurta-set' || cleaned === 'kurti-set' || cleaned === 'kurti-sets') {
    return 'kurta-sets';
  }
  return cleaned;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const normalizedSlug = normalizeSlug(slug);
  const collection = await getCollectionBySlugForRender(normalizedSlug);

  if (!collection) {
    const headerLabel = HEADER_COLLECTION_LABELS[normalizedSlug];
    if (headerLabel) {
      return {
        title: `${headerLabel} | Elavin Fashion Hub`,
        description: `Explore the ${headerLabel} collection at Elavin Fashion Hub.`,
      };
    }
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
      ...(collection.bannerImage ? { images: [{ url: collection.bannerImage }] } : {}),
    },
  };
}

export default async function CollectionDetailPage({
  params,
}: CollectionPageProps) {
  const { slug } = await params;
  const normalizedSlug = normalizeSlug(slug);
  const collection = await getCollectionBySlugForRender(normalizedSlug);

  if (!collection) {
    const headerLabel = HEADER_COLLECTION_LABELS[normalizedSlug];
    if (!headerLabel) {
      notFound();
    }

    return (
      <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Collections', href: '/collections' },
              { label: headerLabel },
            ]}
          />

          <header className="border-b border-[#E8E5DF] pb-6 space-y-2">
            <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
              Collection
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
              {headerLabel}
            </h1>
          </header>

          <EmptyCollectionState
            label={headerLabel}
            secondaryHref="/categories"
            secondaryLabel="Browse Categories"
          />
        </div>
      </div>
    );
  }

  const result = await getStorefrontProductPageForRender({}, { page: 1, collectionSlug: normalizedSlug });

  return (
    <CollectionClientView
      collection={collection}
      initialProducts={result.products}
      initialTotalCount={result.totalCount}
      initialPageCount={result.pageCount}
    />
  );
}

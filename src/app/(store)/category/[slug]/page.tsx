import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/shared';
import { EmptyCollectionState } from '@/components/storefront/common/EmptyCollectionState';
import { type ProductCategorySlug } from '@/features/products';
import {
  getCategoryBySlugForRender,
  getStorefrontProductPageForRender,
  getVarietiesByCategoryForRender,
} from '@/features/products/services/product-server-service';
import { CategoryClientView } from './CategoryClientView';

export const dynamic = 'force-dynamic';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variety?: string }>;
}

const HEADER_CATEGORY_LABELS: Record<string, string> = {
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
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const normalizedSlug = normalizeSlug(slug);
  const category = await getCategoryBySlugForRender(normalizedSlug);

  if (!category) {
    const headerLabel = HEADER_CATEGORY_LABELS[normalizedSlug];
    if (headerLabel) {
      return {
        title: `${headerLabel} | Elavin Fashion Hub`,
        description: `Explore the ${headerLabel} collection at Elavin Fashion Hub.`,
      };
    }
    return {
      title: 'Category Not Found',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: category.name,
    description: category.description,
    openGraph: {
      title: `${category.name} | Elavin Fashion Hub`,
      description: category.description,
      ...(category.heroImage ? { images: [{ url: category.heroImage }] } : {}),
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const [{ slug }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const normalizedSlug = normalizeSlug(slug);
  const category = await getCategoryBySlugForRender(normalizedSlug);

  if (!category) {
    const headerLabel = HEADER_CATEGORY_LABELS[normalizedSlug];
    if (!headerLabel) {
      notFound();
    }

    return (
      <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Categories', href: '/categories' },
              { label: headerLabel },
            ]}
          />

          <header className="border-b border-[#E8E5DF] pb-6 space-y-2">
            <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
              Category
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
              {headerLabel}
            </h1>
          </header>

          <EmptyCollectionState label={headerLabel} />
        </div>
      </div>
    );
  }

  const initialVariety = resolvedSearchParams.variety?.trim() || '';
  const [result, varieties] = await Promise.all([
    getStorefrontProductPageForRender(
      {
        categories: [normalizedSlug as ProductCategorySlug],
        ...(initialVariety ? { varieties: [initialVariety] } : {}),
      },
      { page: 1 }
    ),
    getVarietiesByCategoryForRender(normalizedSlug),
  ]);

  return (
    <CategoryClientView
      key={`${normalizedSlug}-${initialVariety}`}
      category={category}
      varieties={varieties}
      allCategoryProducts={result.products}
      initialProducts={result.products}
      initialTotalCount={result.totalCount}
      initialPageCount={result.pageCount}
      initialVariety={initialVariety}
    />
  );
}

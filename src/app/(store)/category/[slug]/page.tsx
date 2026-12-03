import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  type ProductCategorySlug,
} from '@/features/products';
import {
  getCategoryBySlugForRender,
  getStorefrontProductPageForRender,
  getVarietiesByCategoryForRender,
} from '@/features/products/services/product-server-service';
import { CategoryClientView } from './CategoryClientView';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variety?: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlugForRender(slug);

  if (!category) {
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
      images: [{ url: category.heroImage }],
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
  const category = await getCategoryBySlugForRender(slug);

  if (!category) {
    notFound();
  }

  const initialVariety = resolvedSearchParams.variety?.trim() || '';
  const [result, varieties] = await Promise.all([
    getStorefrontProductPageForRender({ categories: [slug as ProductCategorySlug], ...(initialVariety ? { varieties: [initialVariety] } : {}) }, { page: 1 }),
    getVarietiesByCategoryForRender(slug),
  ]);

  return (
    <CategoryClientView
      key={`${slug}-${initialVariety}`}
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

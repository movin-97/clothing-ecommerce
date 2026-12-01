import type { Metadata } from 'next';
import { getStorefrontProductPage } from '@/features/products';
import { AllProductsClientView } from './AllProductsClientView';

export const metadata: Metadata = {
  title: 'All Products | Elavin Fashion Hub',
  description:
    'Discover our full portfolio of women\'s luxury garments. Contemporary silhouettes, handcrafted Chanderi sets, pleated silks, and tailored essentials.',
  openGraph: {
    title: 'All Products | Elavin Fashion Hub',
    description:
      'Curated collection of handcrafted women\'s luxury wear. Designed for longevity and quiet elegance.',
  },
};

export default async function AllProductsPage() {
  const result = await getStorefrontProductPage({}, { page: 1 });

  return <AllProductsClientView initialProducts={result.products} initialTotalCount={result.totalCount} initialPageCount={result.pageCount} />;
}

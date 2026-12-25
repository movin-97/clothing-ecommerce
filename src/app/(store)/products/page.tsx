import type { Metadata } from 'next';
import { getStorefrontProductPageForRender } from '@/features/products/services/product-server-service';
import { AllProductsClientView } from './AllProductsClientView';

export const dynamic = 'force-dynamic';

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
  const result = await getStorefrontProductPageForRender({}, { page: 1 });

  return <AllProductsClientView initialProducts={result.products} initialTotalCount={result.totalCount} initialPageCount={result.pageCount} />;
}

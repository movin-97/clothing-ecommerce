import type { Metadata } from 'next';
import { getStorefrontProductPageForRender } from '@/features/products/services/product-server-service';
import { NewArrivalsClientView } from './NewArrivalsClientView';

export const metadata: Metadata = {
  title: 'New Arrivals | Elavin Fashion Hub',
  description:
    'Explore the latest women\'s fashion arrivals from Elavin Fashion Hub. Pure silk kurtas, tailored separates, and evening gowns crafted with artisan precision.',
  openGraph: {
    title: 'New Arrivals | Elavin Fashion Hub',
    description:
      'The newest silhouettes and seasonal curations, handcrafted with natural fibers and refined restraint.',
  },
};

export default async function NewArrivalsPage() {
  const result = await getStorefrontProductPageForRender({}, { page: 1, newArrivals: true });

  return <NewArrivalsClientView initialProducts={result.products} initialTotalCount={result.totalCount} initialPageCount={result.pageCount} />;
}

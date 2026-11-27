import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/shared';
import { WishlistClientView } from '../account/wishlist/WishlistClientView';

export const metadata: Metadata = {
  title: 'Saved Wishlist | Elavin Fashion Hub',
  description: 'Your saved Kurtis and Kurti Sets at Elavin Fashion Hub.',
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Saved Wishlist' },
          ]}
        />
        <WishlistClientView />
      </div>
    </div>
  );
}

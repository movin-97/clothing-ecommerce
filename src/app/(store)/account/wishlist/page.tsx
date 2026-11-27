import type { Metadata } from 'next';
import { WishlistClientView } from './WishlistClientView';

export const metadata: Metadata = {
  title: 'My Wishlist | Client Salon',
  description: 'View and manage your saved luxury curations and favorite silhouettes.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function WishlistPage() {
  return <WishlistClientView />;
}

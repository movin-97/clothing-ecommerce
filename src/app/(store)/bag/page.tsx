import type { Metadata } from 'next';
import { BagClientView } from './BagClientView';

export const metadata: Metadata = {
  title: 'Shopping Bag | Elavin Fashion Hub',
  description: 'Review your selected luxury garments, quantities, and complimentary shipping.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function BagPage() {
  return <BagClientView />;
}

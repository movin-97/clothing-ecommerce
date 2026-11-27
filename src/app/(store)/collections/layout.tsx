import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Lookbook & Seasonal Collections',
  description:
    'Explore the seasonal lookbooks and curated capsules of Elavin Fashion Hub. Featuring The Festive Silk Archive, The Ivory & Noir Edit, and Summer Linen & Resort.',
  openGraph: {
    title: 'Collections | Elavin Fashion Hub',
    description:
      'Curated seasonal lookbooks exploring textile art, silhouette restraint, and ceremonial elegance.',
  },
};

export default function CollectionsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

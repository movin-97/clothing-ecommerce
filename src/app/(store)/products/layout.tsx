import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'All Products',
  description:
    'Discover the complete Elavin Fashion Hub collection of Kurtis and Kurti Sets crafted in pure cotton, cotton modal, cambric, viscose, and lightweight georgette.',
  openGraph: {
    title: 'All Products | Elavin Fashion Hub',
    description:
      'Explore everyday Kurtis and festive Kurti Sets crafted in breathable natural fabrics at Elavin Fashion Hub.',
  },
};

export default function ProductsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

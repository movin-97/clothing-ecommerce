import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Search Catalog',
  description: 'Search for luxury dresses, handloom kurtas, linen blouses, and tailored trousers.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function SearchLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

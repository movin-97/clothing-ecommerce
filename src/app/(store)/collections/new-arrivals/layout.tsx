import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'New Arrivals',
  description:
    'Explore the newest additions to Elavin Fashion Hub. Fresh releases in handloom Chanderi sets, fluid eveningwear, and pure linen silhouettes.',
  openGraph: {
    title: 'New Arrivals | Elavin Fashion Hub',
    description:
      'Explore the newest seasonal releases in handloom silks, sculpted eveningwear, and refined tailoring.',
  },
};

export default function NewArrivalsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

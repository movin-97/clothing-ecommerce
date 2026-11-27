import type { Metadata } from 'next';
import OrderConfirmationClientView from './OrderConfirmationClientView';

export const metadata: Metadata = {
  title: 'Order Confirmation | Elavin Fashion Hub',
  description: 'Your Elavin Fashion Hub order confirmation.',
  robots: { index: false, follow: false },
};

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  // params must be awaited in Next.js 16 App Router
  await params;
  return <OrderConfirmationClientView />;
}

import type { Metadata } from 'next';
import CheckoutClientView from './CheckoutClientView';

export const metadata: Metadata = {
  title: 'Secure Checkout | Elavin Fashion Hub',
  description: 'Complete your purchase securely with Razorpay.',
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return <CheckoutClientView />;
}

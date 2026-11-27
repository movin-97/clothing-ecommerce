import { redirect } from 'next/navigation';

export default function CheckoutFailedPage() {
  // If payment fails or user cancels, return to checkout page with preserved cart
  redirect('/checkout');
}

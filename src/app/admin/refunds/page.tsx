import { redirect } from 'next/navigation';

/**
 * Legacy Customer Refunds page consolidated into /admin/orders/[id]?tab=payments
 * and /admin/payments. Redirects safely to prevent broken bookmarks.
 */
export default function LegacyAdminRefundsRedirect() {
  redirect('/admin/orders');
}

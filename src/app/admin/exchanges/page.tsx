import { redirect } from 'next/navigation';

/**
 * Legacy Size Exchanges page consolidated into /admin/orders/[id]?tab=requests.
 * Redirects safely to prevent broken bookmarks.
 */
export default function LegacyAdminExchangesRedirect() {
  redirect('/admin/orders');
}

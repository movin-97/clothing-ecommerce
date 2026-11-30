import { redirect } from 'next/navigation';

/**
 * Legacy Returns Desk page consolidated into /admin/orders/[id]?tab=requests.
 * Redirects safely to prevent broken bookmarks.
 */
export default function LegacyAdminReturnsRedirect() {
  redirect('/admin/orders');
}

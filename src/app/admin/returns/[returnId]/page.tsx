import { redirect } from 'next/navigation';

/**
 * Legacy Return Detail page consolidated into /admin/orders/[id]?tab=requests.
 * Redirects safely to /admin/orders to prevent broken bookmarks.
 */
export default function LegacyAdminReturnDetailRedirect() {
  redirect('/admin/orders');
}

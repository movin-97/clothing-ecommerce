import { redirect } from 'next/navigation';

export default function AdminNewCouponRedirectPage() {
  redirect('/admin/marketing/coupons/new');
}

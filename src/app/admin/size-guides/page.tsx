import { redirect } from 'next/navigation';

export default function AdminSizeGuidesRedirectPage() {
  redirect('/admin/cms?section=size-guides');
}

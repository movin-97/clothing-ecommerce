import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import ResetPasswordClient from './ResetPasswordClient';
import { RECOVERY_COOKIE_NAME } from '@/lib/config/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Reset Password – Elavin Fashion Hub',
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  const cookieStore = await cookies();
  const hasRecoveryCookie = cookieStore.get(RECOVERY_COOKIE_NAME)?.value === '1';

  return <ResetPasswordClient hasRecoveryCookie={hasRecoveryCookie} />;
}

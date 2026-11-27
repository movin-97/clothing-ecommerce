import type { Metadata } from 'next';
import { AccountShell } from './AccountShell';

export const metadata: Metadata = {
  title: 'Client Salon & Account',
  description: 'Manage your private customer profile, orders, addresses, and bespoke preferences.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AccountLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AccountShell>{children}</AccountShell>;
}

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Recover Account',
  description: 'Reset your Elavin account password securely.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ForgotPasswordLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

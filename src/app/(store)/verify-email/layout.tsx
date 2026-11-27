import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verify Your Email',
  description: 'Verify your email address to complete your Elavin Fashion Hub membership registration.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function VerifyEmailLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}

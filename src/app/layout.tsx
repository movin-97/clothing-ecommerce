import type { Metadata } from 'next';
import { Lora, Plus_Jakarta_Sans, Inter } from 'next/font/google';
import { Toaster } from '@/components/shared/feedback/Toaster';
import { AuthProvider } from '@/features/authentication';
import { BusinessSettingsProvider } from '@/features/store-settings';
import { getPublicBusinessSettings } from '@/features/store-settings/server';
import './globals.css';

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-serif',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-admin',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicBusinessSettings();
  const brand = settings.storeName.trim();
  return {
    title: brand
      ? {
          default: `${brand} | Contemporary Women's Fashion`,
          template: `%s | ${brand}`,
        }
      : {
          default: "Contemporary Women's Fashion",
          template: '%s',
        },
    description:
      settings.tagline.trim() ||
      'Contemporary women’s luxury fashion platform crafted for modern elegance across India.',
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const businessSettings = await getPublicBusinessSettings();

  return (
    <html lang="en" className={`${lora.variable} ${sans.variable} ${inter.variable} border-0 rounded-none outline-none shadow-none`}>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#FBFBF9] font-sans text-[#141413] antialiased border-0 rounded-none outline-none shadow-none"
      >
        <BusinessSettingsProvider initialSettings={businessSettings}>
          <AuthProvider>
            {children}
            <Toaster />
          </AuthProvider>
        </BusinessSettingsProvider>
      </body>
    </html>
  );
}

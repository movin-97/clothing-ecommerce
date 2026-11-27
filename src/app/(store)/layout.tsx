import { AnnouncementBar } from '@/components/storefront/layout/AnnouncementBar';
import { Header } from '@/components/storefront/layout/Header';
import { Footer } from '@/components/storefront/layout/Footer';
import { StorefrontProviders } from '@/components/storefront/layout/StorefrontProviders';

export default function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <StorefrontProviders>
      <div className="flex min-h-screen w-full flex-col bg-[#FBFBF9] text-[#141413] antialiased overflow-x-clip">
        <AnnouncementBar />
        <Header />
        <main className="flex-1 w-full">{children}</main>
        <Footer />
      </div>
    </StorefrontProviders>
  );
}

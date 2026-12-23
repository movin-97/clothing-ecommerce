import type { Metadata } from 'next';
import { getPublicBusinessSettings } from '@/features/store-settings/server';
import { MaintenanceClientView } from './MaintenanceClientView';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicBusinessSettings();
  const brand = settings.storeName.trim();
  return {
    title: brand ? `Under Maintenance | ${brand}` : 'Under Maintenance',
    description:
      "We're currently making improvements to give you a better shopping experience. Our store will be back online soon.",
    robots: { index: false, follow: false },
  };
}

export default async function MaintenancePage() {
  const settings = await getPublicBusinessSettings();

  return (
    <MaintenanceClientView
      storeName={settings.storeName}
      logoUrl={settings.logoUrl}
      supportEmail={settings.supportEmail}
    />
  );
}

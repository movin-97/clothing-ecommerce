import { BrandedLoader } from '@/components/shared/feedback/BrandedLoader';

export default function RootLoading() {
  return <BrandedLoader delayMs={150} label="Loading storefront" />;
}

// ==============================================================================
// ELAVIN FASHION HUB — Public Storefront & Admin Business Settings Contract
// ==============================================================================

export interface PublicBusinessSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  supportEmail: string;
  supportPhone: string;
  whatsappSupportNumber: string;
  address: string;
  operatingHours: string;
  currency: 'INR';
  timezone: string;
  maintenanceMode: boolean;
  dpoName: string;
  dpoEmail: string;
  freeShippingThreshold: number;
  maxShippingCap: number;
  weightSlabGrams: number;
  returnWindowDays: number;
  defaultGstRate: number;
  pricesIncludeTax: boolean;
  globalPriceAdjustmentPercent: number;
  promoBarEnabled: boolean;
  promoBarMessage: string;
  promoBarCtaLabel: string;
  promoBarCtaUrl: string;
  promoBarBgColor: string;
  promoBarTextColor: string;
}

export const DEFAULT_PUBLIC_BUSINESS_SETTINGS: PublicBusinessSettings = {
  storeName: 'Elavin Fashion Hub',
  tagline: 'Refined Women’s Couture & Contemporary Silhouettes',
  logoUrl: '',
  supportEmail: 'concierge@elavinfashionhub.com',
  supportPhone: '+91 22 6900 4800',
  whatsappSupportNumber: '',
  address: 'Elavin House, 42 Altamount Road, Cumballa Hill, Mumbai, MH 400026, India',
  operatingHours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  maintenanceMode: false,
  dpoName: 'Priya V. Sharma, Head of Governance',
  dpoEmail: 'privacy@elavinfashionhub.com',
  freeShippingThreshold: 1500,
  maxShippingCap: 250,
  weightSlabGrams: 500,
  returnWindowDays: 7,
  defaultGstRate: 0.12,
  pricesIncludeTax: true,
  globalPriceAdjustmentPercent: 0,
  promoBarEnabled: false,
  promoBarMessage: '',
  promoBarCtaLabel: '',
  promoBarCtaUrl: '',
  promoBarBgColor: '#141413',
  promoBarTextColor: '#FBFBF9',
};

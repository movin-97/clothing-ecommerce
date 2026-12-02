import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';
import { getCmsPageMetadata } from '@/features/cms/services/cms-server-service';
import {
  getPublicShippingPolicySettings,
  getPublicShippingStateRates,
} from '@/features/store-settings/server';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata('shipping', '/shipping');
}

export default async function ShippingPolicyPage() {
  const [settings, rates] = await Promise.all([
    getPublicShippingPolicySettings(),
    getPublicShippingStateRates(),
  ]);
  const enabledRates = rates.filter((rate) => rate.isEnabled);

  return (
    <CmsPageRenderer slug="shipping" breadcrumbLabel="Shipping & Delivery">
      <section aria-label="Current shipping configuration" className="space-y-5">
        {settings ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="border border-[#E8E5DF] bg-white p-4">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[#9E8975]">Free shipping threshold</span>
              <p className="mt-1 font-serif text-2xl text-[#141413]">₹{settings.freeShippingThreshold.toLocaleString('en-IN')}+</p>
              <p className="mt-1 text-[11px] text-[#706E6B]">After coupon discounts, before shipping</p>
            </div>
            <div className="border border-[#E8E5DF] bg-white p-4">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[#9E8975]">Weight slab</span>
              <p className="mt-1 font-serif text-2xl text-[#141413]">{settings.weightSlabGrams}g</p>
              <p className="mt-1 text-[11px] text-[#706E6B]">Configured basis for destination rates</p>
            </div>
            <div className="border border-[#E8E5DF] bg-white p-4">
              <span className="text-[10px] font-medium uppercase tracking-wider text-[#9E8975]">Maximum shipping charge</span>
              <p className="mt-1 font-serif text-2xl text-[#141413]">₹{settings.maxShippingCap.toLocaleString('en-IN')}</p>
              <p className="mt-1 text-[11px] text-[#706E6B]">Configured cap across active destinations</p>
            </div>
          </div>
        ) : (
          <p className="border border-[#E8E5DF] bg-white p-4 text-sm text-[#706E6B]" role="status">
            Current shipping settings are temporarily unavailable. The checkout quote is the source for your order’s delivery charge.
          </p>
        )}

        <div className="border border-[#E8E5DF] bg-white">
          <div className="border-b border-[#E8E5DF] bg-[#F4F1EA]/60 px-4 py-3">
            <h2 className="font-serif text-lg text-[#141413]">Configured State and Union Territory rates</h2>
            <p className="mt-1 text-xs text-[#706E6B]">
              {settings ? `Per configured ${settings.weightSlabGrams}g weight slab.` : 'Rates are read from the active store configuration.'}
            </p>
          </div>
          {enabledRates.length > 0 ? (
            <div className="max-h-96 overflow-x-auto overflow-y-auto">
              <table className="w-full min-w-[34rem] border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-[#E8E5DF] bg-[#FBFBF9] text-[10px] uppercase tracking-wider text-[#55534E]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">State / Union Territory</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Type</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">Rate per slab (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF]">
                  {enabledRates.map((rate) => (
                    <tr key={rate.stateCode} className="hover:bg-[#FBFBF9]">
                      <th scope="row" className="px-4 py-2 text-left font-medium text-[#141413]">{rate.stateName}</th>
                      <td className="px-4 py-2 text-[#706E6B]">{rate.isUt ? 'Union Territory' : 'State'}</td>
                      <td className="px-4 py-2 text-right font-medium tabular-nums text-[#141413]">₹{rate.ratePerSlab.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-4 text-sm text-[#706E6B]" role="status">
              Configured destination rates are temporarily unavailable. Check serviceability and the exact charge in checkout before placing an order.
            </p>
          )}
        </div>
      </section>
    </CmsPageRenderer>
  );
}

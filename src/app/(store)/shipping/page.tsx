'use client';

import React, { useEffect, useState } from 'react';
import { CmsPageRenderer } from '@/features/cms';
import { useBusinessSettings } from '@/features/store-settings';
import { fetchShippingStateRates } from '@/features/admin/services/admin-settings-service';
import type { IndiaStateShippingRate } from '@/lib/shipping/india-shipping';
import { INDIA_STATES_AND_UTS } from '@/lib/shipping/india-shipping';

export default function ShippingPolicyPage() {
  const { freeShippingThreshold, maxShippingCap, weightSlabGrams } = useBusinessSettings();
  const [rates, setRates] = useState<IndiaStateShippingRate[]>(INDIA_STATES_AND_UTS);

  useEffect(() => {
    let active = true;
    fetchShippingStateRates()
      .then((res) => {
        if (active && res.length > 0) setRates(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const enabledRates = rates.filter((r) => r.isEnabled);

  return (
    <CmsPageRenderer slug="shipping" breadcrumbLabel="Shipping & Delivery">
      {/* Live Configured Shipping Rules Summary */}
      <div className="mb-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 border border-[#E8E5DF] bg-white">
          <span className="text-[10px] uppercase tracking-wider text-[#9E8975] font-medium">
            Free Shipping Threshold
          </span>
          <p className="mt-1 font-serif text-2xl text-[#141413]">
            ₹{(freeShippingThreshold || 1500).toLocaleString('en-IN')}+
          </p>
          <p className="text-[11px] text-[#706E6B] mt-1">
            After coupon discounts, before shipping
          </p>
        </div>

        <div className="p-4 border border-[#E8E5DF] bg-white">
          <span className="text-[10px] uppercase tracking-wider text-[#9E8975] font-medium">
            Base Weight Slab
          </span>
          <p className="mt-1 font-serif text-2xl text-[#141413]">
            {weightSlabGrams || 500}g
          </p>
          <p className="text-[11px] text-[#706E6B] mt-1">
            State/UT rate applied per weight slab
          </p>
        </div>

        <div className="p-4 border border-[#E8E5DF] bg-white">
          <span className="text-[10px] uppercase tracking-wider text-[#9E8975] font-medium">
            Maximum Shipping Cap
          </span>
          <p className="mt-1 font-serif text-2xl text-[#141413]">
            ₹{(maxShippingCap || 250).toLocaleString('en-IN')}
          </p>
          <p className="text-[11px] text-[#706E6B] mt-1">
            Capped across {enabledRates.length} active States &amp; UTs
          </p>
        </div>
      </div>

      {/* State & UT Rate Schedule */}
      <div className="mb-10 border border-[#E8E5DF] bg-white">
        <div className="px-4 py-3 border-b border-[#E8E5DF] bg-[#F4F1EA]/60">
          <h2 className="font-serif text-lg text-[#141413]">
            Configured State &amp; Union Territory Rates (Per {weightSlabGrams || 500}g Slab)
          </h2>
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#FBFBF9] border-b border-[#E8E5DF] sticky top-0 text-[10px] uppercase tracking-wider text-[#55534E]">
              <tr>
                <th className="py-2.5 px-4 font-semibold">State / Union Territory</th>
                <th className="py-2.5 px-4 font-semibold">Type</th>
                <th className="py-2.5 px-4 font-semibold text-right">Rate / {weightSlabGrams || 500}g</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF]">
              {enabledRates.map((st) => (
                <tr key={st.stateCode} className="hover:bg-[#FBFBF9]">
                  <td className="py-2 px-4 font-medium text-[#141413]">{st.stateName}</td>
                  <td className="py-2 px-4 text-[#706E6B]">{st.isUt ? 'Union Territory' : 'State'}</td>
                  <td className="py-2 px-4 text-right tabular-nums font-medium text-[#141413]">
                    ₹{st.ratePerSlab}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </CmsPageRenderer>
  );
}

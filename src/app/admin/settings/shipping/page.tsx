'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Settings: State-Wise & Pincode Shipping Rules
// ==============================================================================

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Truck,
  Clock,
  Building,
  Save,
  Plus,
  Trash2,
  MapPin,
  Search,
} from 'lucide-react';
import { AdminPageHeader, ErrorState, InlineAlert } from '@/components/admin';
import { Button, Input, Textarea, Spinner, toast } from '@/components/shared';
import {
  PermissionGuard,
  SettingsSubnav,
  fetchStoreSettings,
  updateStoreSettings,
  fetchShippingStateRates,
  updateShippingStateRates,
  DEFAULT_SHIPPING_SETTINGS,
  type ShippingSettings,
} from '@/features/admin';
import {
  INDIA_STATES_AND_UTS,
  type IndiaStateShippingRate,
} from '@/lib/shipping/india-shipping';

export default function AdminShippingSettingsPage() {
  const [settings, setSettings] = useState<ShippingSettings>(DEFAULT_SHIPPING_SETTINGS);
  const [stateRates, setStateRates] = useState<IndiaStateShippingRate[]>(INDIA_STATES_AND_UTS);
  const [stateSearch, setStateSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'STATE' | 'UT'>('ALL');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSavingStates, setIsSavingStates] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [newCourier, setNewCourier] = useState<string>('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [shippingCfg, rates] = await Promise.all([
        fetchStoreSettings<ShippingSettings>('shipping'),
        fetchShippingStateRates(),
      ]);
      setSettings({
        ...DEFAULT_SHIPPING_SETTINGS,
        ...shippingCfg,
        freeShippingThreshold:
          typeof shippingCfg.freeShippingThreshold === 'number' &&
          shippingCfg.freeShippingThreshold > 0
            ? shippingCfg.freeShippingThreshold
            : 1500,
        maxShippingCap: shippingCfg.maxShippingCap ?? 250,
        weightSlabGrams: shippingCfg.weightSlabGrams ?? 500,
      });
      setStateRates(rates);
      setError(null);
    } catch (err) {
      console.error('[ShippingSettingsPage] Load error:', err);
      setError('Unable to load shipping rules from database.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchStoreSettings<ShippingSettings>('shipping'),
      fetchShippingStateRates(),
    ])
      .then(([shippingCfg, rates]) => {
        if (!isMounted) return;
        setSettings({
          ...DEFAULT_SHIPPING_SETTINGS,
          ...shippingCfg,
          freeShippingThreshold:
            typeof shippingCfg.freeShippingThreshold === 'number' &&
            shippingCfg.freeShippingThreshold > 0
              ? shippingCfg.freeShippingThreshold
              : 1500,
          maxShippingCap: shippingCfg.maxShippingCap ?? 250,
          weightSlabGrams: shippingCfg.weightSlabGrams ?? 500,
        });
        setStateRates(rates);
        setError(null);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[ShippingSettingsPage] Load error:', err);
        setError('Unable to load shipping rules from database.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleFieldChange = (field: keyof ShippingSettings, value: unknown) => {
    setSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSuccessMessage(null);
  };

  const handleAddCourier = () => {
    if (!newCourier.trim()) return;
    setSettings((prev) => ({
      ...prev,
      courierPartners: [...(prev.courierPartners || []), newCourier.trim()],
    }));
    setNewCourier('');
  };

  const handleRemoveCourier = (index: number) => {
    setSettings((prev) => ({
      ...prev,
      courierPartners: (prev.courierPartners || []).filter((_, i) => i !== index),
    }));
  };

  const handleRateChange = (stateCode: string, ratePerSlab: number) => {
    setStateRates((prev) =>
      prev.map((r) =>
        r.stateCode === stateCode
          ? { ...r, ratePerSlab: Math.max(0, Number.isFinite(ratePerSlab) ? ratePerSlab : 0) }
          : r
      )
    );
    setSuccessMessage(null);
  };

  const handleToggleStateEnabled = (stateCode: string) => {
    setStateRates((prev) =>
      prev.map((r) =>
        r.stateCode === stateCode ? { ...r, isEnabled: !r.isEnabled } : r
      )
    );
    setSuccessMessage(null);
  };

  const handleSave = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      setIsSaving(true);
      setError(null);
      setSuccessMessage(null);

      try {
        await Promise.all([
          updateStoreSettings<ShippingSettings>('shipping', settings),
          updateShippingStateRates(stateRates),
        ]);
        setSuccessMessage(
          'Shipping thresholds, caps, courier partners, and all 36 State/UT shipping rates saved successfully.'
        );
        toast.success('Shipping Configuration Saved');
      } catch (err: unknown) {
        console.error('[ShippingSettingsPage] Save error:', err);
        const msg =
          err instanceof Error ? err.message : 'Failed to save shipping settings.';
        setError(msg);
      } finally {
        setIsSaving(false);
      }
    },
    [settings, stateRates]
  );

  const handleSaveStatesOnly = async () => {
    setIsSavingStates(true);
    try {
      await updateShippingStateRates(stateRates);
      toast.success('All 36 State & UT shipping rates saved.');
      setSuccessMessage('All 36 State & Union Territory shipping rates saved successfully.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save state rates.');
    } finally {
      setIsSavingStates(false);
    }
  };

  const filteredStates = useMemo(() => {
    const q = stateSearch.toLowerCase().trim();
    return stateRates.filter((r) => {
      if (regionFilter === 'STATE' && r.isUt) return false;
      if (regionFilter === 'UT' && !r.isUt) return false;
      if (!q) return true;
      return (
        r.stateName.toLowerCase().includes(q) ||
        r.stateCode.toLowerCase().includes(q)
      );
    });
  }, [stateRates, stateSearch, regionFilter]);

  const enabledCount = stateRates.filter((r) => r.isEnabled).length;

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'Shipping Rules' },
  ];

  return (
    <PermissionGuard permission="STORE_SETTINGS_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="State-Wise Shipping & Logistics Rules"
          subtitle="Configure the ₹1,500 free shipping threshold, maximum shipping fee cap, courier partners, and per-500g rates across all 36 Indian States & Union Territories."
          breadcrumbs={breadcrumbs}
          actions={
            <Button
              type="button"
              onClick={() => handleSave()}
              disabled={isSaving || isLoading}
              className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-4 flex items-center gap-1.5"
            >
              {isSaving ? (
                <Spinner size="sm" className="text-white" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isSaving ? 'Saving...' : 'Save All Shipping Rules'}</span>
            </Button>
          }
        />

        <SettingsSubnav />

        {successMessage && (
          <InlineAlert variant="success" title="Shipping Configuration Updated">
            {successMessage}
          </InlineAlert>
        )}

        {error && !isLoading && (
          <ErrorState title="Configuration Error" message={error} onRetry={loadData} />
        )}

        {isLoading ? (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-3">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
            <p className="text-sm text-[#706E6B]">
              Loading India shipping rules from Supabase...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Section 1: Global Shipping Caps & Free Threshold */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Truck className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">
                  Free Shipping Threshold &amp; Weight-Slab Cap
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Input
                    label="Free Shipping Threshold (INR)"
                    type="number"
                    min={0}
                    value={String(settings.freeShippingThreshold)}
                    onChange={(e) =>
                      handleFieldChange('freeShippingThreshold', Number(e.target.value))
                    }
                    required
                  />
                  <p className="text-[11px] text-[#706E6B] mt-1">
                    Default: ₹1,500 (applied to subtotal after coupon discounts, before shipping)
                  </p>
                </div>

                <div>
                  <Input
                    label="Maximum Shipping Cap (INR)"
                    type="number"
                    min={0}
                    value={String(settings.maxShippingCap ?? 250)}
                    onChange={(e) =>
                      handleFieldChange('maxShippingCap', Number(e.target.value))
                    }
                    required
                  />
                  <p className="text-[11px] text-[#706E6B] mt-1">
                    Maximum total shipping charge regardless of package weight slabs
                  </p>
                </div>

                <div>
                  <Input
                    label="Base Weight Slab (Grams)"
                    type="number"
                    min={100}
                    step={50}
                    value={String(settings.weightSlabGrams ?? 500)}
                    onChange={(e) =>
                      handleFieldChange('weightSlabGrams', Number(e.target.value))
                    }
                    required
                  />
                  <p className="text-[11px] text-[#706E6B] mt-1">
                    Standard parcel weight slab (default: 500g)
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: All 36 Indian States & Union Territories Matrix */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8E5DF]">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#9E8975]" />
                  <div>
                    <h2 className="font-serif text-lg text-[#141413]">
                      State &amp; Union Territory Rates (All 36 Regions)
                    </h2>
                    <p className="text-xs text-[#706E6B]">
                      {enabledCount} of {stateRates.length} States &amp; UTs active. Rate applies per{' '}
                      {settings.weightSlabGrams || 500}g slab, capped at ₹{settings.maxShippingCap ?? 250}.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveStatesOnly}
                  disabled={isSavingStates}
                  className="text-xs h-9 px-3 shrink-0"
                >
                  {isSavingStates ? 'Saving States...' : 'Save State Rates'}
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#706E6B]" />
                  <input
                    type="search"
                    value={stateSearch}
                    onChange={(e) => setStateSearch(e.target.value)}
                    placeholder="Filter by state name or code (e.g. Maharashtra, DL, Kerala)..."
                    className="w-full h-9 pl-9 pr-3 border border-[#E8E5DF] bg-[#FBFBF9] text-xs text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden"
                  />
                </div>
                <div className="flex gap-1.5">
                  {(['ALL', 'STATE', 'UT'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setRegionFilter(tab)}
                      className={`px-3 h-9 text-xs font-medium border transition-colors cursor-pointer ${
                        regionFilter === tab
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#E8E5DF] bg-white text-[#55534E] hover:text-[#141413]'
                      }`}
                    >
                      {tab === 'ALL' ? 'All (36)' : tab === 'STATE' ? 'States (28)' : 'UTs (8)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto border border-[#E8E5DF] max-h-[420px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#FAF8F5] border-b border-[#E8E5DF] sticky top-0 z-10">
                    <tr className="text-[10px] uppercase tracking-wider text-[#55534E]">
                      <th className="py-2.5 px-3 font-semibold">State / Union Territory</th>
                      <th className="py-2.5 px-3 font-semibold">Code</th>
                      <th className="py-2.5 px-3 font-semibold">Type</th>
                      <th className="py-2.5 px-3 font-semibold">Rate / 500g (INR)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Serviceable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E5DF]">
                    {filteredStates.map((st) => (
                      <tr key={st.stateCode} className="hover:bg-[#FBFBF9]">
                        <td className="py-2.5 px-3 font-medium text-[#141413]">
                          {st.stateName}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#706E6B]">
                          {st.stateCode}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-medium ${
                              st.isUt
                                ? 'bg-[#F4F1EA] text-[#706E6B]'
                                : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {st.isUt ? 'UT' : 'State'}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1 max-w-[130px]">
                            <span className="text-[#706E6B]">₹</span>
                            <input
                              type="number"
                              min={0}
                              max={2000}
                              value={st.ratePerSlab}
                              onChange={(e) =>
                                handleRateChange(st.stateCode, Number(e.target.value))
                              }
                              aria-label={`${st.stateName} shipping rate per 500g`}
                              className="w-24 h-8 px-2 border border-[#E8E5DF] bg-white text-xs text-[#141413] tabular-nums focus:border-[#141413] focus:outline-hidden"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleStateEnabled(st.stateCode)}
                            className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider border transition-colors cursor-pointer ${
                              st.isEnabled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {st.isEnabled ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 3: Fulfillment & Return Timelines */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Clock className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">
                  Fulfillment &amp; Return Timelines
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Standard Delivery SLA Promise"
                  value={settings.standardDeliveryTimeline}
                  onChange={(e) =>
                    handleFieldChange('standardDeliveryTimeline', e.target.value)
                  }
                  required
                />
                <Input
                  label="Express Priority Delivery SLA Promise"
                  value={settings.expressDeliveryTimeline}
                  onChange={(e) =>
                    handleFieldChange('expressDeliveryTimeline', e.target.value)
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Customer Return Window (Days)"
                  type="number"
                  value={String(settings.returnWindowDays)}
                  onChange={(e) =>
                    handleFieldChange('returnWindowDays', Number(e.target.value))
                  }
                  required
                />
                <Input
                  label="Quality Inspection (QC) Window (Days)"
                  type="number"
                  value={String(settings.qcWindowDays)}
                  onChange={(e) =>
                    handleFieldChange('qcWindowDays', Number(e.target.value))
                  }
                  required
                />
              </div>
            </div>

            {/* Section 4: Approved Courier Partners */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Truck className="h-4 w-4 text-[#9E8975]" />
                <div>
                  <h2 className="font-serif text-lg text-[#141413]">
                    Approved Courier Partners (Manual AWB Entry)
                  </h2>
                  <p className="text-xs text-[#706E6B]">
                    Carriers available when dispatching orders in Admin.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {(settings.courierPartners || []).map((courier, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs text-xs"
                  >
                    <span className="font-medium text-[#141413]">{courier}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCourier(idx)}
                      className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                      aria-label={`Remove ${courier}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Input
                  label=""
                  placeholder="Add courier partner (e.g. DHL Express India)..."
                  value={newCourier}
                  onChange={(e) => setNewCourier(e.target.value)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddCourier}
                  className="border-[#E8E5DF] text-xs h-9 px-3 flex items-center gap-1 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Partner</span>
                </Button>
              </div>
            </div>

            {/* Section 5: Primary Dispatch Vault Location */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Building className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">
                  Central Dispatch Warehouse Origin
                </h2>
              </div>

              <Textarea
                label="Physical Warehouse Origin (Printed on Courier Manifest)"
                value={settings.primaryVaultAddress}
                onChange={(e) =>
                  handleFieldChange('primaryVaultAddress', e.target.value)
                }
                rows={2}
                required
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-6 flex items-center gap-1.5"
              >
                {isSaving ? (
                  <Spinner size="sm" className="text-white" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{isSaving ? 'Saving...' : 'Save All Shipping Rules'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </PermissionGuard>
  );
}

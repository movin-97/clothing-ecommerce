'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Settings: GST & Statutory Tax Settings (Rule 46 CGST Rules, 2017)
// ==============================================================================

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Building2, FileText, Percent, Save, AlertTriangle } from 'lucide-react';
import { AdminPageHeader, ErrorState, InlineAlert } from '@/components/admin';
import { Button, Input, Textarea, Spinner } from '@/components/shared';
import {
  PermissionGuard,
  SettingsSubnav,
  fetchStoreSettings,
  updateStoreSettings,
  DEFAULT_TAX_SETTINGS,
  type TaxSettings,
} from '@/features/admin';
import {
  GST_STATES,
  formatGstInvoiceNumber,
  getGstStateByCode,
  normalizeGstState,
  validateGstStatePair,
  validateGstin,
  type GstRegistrationType,
} from '@/lib/gst/gst-engine';

export default function AdminTaxSettingsPage() {
  const [settings, setSettings] = useState<TaxSettings>(DEFAULT_TAX_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [normalizedNotice, setNormalizedNotice] = useState<string | null>(null);
  const requestIdRef = useRef<number>(0);

  const applyNormalizedSettings = useCallback((data: TaxSettings) => {
    const normalized = normalizeGstState(data.registeredState, data.stateCode);
    if (normalized.valid) {
      if (normalized.wasNormalized && (data.registeredState ?? '').trim() !== normalized.name) {
        setNormalizedNotice(
          `Loaded state name "${data.registeredState}" was normalized to official GST name "${normalized.name}" for state code ${normalized.code}. Click "Save GST Rules" to persist the correction.`
        );
      } else {
        setNormalizedNotice(null);
      }
      setSettings({
        ...data,
        stateCode: normalized.code,
        registeredState: normalized.name,
      });
    } else {
      setNormalizedNotice(null);
      setSettings(data);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchStoreSettings<TaxSettings>('tax');
      if (requestId !== requestIdRef.current) return;
      applyNormalizedSettings(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error('[TaxSettingsPage] Load error:', err);
      setError('Unable to load GST & tax settings from database.');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [applyNormalizedSettings]);

  useEffect(() => {
    let isMounted = true;
    const requestId = ++requestIdRef.current;
    fetchStoreSettings<TaxSettings>('tax')
      .then((data) => {
        if (!isMounted || requestId !== requestIdRef.current) return;
        applyNormalizedSettings(data);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted || requestId !== requestIdRef.current) return;
        console.error('[TaxSettingsPage] Load error:', err);
        setError('Unable to load GST & tax settings from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [applyNormalizedSettings]);

  const handleFieldChange = (field: keyof TaxSettings, value: unknown) => {
    setSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSuccessMessage(null);
  };

  const handleSave = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const normalized = normalizeGstState(settings.registeredState, settings.stateCode);
      const effectiveCode = normalized.valid ? normalized.code : settings.stateCode;
      const effectiveState = normalized.valid ? normalized.name : settings.registeredState;
      const gstinCheck = validateGstin(settings.gstin, effectiveCode);
      if (!gstinCheck.valid) {
        throw new Error(gstinCheck.error || 'Invalid GSTIN.');
      }
      const stateCheck = validateGstStatePair(effectiveState, effectiveCode);
      if (!stateCheck.valid) {
        throw new Error(stateCheck.error || 'Registered state does not match state code.');
      }
      await updateStoreSettings<TaxSettings>('tax', {
        ...settings,
        gstin: settings.gstin.trim().toUpperCase(),
        stateCode: effectiveCode,
        registeredState: effectiveState,
        registrationType: settings.registrationType ?? 'REGULAR',
      });
      setSettings((prev) => ({
        ...prev,
        gstin: prev.gstin.trim().toUpperCase(),
        stateCode: effectiveCode,
        registeredState: effectiveState,
      }));
      setNormalizedNotice(null);
      setSuccessMessage('Statutory GST and Rule 46 tax invoice parameters updated successfully.');
    } catch (err: unknown) {
      console.error('[TaxSettingsPage] Save error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to save tax configuration.';
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  }, [settings]);

  const liveGstinCheck = validateGstin(settings.gstin, settings.stateCode);
  const liveStateCheck = validateGstStatePair(settings.registeredState, settings.stateCode);
  const nextInvPreview = formatGstInvoiceNumber({
    prefix: settings.invoicePrefix || '',
    sequenceNumber: Number(settings.nextInvoiceNumber || 1),
  });
  const isComposition = (settings.registrationType ?? 'REGULAR') === 'COMPOSITION';

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'GST & Tax (Rule 46)' },
  ];

  return (
    <PermissionGuard permission="STORE_SETTINGS_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="GST & Statutory Tax Settings (Rule 46)"
          subtitle="Indian Goods and Services Tax (GST) registration, state codes, invoice numbering sequences, and apparel tax slabs."
          breadcrumbs={breadcrumbs}
          actions={
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-4 flex items-center gap-1.5"
            >
              {isSaving ? <Spinner size="sm" className="text-white" /> : <Save className="h-4 w-4" />}
              <span>{isSaving ? 'Persisting...' : 'Save GST Rules'}</span>
            </Button>
          }
        />

        <SettingsSubnav />

        {successMessage && (
          <InlineAlert variant="success" title="GST Configuration Updated">
            {successMessage}
          </InlineAlert>
        )}

        {normalizedNotice && !successMessage && (
          <InlineAlert variant="info" title="State Name Normalized">
            {normalizedNotice}
          </InlineAlert>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Configuration Error"
            message={error}
            onRetry={loadSettings}
          />
        )}

        {isLoading ? (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-3">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
            <p className="text-sm text-[#706E6B]">Retrieving statutory tax parameters from Supabase...</p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Section 1: GSTIN & Corporate Tax Entity */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Building2 className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">Corporate GST Registration</h2>
              </div>

              {(!liveGstinCheck.valid || !liveStateCheck.valid) && (
                <InlineAlert variant="warning" title="Action Required: Verify GST Registration Details">
                  <ul className="list-disc pl-4 space-y-0.5 text-xs">
                    {!liveGstinCheck.valid && <li>{liveGstinCheck.error}</li>}
                    {!liveStateCheck.valid && <li>{liveStateCheck.error}</li>}
                  </ul>
                </InlineAlert>
              )}

              {isComposition && (
                <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-300 text-amber-900 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                  <div>
                    <p className="font-semibold">Composition Scheme Restriction Warning</p>
                    <p className="mt-0.5 leading-relaxed">
                      Under GST law, Composition Scheme taxpayers generally cannot make inter-state outward supplies of goods or collect GST separately on a Tax Invoice. Because this store ships across India, confirm eligibility with your accountant before issuing invoices under Composition Scheme.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Registered GSTIN (15 Characters)"
                  value={settings.gstin}
                  onChange={(e) => handleFieldChange('gstin', e.target.value.toUpperCase())}
                  maxLength={15}
                  required
                />
                <Input
                  label="Legal Corporate Entity Name"
                  value={settings.legalBusinessName}
                  onChange={(e) => handleFieldChange('legalBusinessName', e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    Registered State (Official GST List)
                  </label>
                  <select
                    value={settings.stateCode.padStart(2, '0')}
                    onChange={(e) => {
                      const code = e.target.value;
                      const entry = GST_STATES.find((s) => s.code === code);
                      setSettings((prev) => ({
                        ...prev,
                        stateCode: code,
                        registeredState: entry ? entry.name : prev.registeredState,
                      }));
                      setSuccessMessage(null);
                    }}
                    className="w-full h-10 px-3 border border-[#E8E5DF] bg-white text-xs text-[#141413] focus:outline-hidden focus:border-[#141413]"
                  >
                    {GST_STATES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="State Jurisdictional Code"
                  value={settings.stateCode}
                  onChange={(e) => {
                    const nextCode = e.target.value.replace(/\D/g, '').slice(0, 2);
                    const matched = nextCode.length === 2 ? getGstStateByCode(nextCode) : undefined;
                    setSettings((prev) => ({
                      ...prev,
                      stateCode: nextCode,
                      registeredState: matched ? matched.name : prev.registeredState,
                    }));
                    setSuccessMessage(null);
                  }}
                  required
                />

                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    GST Registration Type
                  </label>
                  <select
                    value={settings.registrationType ?? 'REGULAR'}
                    onChange={(e) =>
                      handleFieldChange('registrationType', e.target.value as GstRegistrationType)
                    }
                    className="w-full h-10 px-3 border border-[#E8E5DF] bg-white text-xs text-[#141413] focus:outline-hidden focus:border-[#141413]"
                  >
                    <option value="REGULAR">Regular Taxpayer</option>
                    <option value="COMPOSITION">Composition Scheme</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <Input
                  label="Invoice Display Business / Trade Name (Optional)"
                  placeholder="Defaults to Store Name from General Settings"
                  value={settings.invoiceDisplayName ?? ''}
                  onChange={(e) => handleFieldChange('invoiceDisplayName', e.target.value)}
                />
                <Input
                  label="Active Financial Year"
                  placeholder="2026-27"
                  value={settings.financialYear ?? '2026-27'}
                  onChange={(e) => handleFieldChange('financialYear', e.target.value)}
                />
              </div>

              <Textarea
                label="Invoice Business Address Override (Optional)"
                placeholder="Leave blank to use Registered Business Address from General Settings"
                value={settings.invoiceBusinessAddress ?? ''}
                onChange={(e) => handleFieldChange('invoiceBusinessAddress', e.target.value)}
                rows={2}
              />
            </div>

            {/* Section 2: Rule 46 Tax Invoice Numbering Sequence */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <FileText className="h-4 w-4 text-[#9E8975]" />
                <div>
                  <h2 className="font-serif text-lg text-[#141413]">Rule 46 Statutory Invoice Sequence</h2>
                  <p className="text-xs text-[#706E6B]">Consecutive numbering sequence mandated under CGST Rules, 2017.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Invoice Number Prefix"
                  value={settings.invoicePrefix}
                  onChange={(e) => handleFieldChange('invoicePrefix', e.target.value)}
                  required
                />
                <Input
                  label="Next Automated Sequential Number"
                  type="number"
                  value={String(settings.nextInvoiceNumber)}
                  onChange={(e) => handleFieldChange('nextInvoiceNumber', Number(e.target.value))}
                  required
                />
                <Input
                  label="Authorized Signatory Name (Optional)"
                  placeholder="e.g., Priya V. Sharma"
                  value={settings.authorizedSignatoryName || ''}
                  onChange={(e) => handleFieldChange('authorizedSignatoryName', e.target.value)}
                />
                <Input
                  label="Signature Image URL (Optional)"
                  placeholder="https://..."
                  value={settings.signatureImageUrl || ''}
                  onChange={(e) => handleFieldChange('signatureImageUrl', e.target.value)}
                />
              </div>

              <div className="p-3 bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#706E6B]">Preview of next generated tax invoice:</span>
                  <span className="font-mono font-bold text-[#141413]">
                    {nextInvPreview.invoiceNumber} ({nextInvPreview.invoiceNumber.length}/16 chars)
                  </span>
                </div>
                {!nextInvPreview.validLength && (
                  <p className="text-amber-700 font-medium">
                    Warning: GST Rule 46 limits invoice numbers to a maximum of 16 characters. Shorten the prefix.
                  </p>
                )}
              </div>
            </div>

            {/* Section 3: Apparel GST Slabs & Thresholds */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Percent className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">Apparel Tax Slabs & Thresholds</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Input
                    label="Low-Value Threshold (INR)"
                    type="number"
                    value={String(settings.apparelLowThreshold)}
                    onChange={(e) => handleFieldChange('apparelLowThreshold', Number(e.target.value))}
                    required
                  />
                  <p className="text-[11px] text-[#706E6B] mt-1">Default statutory threshold: ₹1,000</p>
                </div>

                <div>
                  <Input
                    label="Rate for Items ≤ Threshold (5%)"
                    type="number"
                    step="0.01"
                    value={String(settings.apparelLowRate)}
                    onChange={(e) => handleFieldChange('apparelLowRate', Number(e.target.value))}
                    required
                  />
                  <p className="text-[11px] text-[#706E6B] mt-1">Split: 2.5% CGST + 2.5% SGST</p>
                </div>

                <div>
                  <Input
                    label="Standard Apparel Rate > Threshold (12%)"
                    type="number"
                    step="0.01"
                    value={String(settings.apparelStandardRate)}
                    onChange={(e) => handleFieldChange('apparelStandardRate', Number(e.target.value))}
                    required
                  />
                  <p className="text-[11px] text-[#706E6B] mt-1">Split: 6% CGST + 6% SGST</p>
                </div>
              </div>
            </div>

            {/* Section 4: HSN Directory Master */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF]">
                <h3 className="font-serif text-base text-[#141413]">Standard Harmonized System of Nomenclature (HSN)</h3>
                <p className="text-xs text-[#706E6B]">HSN chapter mapping for luxury apparel silhouettes</p>
              </div>

              <table className="w-full text-xs text-left">
                <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-5">Garment Category</th>
                    <th className="py-2.5 px-5 font-mono">HSN Code</th>
                    <th className="py-2.5 px-5 text-right">Applicable GST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF]">
                  {(settings.hsnSummary || []).map((h) => (
                    <tr key={h.category} className="hover:bg-[#F4F1EA]/50">
                      <td className="py-3 px-5 font-medium text-[#141413]">{h.category}</td>
                      <td className="py-3 px-5 font-mono text-[#706E6B]">{h.hsn}</td>
                      <td className="py-3 px-5 text-right font-sans font-semibold text-[#141413]">
                        {Math.round(h.rate * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-6 flex items-center gap-1.5"
              >
                {isSaving ? <Spinner size="sm" className="text-white" /> : <Save className="h-4 w-4" />}
                <span>{isSaving ? 'Saving...' : 'Save GST Rules'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </PermissionGuard>
  );
}

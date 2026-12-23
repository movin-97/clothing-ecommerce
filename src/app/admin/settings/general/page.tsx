'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Settings: General Brand Identity & Contacts
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building,
  Mail,
  Clock,
  ShieldCheck,
  Save,
  AlertTriangle,
  Upload,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import { AdminPageHeader, ErrorState, InlineAlert } from '@/components/admin';
import { Button, Input, Textarea, Spinner, toast } from '@/components/shared';
import {
  PermissionGuard,
  SettingsSubnav,
  fetchStoreSettings,
  updateStoreSettings,
  DEFAULT_GENERAL_SETTINGS,
  type GeneralSettings,
} from '@/features/admin';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isValidWhatsappNumber, normalizeWhatsappNumber } from '@/lib/utils/whatsapp';
import { GlobalPriceAdjustmentSection } from '@/features/admin/components/GlobalPriceAdjustmentSection';

export default function AdminGeneralSettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<GeneralSettings>(DEFAULT_GENERAL_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchStoreSettings<GeneralSettings>('general')
      .then((data) => {
        if (!isMounted) return;
        setSettings({
          ...DEFAULT_GENERAL_SETTINGS,
          ...data,
          logoUrl: data.logoUrl ?? '',
        });
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[GeneralSettingsPage] Load error:', err);
        setError('Unable to load general brand settings from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleFieldChange = (field: keyof GeneralSettings, value: unknown) => {
    setSettings((prev) => ({
      ...prev,
      [field]: value,
    }));
    setSuccessMessage(null);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const nameLower = file.name.toLowerCase();
    const isSvg = file.type === 'image/svg+xml' || nameLower.endsWith('.svg');
    const isRaster =
      ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      nameLower.endsWith('.png') ||
      nameLower.endsWith('.jpg') ||
      nameLower.endsWith('.jpeg') ||
      nameLower.endsWith('.webp');

    if (!isSvg && !isRaster) {
      toast.error('Unsupported logo format. Allowed: SVG, PNG, JPG/JPEG, WebP.');
      e.target.value = '';
      return;
    }

    const maxBytes = isSvg ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error(isSvg ? 'SVG logo must be 2 MB or smaller.' : 'Logo image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }

    setIsUploadingLogo(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error('Supabase client is not available.');
      }

      const formData = new FormData();
      formData.append('file', file);

      const { data, error: invokeError } = await supabase.functions.invoke('upload-brand-logo', {
        body: formData,
      });

      if (invokeError) {
        throw new Error(invokeError.message || 'Unable to upload brand logo.');
      }
      if (!data?.success || !data?.publicUrl) {
        throw new Error(data?.error || 'Logo upload failed security validation.');
      }

      handleFieldChange('logoUrl', String(data.publicUrl));
      toast.success(
        isSvg
          ? 'SVG logo sanitized and uploaded. Click Save Configuration to publish.'
          : 'Brand logo uploaded. Click Save Configuration to publish.'
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload brand logo.');
    } finally {
      setIsUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSave = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setIsSaving(true);
      setError(null);
      setSuccessMessage(null);

      try {
        const rawWhatsapp = settings.whatsappSupportNumber?.trim() || '';
        if (rawWhatsapp && !isValidWhatsappNumber(rawWhatsapp)) {
          setError(
            'Official WhatsApp Support Number must be a valid 10-to-15 digit phone number (with country code, e.g. +919876543210).'
          );
          setIsSaving(false);
          return;
        }
        const normalizedPayload: GeneralSettings = {
          ...settings,
          storeName: typeof settings.storeName === 'string' ? settings.storeName.trim() : '',
          tagline: typeof settings.tagline === 'string' ? settings.tagline.trim() : '',
          logoUrl: typeof settings.logoUrl === 'string' ? settings.logoUrl.trim() : '',
          whatsappSupportNumber: rawWhatsapp ? normalizeWhatsappNumber(rawWhatsapp) : '',
        };
        await updateStoreSettings<GeneralSettings>('general', normalizedPayload);
        setSettings(normalizedPayload);
        setSuccessMessage(
          'Business settings saved successfully. Changes reflect dynamically across storefront, headers, footers, emails, and invoices.'
        );
        router.refresh();
      } catch (err: unknown) {
        console.error('[GeneralSettingsPage] Save error:', err);
        const msg = err instanceof Error ? err.message : 'Failed to save settings.';
        setError(msg);
      } finally {
        setIsSaving(false);
      }
    },
    [settings, router]
  );

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'General Brand' },
  ];

  const isValidLogoPreview =
    typeof settings.logoUrl === 'string' &&
    (settings.logoUrl.startsWith('https://') ||
      settings.logoUrl.startsWith('http://') ||
      settings.logoUrl.startsWith('/'));

  return (
    <PermissionGuard permission="STORE_SETTINGS_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="General Business & Brand Settings"
          subtitle="Configure business name, brand logo, concierge contacts, address, operating hours, and DPDP compliance details reflected across the storefront, Admin Console, invoices, and emails."
          breadcrumbs={breadcrumbs}
          actions={
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isLoading}
              className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-4 flex items-center gap-1.5"
            >
              {isSaving ? <Spinner size="sm" className="text-white" /> : <Save className="h-4 w-4" />}
              <span>{isSaving ? 'Persisting...' : 'Save Configuration'}</span>
            </Button>
          }
        />

        <SettingsSubnav />

        {successMessage && (
          <InlineAlert variant="success" title="Settings Updated">
            {successMessage}
          </InlineAlert>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Configuration Error"
            message={error}
            onRetry={() => {
              setIsLoading(true);
              fetchStoreSettings<GeneralSettings>('general').then((data) => {
                setSettings({ ...DEFAULT_GENERAL_SETTINGS, ...data, logoUrl: data.logoUrl ?? '' });
                setIsLoading(false);
                setError(null);
              });
            }}
          />
        )}

        {isLoading ? (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-3">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
            <p className="text-sm text-[#706E6B]">Retrieving business settings from Supabase...</p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Maintenance Mode */}
            <div
              className={`p-4 border transition-colors flex items-start justify-between gap-4 ${settings.maintenanceMode
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-white border-[#E8E5DF] text-[#141413]'
                }`}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className={`h-5 w-5 shrink-0 ${settings.maintenanceMode ? 'text-amber-600' : 'text-[#9E8975]'
                    }`}
                />
                <div>
                  <h3 className="font-serif text-sm font-semibold">Storefront Maintenance Mode</h3>
                  <p className="text-xs text-[#706E6B] leading-relaxed mt-0.5">
                    When active, public storefront access displays a maintenance notice while Admin Console remains accessible.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={settings.maintenanceMode}
                  onChange={(e) => handleFieldChange('maintenanceMode', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#141413]"></div>
              </label>
            </div>

            {/* Section 1: Business & Brand Identity */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Building className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">Business &amp; Brand Identity</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Business / Store Name (Optional)"
                  placeholder="Leave empty to hide brand name text"
                  value={settings.storeName}
                  onChange={(e) => handleFieldChange('storeName', e.target.value)}
                />
                <Input
                  label="Brand Tagline (Optional)"
                  placeholder="Leave empty to hide tagline"
                  value={settings.tagline}
                  onChange={(e) => handleFieldChange('tagline', e.target.value)}
                />
              </div>

              {/* Brand Logo Input + Upload + Remove */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2">
                <div className="md:col-span-6">
                  <Input
                    label="Brand Logo Image URL (Optional)"
                    placeholder="https://... or upload logo image"
                    value={settings.logoUrl ?? ''}
                    onChange={(e) => handleFieldChange('logoUrl', e.target.value)}
                  />
                </div>
                <div className="md:col-span-4 flex items-center gap-2">
                  <label className="relative overflow-hidden inline-flex flex-1 h-10 items-center justify-center gap-2 border border-[#E8E5DF] bg-[#FBFBF9] px-3 text-xs font-medium text-[#141413] hover:bg-[#F4F1EA] cursor-pointer transition-colors">
                    {isUploadingLogo ? <Spinner size="sm" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{isUploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
                    <input
                      type="file"
                      accept="image/svg+xml,image/png,image/jpeg,image/webp,.svg,.png,.jpg,.jpeg,.webp"
                      onChange={handleLogoUpload}
                      disabled={isUploadingLogo}
                      className="hidden"
                    />
                  </label>
                  {Boolean(settings.logoUrl?.trim()) && (
                    <button
                      type="button"
                      onClick={() => handleFieldChange('logoUrl', '')}
                      className="inline-flex h-10 items-center justify-center gap-1.5 border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors shrink-0"
                      title="Remove logo"
                      aria-label="Remove brand logo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <div
                  className="md:col-span-2 flex items-center justify-center h-12 border border-[#E8E5DF] p-1"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #f3f1ed 25%, transparent 25%), linear-gradient(-45deg, #f3f1ed 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f3f1ed 75%), linear-gradient(-45deg, transparent 75%, #f3f1ed 75%)',
                    backgroundSize: '12px 12px',
                    backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  {isValidLogoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={settings.logoUrl!}
                      alt="Brand logo preview"
                      className="max-h-10 w-auto max-w-full object-contain object-center"
                    />
                  ) : (
                    <ImageIcon className="h-4 w-4 text-[#9E8975]" />
                  )}
                </div>
              </div>

              <Textarea
                label="Registered Business Address (Displayed on Footer & Tax Invoices)"
                value={settings.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                rows={3}
                required
              />
            </div>

            {/* Section 2: Customer Care Contacts */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Mail className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">Customer Support &amp; Contact Channels</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Support Email"
                  type="email"
                  value={settings.supportEmail}
                  onChange={(e) => handleFieldChange('supportEmail', e.target.value)}
                  required
                />
                <Input
                  label="Support Phone Number"
                  value={settings.supportPhone}
                  onChange={(e) => handleFieldChange('supportPhone', e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Input
                  label="Official WhatsApp Support Number (For Defect Return Unboxing Videos)"
                  placeholder="+91 98765 43210"
                  value={settings.whatsappSupportNumber ?? ''}
                  onChange={(e) => handleFieldChange('whatsappSupportNumber', e.target.value)}
                  helperText="Customers with defect return requests use this number to share mandatory unboxing videos via WhatsApp. Leave blank if not active yet."
                />
                {!isValidWhatsappNumber(settings.whatsappSupportNumber) && (
                  <InlineAlert
                    variant="warning"
                    title="WhatsApp Support Number Not Configured"
                  >
                    Until a valid WhatsApp number is saved here, customers submitting Defect Return requests will not see a WhatsApp link.
                  </InlineAlert>
                )}
              </div>

              <Input
                label="Operating Hours"
                value={settings.operatingHours}
                onChange={(e) => handleFieldChange('operatingHours', e.target.value)}
                required
              />
            </div>

            {/* Section 3: Localization & Currency Standards */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Clock className="h-4 w-4 text-[#9E8975]" />
                <h2 className="font-serif text-lg text-[#141413]">Regional &amp; Fiscal Parameters</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Operating Currency"
                  value="Indian Rupee (INR, ₹) — Sole Currency"
                  disabled
                />
                <Input
                  label="System Timezone"
                  value={settings.timezone}
                  onChange={(e) => handleFieldChange('timezone', e.target.value)}
                  disabled
                />
              </div>
            </div>

            {/* Section 4: Digital Personal Data Protection (DPDP Act, 2023) */}
            <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
                <div>
                  <h2 className="font-serif text-lg text-[#141413]">Data Protection Governance (DPDP Act, 2023)</h2>
                  <p className="text-xs text-[#706E6B]">Statutory compliance details published to storefront privacy notice.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Appointed Data Protection Officer (DPO)"
                  value={settings.dpoName}
                  onChange={(e) => handleFieldChange('dpoName', e.target.value)}
                  required
                />
                <Input
                  label="DPO Grievance Redressal Email"
                  type="email"
                  value={settings.dpoEmail}
                  onChange={(e) => handleFieldChange('dpoEmail', e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Section 5: Global Product Price Adjustment */}
            <GlobalPriceAdjustmentSection
              currentAdjustmentPercent={settings.globalPriceAdjustmentPercent ?? 0}
              onApplyAdjustment={async (newPercentage) => {
                const updatedPayload: GeneralSettings = {
                  ...settings,
                  globalPriceAdjustmentPercent: newPercentage,
                };
                await updateStoreSettings<GeneralSettings>('general', updatedPayload);
                setSettings(updatedPayload);
                router.refresh();
              }}
            />

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-6 flex items-center gap-1.5"
              >
                {isSaving ? <Spinner size="sm" className="text-white" /> : <Save className="h-4 w-4" />}
                <span>{isSaving ? 'Saving...' : 'Save Configuration'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </PermissionGuard>
  );
}

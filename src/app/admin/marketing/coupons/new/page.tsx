'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Dedicated Full-Page Coupon Creation Portal (/admin/marketing/coupons/new)
// Conforms strictly to modal restriction policy.
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Gift,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle,
  Percent,
  DollarSign,
  ShieldAlert,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert } from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  createAdminCoupon,
  type CreateCouponPayload,
} from '@/features/admin/services/admin-marketing-service';
import { Button, Input, Textarea, Select, toast } from '@/components/shared';

const TODAY_DATE = new Date().toISOString().slice(0, 10);

export default function AdminNewCouponPage() {
  const router = useRouter();
  const { staffUser } = useStaffAuth();

  const [code, setCode] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState<string>('15');
  const [minOrderValue, setMinOrderValue] = useState<string>('0');
  const [maxDiscount, setMaxDiscount] = useState<string>('');
  const [usageLimit, setUsageLimit] = useState<string>('');
  const [perCustomerLimit, setPerCustomerLimit] = useState<string>('');
  const [eligibleCategorySlugs, setEligibleCategorySlugs] = useState<string[]>([]);
  const [validFrom, setValidFrom] = useState<string>(TODAY_DATE);
  const [validUntil, setValidUntil] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Force uppercase and clean characters
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    setCode(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = code.trim();
    if (!cleanCode || cleanCode.length < 3) {
      setError('Coupon code must contain at least 3 alphanumeric characters.');
      return;
    }

    const numValue = Number(discountValue);
    if (isNaN(numValue) || numValue <= 0) {
      setError('Discount value must be greater than zero.');
      return;
    }

    if (discountType === 'PERCENTAGE' && numValue > 100) {
      setError('Percentage discount cannot exceed 100%.');
      return;
    }

    const numMinOrder = Number(minOrderValue || '0');
    if (isNaN(numMinOrder) || numMinOrder < 0) {
      setError('Minimum order value cannot be negative.');
      return;
    }

    const numMaxDiscount = maxDiscount ? Number(maxDiscount) : undefined;
    if (numMaxDiscount !== undefined && (isNaN(numMaxDiscount) || numMaxDiscount <= 0)) {
      setError('Maximum discount cap must be a positive number.');
      return;
    }

    const numLimit = usageLimit ? Number(usageLimit) : undefined;
    if (numLimit !== undefined && (isNaN(numLimit) || numLimit <= 0)) {
      setError('Usage limit must be a positive integer.');
      return;
    }

    if (validUntil && validUntil < validFrom) {
      setError('Expiry date cannot be earlier than valid from date.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: CreateCouponPayload = {
        code: cleanCode,
        description: description.trim() || undefined,
        discountType,
        discountValue: numValue,
        minOrderValue: numMinOrder,
        maxDiscount: numMaxDiscount,
        usageLimit: numLimit,
        perCustomerLimit: perCustomerLimit ? Number(perCustomerLimit) : undefined,
        eligibleCategorySlugs,
        validFrom: new Date(validFrom).toISOString(),
        validUntil: validUntil ? new Date(validUntil).toISOString() : undefined,
        isActive,
      };

      await createAdminCoupon(payload, staffUser?.email);
      toast.success('Coupon Created Successfully', {
        description: `Promo voucher ${cleanCode} is now active and ready for patron checkout.`,
      });

      router.push('/admin/marketing/coupons');
    } catch (err: unknown) {
      console.error('[AdminNewCoupon] Submit error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to create coupon voucher.';
      setError(msg);
      toast.error('Creation Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PermissionGuard permission="COUPON_CREATE">
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <AdminPageHeader
          title="Create Promotional Voucher"
          subtitle="Configure coupon code rules, percentage or flat discounts, and redemption eligibility"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Coupons & Vouchers', href: '/admin/marketing/coupons' },
            { label: 'New Voucher' },
          ]}
          actions={
            <Link
              href="/admin/marketing/coupons"
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>Back to Vouchers</span>
            </Link>
          }
        />

        {error && (
          <InlineAlert variant="error" title="Submission Error">
            {error}
          </InlineAlert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Card 1: Core Voucher Identification */}
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <Gift className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Voucher Identification
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Coupon Code *
                </label>
                <Input
                  value={code}
                  onChange={handleCodeChange}
                  placeholder="e.g. ELAVINFESTIVE20"
                  required
                  className="font-mono uppercase font-bold tracking-wider"
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Patrons enter this code during checkout. Automatically converted to uppercase.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Voucher Status
                </label>
                <Select
                  value={isActive ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(e) => setIsActive(e.target.value === 'ACTIVE')}
                >
                  <option value="ACTIVE">Active (Immediate Checkout Availability)</option>
                  <option value="INACTIVE">Draft / Inactive</option>
                </Select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Description / Campaign Context
                </label>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Festive promotion offering 15% discount on all Chanderi and Silk collections."
                />
              </div>
            </div>
          </div>

          {/* Card 2: Discount Rules & Calculations */}
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <Percent className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Discount Value &amp; Limits
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Discount Computation Type *
                </label>
                <Select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as 'PERCENTAGE' | 'FIXED_AMOUNT')
                  }
                >
                  <option value="PERCENTAGE">Percentage (%) Off Subtotal</option>
                  <option value="FIXED_AMOUNT">Fixed Rupee (₹) Amount Off</option>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  {discountType === 'PERCENTAGE'
                    ? 'Discount Percentage (%) *'
                    : 'Flat Discount Amount (₹ INR) *'}
                </label>
                <Input
                  type="number"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  min={1}
                  max={discountType === 'PERCENTAGE' ? 100 : undefined}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Minimum Order Value (₹ INR)
                </label>
                <Input
                  type="number"
                  value={minOrderValue}
                  onChange={(e) => setMinOrderValue(e.target.value)}
                  placeholder="0"
                  min={0}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Set to 0 for no minimum cart threshold requirement.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Maximum Discount Cap (₹ INR)
                </label>
                <Input
                  type="number"
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="Leave blank for uncapped"
                  min={1}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Upper ceiling for percentage discounts (e.g. 20% off up to ₹2,500).
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Total Redemption Usage Limit
                </label>
                <Input
                  type="number"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  placeholder="Leave blank for unlimited"
                  min={1}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Total times this code may be used across all customer accounts.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Per-Customer Usage Limit
                </label>
                <Input
                  type="number"
                  value={perCustomerLimit}
                  onChange={(e) => setPerCustomerLimit(e.target.value)}
                  placeholder="Leave blank for unlimited per customer"
                  min={1}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Max redemptions allowed per registered customer (e.g. 1 for first-order promos).
                </span>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Eligible Categories (Leave Unchecked for All Products)
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    { slug: 'kurtis', label: 'Kurtis' },
                    { slug: 'kurti-sets', label: 'Kurti Sets' },
                    { slug: 'others', label: 'Others' },
                  ].map((cat) => {
                    const checked = eligibleCategorySlugs.includes(cat.slug);
                    return (
                      <label
                        key={cat.slug}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEligibleCategorySlugs((prev) =>
                              prev.includes(cat.slug)
                                ? prev.filter((s) => s !== cat.slug)
                                : [...prev, cat.slug]
                            )
                          }
                          className="accent-[#141413]"
                        />
                        <span>{cat.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Validity Window */}
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <DollarSign className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Validity Schedule
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Valid From Date *
                </label>
                <Input
                  type="date"
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Valid Until / Expiry Date
                </label>
                <Input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  min={validFrom}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Leave empty for perpetual vouchers without expiration date.
                </span>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-between p-4 bg-[#F4F1EA] rounded-xs border border-[#E8E5DF]">
            <span className="text-xs text-[#706E6B]">
              * Mandatory fields for promotional voucher issuance
            </span>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                type="button"
                onClick={() => router.push('/admin/marketing/coupons')}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={isSubmitting}
                className="gap-2"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{isSubmitting ? 'Issuing Voucher...' : 'Issue Promotional Voucher'}</span>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </PermissionGuard>
  );
}

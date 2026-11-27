'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Edit Coupon Voucher (/admin/marketing/coupons/[couponId]/edit)
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Gift } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminCouponById,
  updateAdminCoupon,
  type AdminCouponItem,
} from '@/features/admin/services/admin-marketing-service';
import { useToast } from '@/components/shared';

interface PageProps {
  params: Promise<{ couponId: string }>;
}

export default function EditCouponPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const couponId = resolvedParams.couponId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('MARKETING_MANAGE');

  const [coupon, setCoupon] = useState<AdminCouponItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [code, setCode] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [minOrderValue, setMinOrderValue] = useState<number>(0);
  const [maxDiscount, setMaxDiscount] = useState<number | undefined>(undefined);
  const [usageLimit, setUsageLimit] = useState<number | undefined>(undefined);
  const [perCustomerLimit, setPerCustomerLimit] = useState<number | undefined>(undefined);
  const [eligibleCategorySlugs, setEligibleCategorySlugs] = useState<string[]>([]);
  const [validFrom, setValidFrom] = useState<string>('');
  const [validUntil, setValidUntil] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);

  useEffect(() => {
    fetchAdminCouponById(couponId)
      .then((c) => {
        if (!c) {
          setError('Coupon not found.');
        } else {
          setCoupon(c);
          setCode(c.code);
          setDescription(c.description || '');
          setDiscountType(c.discountType);
          setDiscountValue(c.discountValue);
          setMinOrderValue(c.minOrderValue);
          setMaxDiscount(c.maxDiscount);
          setUsageLimit(c.usageLimit);
          setPerCustomerLimit(c.perCustomerLimit);
          setEligibleCategorySlugs(c.eligibleCategorySlugs || []);
          setValidFrom(c.validFrom ? c.validFrom.slice(0, 10) : '');
          setValidUntil(c.validUntil ? c.validUntil.slice(0, 10) : '');
          setIsActive(c.isActive);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load coupon:', err);
        setError('Failed to load coupon details.');
        setIsLoading(false);
      });
  }, [couponId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || code.length < 3) {
      toast.error('Coupon code must contain at least 3 characters.');
      return;
    }
    if (discountValue <= 0) {
      toast.error('Discount value must be greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateAdminCoupon(couponId, {
        code: code.trim().toUpperCase(),
        description: description.trim() || undefined,
        discountType,
        discountValue,
        minOrderValue,
        maxDiscount: maxDiscount || undefined,
        usageLimit: usageLimit || undefined,
        perCustomerLimit: perCustomerLimit || undefined,
        eligibleCategorySlugs,
        validFrom,
        validUntil: validUntil || undefined,
        isActive,
      });

      toast.success(`Coupon ${code} updated successfully.`);
      router.push('/admin/marketing/coupons');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update coupon';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading coupon...</div>;
  }

  if (error || !coupon) {
    return (
      <ErrorState
        title="Coupon Not Found"
        message={error || 'The requested coupon does not exist.'}
        onRetry={() => router.push('/admin/marketing/coupons')}
      />
    );
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to edit promotional coupons.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <AdminPageHeader
        title={`Edit Coupon: ${coupon.code}`}
        subtitle="Update discount percentages, order minimums, or validity windows."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Marketing', href: '/admin/marketing' },
          { label: 'Coupons', href: '/admin/marketing/coupons' },
          { label: coupon.code, href: `/admin/marketing/coupons/${coupon.id}/edit` },
        ]}
        actions={
          <Link
            href="/admin/marketing/coupons"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Coupons
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Coupon Code *
            </label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm uppercase font-mono font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Discount Type *
            </label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as any)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED_AMOUNT">Fixed Amount (₹ INR)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Discount Value ({discountType === 'PERCENTAGE' ? '%' : '₹'}) *
            </label>
            <input
              type="number"
              min="1"
              max={discountType === 'PERCENTAGE' ? 100 : 100000}
              required
              value={discountValue || ''}
              onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Minimum Order Value (₹)
            </label>
            <input
              type="number"
              min="0"
              value={minOrderValue}
              onChange={(e) => setMinOrderValue(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Maximum Discount Cap (₹)
            </label>
            <input
              type="number"
              min="0"
              placeholder="No cap"
              value={maxDiscount ?? ''}
              onChange={(e) => setMaxDiscount(e.target.value ? parseFloat(e.target.value) : undefined)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Max Usages Allowed
            </label>
            <input
              type="number"
              min="1"
              placeholder="Unlimited"
              value={usageLimit ?? ''}
              onChange={(e) => setUsageLimit(e.target.value ? parseInt(e.target.value, 10) : undefined)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Per-Customer Limit
            </label>
            <input
              type="number"
              min="1"
              placeholder="Unlimited"
              value={perCustomerLimit ?? ''}
              onChange={(e) => setPerCustomerLimit(e.target.value ? parseInt(e.target.value, 10) : undefined)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Eligible Categories (Leave empty for all categories)
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { slug: 'kurtis', label: 'Kurtis' },
                { slug: 'kurti-sets', label: 'Kurti Sets' },
                { slug: 'others', label: 'Others' },
              ].map((cat) => (
                <label
                  key={cat.slug}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E5DF] text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={eligibleCategorySlugs.includes(cat.slug)}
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
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Valid From Date
            </label>
            <input
              type="date"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Valid Until Date
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
            Description / Customer Terms
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isActive"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-[#E8E5DF] text-[#141413] focus:ring-0"
          />
          <label htmlFor="isActive" className="text-sm font-medium text-[#141413] cursor-pointer">
            Coupon is Active for redemption
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/marketing/coupons"
            className="px-4 py-2 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

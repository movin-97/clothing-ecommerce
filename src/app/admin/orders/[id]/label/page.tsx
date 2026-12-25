'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin 4x6" Thermal Shipping Label (/admin/orders/[id]/label)
// ==============================================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Printer, FileText } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { Button, toast } from '@/components/shared';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminOrderById,
  type AdminOrderDetail,
} from '@/features/admin/services/admin-order-service';
import {
  fetchStoreSettings,
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_TAX_SETTINGS,
  type GeneralSettings,
  type TaxSettings,
} from '@/features/admin';
import {
  ShippingLabelDocument,
  type ShippingLabelData,
} from '@/components/shipping/ShippingLabelDocument';

export default function AdminOrderShippingLabelPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const orderId = params.id as string;
  const canPrint =
    isSuperAdmin || hasPermission('ORDER_DISPATCH') || hasPermission('ORDER_VIEW');

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [generalSettings, setGeneralSettings] =
    useState<GeneralSettings>(DEFAULT_GENERAL_SETTINGS);
  const [taxSettings, setTaxSettings] = useState<TaxSettings>(DEFAULT_TAX_SETTINGS);
  const [packageIndex, setPackageIndex] = useState<number>(1);
  const [packageTotal, setPackageTotal] = useState<number>(1);
  const [weightGramsInput, setWeightGramsInput] = useState<string>('');
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminOrderById(orderId),
      fetchStoreSettings<GeneralSettings>('general'),
      fetchStoreSettings<TaxSettings>('tax'),
    ])
      .then(([orderData, genCfg, taxCfg]) => {
        if (!active) return;
        if (!orderData) {
          setError('Order dossier could not be located.');
        } else {
          setOrder(orderData);
          setGeneralSettings({ ...DEFAULT_GENERAL_SETTINGS, ...genCfg });
          setTaxSettings({ ...DEFAULT_TAX_SETTINGS, ...taxCfg });
          setError(null);
          if (
            [
              'CONFIRMED',
              'PROCESSING',
              'PACKED',
              'SHIPPED',
              'OUT_FOR_DELIVERY',
              'DELIVERED',
            ].includes(orderData.orderStatus)
          ) {
            import('@/lib/supabase/client').then(({ getSupabaseBrowserClient }) => {
              const sb = getSupabaseBrowserClient();
              if (!sb) return;
              sb.rpc('issue_shipping_label_token', { p_order_id: orderData.id }).then(({ data }) => {
                if (!active) return;
                const token = (data as { token?: string } | null)?.token;
                if (token) setQrToken(token);
              });
            });
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load shipping label data.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId]);

  if (!canPrint) {
    return (
      <AccessDenied
        requiredPermission="ORDER_DISPATCH"
        message="You do not have permission to print shipping labels."
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="h-[520px] max-w-[100mm] mx-auto bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <ErrorState
        title="Shipping Label Error"
        message={error || 'The requested order could not be loaded.'}
        onRetry={() => router.push('/admin/orders')}
      />
    );
  }

  const isCod = Boolean(
    order.razorpayOrderId?.toUpperCase().startsWith('COD_')
  );
  const isLabelEligible = [
    'CONFIRMED',
    'PROCESSING',
    'PACKED',
    'SHIPPED',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
  ].includes(order.orderStatus);

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://elavinfashionhub.elavintechsolution.in';

  // Opaque cryptographically random tracking token (zero raw phone/UUIDs in QR URL)
  const secureTrackingUrl = qrToken
    ? `${origin}/track-order?token=${encodeURIComponent(qrToken)}`
    : `${origin}/track-order`;

  const parsedWeight = Number(weightGramsInput);
  const labelData: ShippingLabelData = {
    sender: {
      brandName:
        generalSettings.storeName?.trim() ||
        taxSettings.invoiceDisplayName?.trim() ||
        'Elavin Fashion Hub',
      logoUrl: generalSettings.logoUrl?.trim() || undefined,
      senderName:
        taxSettings.legalBusinessName?.trim() ||
        generalSettings.storeName?.trim() ||
        'Elavin Fashion Hub',
      address:
        generalSettings.address?.trim() ||
        taxSettings.invoiceBusinessAddress?.trim() ||
        '',
      phone: generalSettings.supportPhone?.trim() || '',
    },
    recipient: {
      name: order.deliveryAddress.name,
      addressLine1: order.deliveryAddress.addressLine1,
      addressLine2: order.deliveryAddress.addressLine2,
      landmark: order.deliveryAddress.landmark,
      city: order.deliveryAddress.city,
      state: order.deliveryAddress.state,
      pincode: order.deliveryAddress.pincode,
      phone: order.deliveryAddress.phone || '',
    },
    orderNumber: order.orderNumber,
    orderDate: new Date(order.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    shipmentReference: order.trackingNumber || undefined,
    courierName: order.courierName || undefined,
    packageIndex: Math.min(Math.max(1, packageIndex), Math.max(1, packageTotal)),
    packageTotal: Math.max(1, packageTotal),
    totalWeightGrams:
      Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : undefined,
    isCod,
    codAmount: isCod ? order.estimatedTotal : 0,
    items: order.items.map((it) => ({
      name: it.name,
      quantity: it.quantity,
      size: it.selectedSize || undefined,
      color: it.selectedColor || undefined,
    })),
    trackingUrl: secureTrackingUrl,
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    } else {
      toast.error('Print preview is unavailable in this environment.');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="print:hidden space-y-4">
        <AdminPageHeader
          title={`Shipping Label: ${order.orderNumber}`}
          subtitle="4 × 6 in (100 × 150 mm) portrait direct thermal shipping label."
          breadcrumbs={[
            { label: 'Sales Operations', href: '/admin/orders' },
            { label: 'Orders', href: '/admin/orders' },
            { label: order.orderNumber, href: `/admin/orders/${orderId}` },
            { label: 'Shipping Label' },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/orders/${orderId}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Order Details</span>
              </Link>

              <Link
                href={`/admin/orders/${orderId}/invoice`}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Tax Invoice (A4)</span>
              </Link>

              <Button
                type="button"
                onClick={handlePrint}
                disabled={!isLabelEligible}
                title={
                  isLabelEligible
                    ? 'Print 100 x 150 mm shipping label'
                    : 'Shipping label printing is available once an order is Confirmed (not for Cancelled orders).'
                }
                className="bg-[#141413] text-white hover:bg-[#9E8975] disabled:opacity-50 disabled:cursor-not-allowed text-xs h-9 px-4 inline-flex items-center gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Shipping Label</span>
              </Button>
            </div>
          }
        />

        {!isLabelEligible && (
          <div className="border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Shipping Label Unavailable:</strong> Printing is available once an order is <strong>CONFIRMED</strong> through <strong>DELIVERED</strong> (unavailable for cancelled or unconfirmed orders). Current status: <strong className="font-mono">{order.orderStatus}</strong>.
          </div>
        )}

        {/* Optional Label Controls (Screen Only) */}
        <div className="bg-white border border-[#E8E5DF] p-4 flex flex-wrap items-end gap-4 text-xs">
          <div>
            <label
              htmlFor="pkg-index"
              className="block text-[10px] uppercase tracking-wider text-[#706E6B] mb-1"
            >
              Package #
            </label>
            <input
              id="pkg-index"
              type="number"
              min={1}
              max={Math.max(1, packageTotal)}
              value={packageIndex}
              onChange={(e) => setPackageIndex(Number(e.target.value) || 1)}
              className="w-20 h-9 border border-[#E8E5DF] px-2.5 text-xs font-mono"
            />
          </div>
          <div>
            <label
              htmlFor="pkg-total"
              className="block text-[10px] uppercase tracking-wider text-[#706E6B] mb-1"
            >
              Total Packages
            </label>
            <input
              id="pkg-total"
              type="number"
              min={1}
              value={packageTotal}
              onChange={(e) => {
                const nextTotal = Math.max(1, Number(e.target.value) || 1);
                setPackageTotal(nextTotal);
                if (packageIndex > nextTotal) setPackageIndex(nextTotal);
              }}
              className="w-20 h-9 border border-[#E8E5DF] px-2.5 text-xs font-mono"
            />
          </div>
          <div>
            <label
              htmlFor="pkg-weight"
              className="block text-[10px] uppercase tracking-wider text-[#706E6B] mb-1"
            >
              Weight (grams, optional)
            </label>
            <input
              id="pkg-weight"
              type="number"
              min={0}
              step={50}
              value={weightGramsInput}
              onChange={(e) => setWeightGramsInput(e.target.value)}
              placeholder="e.g. 500"
              className="w-32 h-9 border border-[#E8E5DF] px-2.5 text-xs font-mono"
            />
          </div>
          <p className="text-[11px] text-[#706E6B] ml-auto">
            Set printer paper size to <strong>100 × 150 mm (4 × 6 in)</strong> with margins set to <strong>None</strong>.
          </p>
        </div>
      </div>

      {/* Live 4x6 Thermal Label Preview */}
      <div className="print:p-0 print:bg-white py-4">
        <ShippingLabelDocument data={labelData} />
      </div>
    </div>
  );
}

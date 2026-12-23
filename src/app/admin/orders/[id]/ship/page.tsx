'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Manual Courier Dispatch & Fulfillment Portal (/admin/orders/[id]/ship)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Truck,
  Save,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Package,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminOrderById,
  recordManualDispatch,
  type AdminOrderDetail,
  type AdminManualDispatchPayload,
} from '@/features/admin/services/admin-order-service';
import { toast } from '@/components/shared';

const OTHERS_COURIER_OPTION = 'Others';

const COURIER_PARTNERS = [
  { name: 'Blue Dart Express', trackingUrlTemplate: 'https://www.bluedart.com/tracking?trackNumber=' },
  { name: 'Delhivery Surface & Air', trackingUrlTemplate: 'https://www.delhivery.com/track/package/' },
  { name: 'DTDC Courier', trackingUrlTemplate: 'https://www.dtdc.in/tracking.asp?strCNNo=' },
  { name: 'Speed Post (India Post)', trackingUrlTemplate: 'https://www.indiapost.gov.in/_layouts/15/dpt.ept.track/track.aspx' },
  { name: 'Expressbees Logistics', trackingUrlTemplate: 'https://www.xpressbees.com/track?tracking_id=' },
  { name: 'Shadowfax Luxury Deliveries', trackingUrlTemplate: 'https://tracker.shadowfax.in/#/' },
  { name: 'Elavin Express Hand Delivery (Mumbai Concierge)', trackingUrlTemplate: '' },
  { name: OTHERS_COURIER_OPTION, trackingUrlTemplate: '' },
];

const PREDEFINED_COURIER_NAMES = new Set(
  COURIER_PARTNERS.filter((p) => p.name !== OTHERS_COURIER_OPTION).map((p) => p.name)
);

const INITIAL_ESTIMATED_DELIVERY = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);

export default function AdminOrderShipPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const orderId = params.id as string;
  const canDispatch = isSuperAdmin || hasPermission('ORDER_DISPATCH');

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form State
  const [courierName, setCourierName] = useState<string>('Blue Dart Express');
  const [customCourierName, setCustomCourierName] = useState<string>('');
  const [trackingNumber, setTrackingNumber] = useState<string>('');
  const [trackingUrl, setTrackingUrl] = useState<string>('');
  const [estimatedDeliveryAt, setEstimatedDeliveryAt] = useState<string>(INITIAL_ESTIMATED_DELIVERY);
  const [dispatchNote, setDispatchNote] = useState<string>('');

  // Quality Inspection Checklist
  const [isGarmentInspected, setIsGarmentInspected] = useState<boolean>(true);
  const [isBoxPackaged, setIsBoxPackaged] = useState<boolean>(true);
  const [isInvoiceEnclosed, setIsInvoiceEnclosed] = useState<boolean>(true);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchAdminOrderById(orderId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setLoadError('Order not found.');
        } else {
          setOrder(data);
          if (data.courierName) {
            if (PREDEFINED_COURIER_NAMES.has(data.courierName)) {
              setCourierName(data.courierName);
              setCustomCourierName('');
            } else {
              setCourierName(OTHERS_COURIER_OPTION);
              setCustomCourierName(data.courierName);
            }
          }
          if (data.trackingNumber) setTrackingNumber(data.trackingNumber);
          if (data.trackingUrl) setTrackingUrl(data.trackingUrl);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminOrderShip] Fetch error:', err);
        setLoadError('Failed to load order dossier.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [orderId]);

  if (!canDispatch) {
    return (
      <AccessDenied
        requiredPermission="ORDER_DISPATCH"
        message="You do not possess administrative clearance to record courier dispatches."
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="h-96 bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <ErrorState
        title="Order Load Error"
        message={loadError || 'The requested order could not be located.'}
        onRetry={() => router.push('/admin/orders')}
      />
    );
  }

  const handleCourierSelect = (selectedName: string) => {
    setCourierName(selectedName);
    const partner = COURIER_PARTNERS.find((p) => p.name === selectedName);
    if (partner?.trackingUrlTemplate && trackingNumber) {
      setTrackingUrl(`${partner.trackingUrlTemplate}${trackingNumber.trim()}`);
    }
  };

  const handleAwbChange = (awb: string) => {
    const formatted = awb.toUpperCase().replace(/\s+/g, '');
    setTrackingNumber(formatted);
    const partner = COURIER_PARTNERS.find((p) => p.name === courierName);
    if (partner?.trackingUrlTemplate && formatted) {
      setTrackingUrl(`${partner.trackingUrlTemplate}${formatted}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const effectiveCourierName =
      courierName === OTHERS_COURIER_OPTION ? customCourierName.trim() : courierName.trim();

    if (!effectiveCourierName || effectiveCourierName.toLowerCase() === 'others') {
      setFormError(
        courierName === OTHERS_COURIER_OPTION
          ? 'Please enter the actual delivery partner name.'
          : 'Please select a valid courier partner.'
      );
      return;
    }

    if (!trackingNumber.trim()) {
      setFormError('Courier AWB / Tracking number is required.');
      return;
    }

    if (!isGarmentInspected || !isBoxPackaged || !isInvoiceEnclosed) {
      setFormError('All luxury quality inspection and packaging checkpoints must be verified prior to dispatch.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: AdminManualDispatchPayload = {
        courierName: effectiveCourierName,
        trackingNumber: trackingNumber.trim(),
        trackingUrl: trackingUrl.trim() || undefined,
        estimatedDeliveryAt: estimatedDeliveryAt ? new Date(estimatedDeliveryAt).toISOString() : undefined,
        dispatchedAt: new Date().toISOString(),
        note: dispatchNote.trim() || undefined,
      };

      await recordManualDispatch(order.id, payload);

      toast.success('Courier Dispatch Logged', {
        description: `Order ${order.orderNumber} dispatched via ${effectiveCourierName} (AWB: ${trackingNumber}).`,
      });

      router.push(`/admin/orders/${order.id}`);
    } catch (err: unknown) {
      console.error('[AdminOrderShip] Dispatch error:', err);
      setFormError(err instanceof Error ? err.message : 'Failed to record dispatch in Supabase.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={`Record Courier Dispatch: ${order.orderNumber}`}
        subtitle={`Destination: ${order.deliveryAddress.city}, ${order.deliveryAddress.state} • Customer: ${order.deliveryAddress.name}`}
        breadcrumbs={[
          { label: 'Sales Operations', href: '/admin/orders' },
          { label: 'Orders', href: '/admin/orders' },
          { label: order.orderNumber, href: `/admin/orders/${order.id}` },
          { label: 'Record Dispatch' },
        ]}
        actions={
          <Link
            href={`/admin/orders/${order.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </Link>
        }
      />

      {formError && (
        <InlineAlert variant="error" title="Dispatch Error">
          {formError}
        </InlineAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Order Summary Ribbon */}
        <div className="bg-white border border-[#E8E5DF] p-4 text-xs grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
              Recipient
            </span>
            <span className="font-semibold text-[#141413] mt-0.5 block">
              {order.deliveryAddress.name}
            </span>
            <span className="text-[#706E6B]">{order.deliveryAddress.phone}</span>
          </div>

          <div>
            <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
              Delivery Destination
            </span>
            <span className="text-[#141413] mt-0.5 block">
              {order.deliveryAddress.city}, {order.deliveryAddress.state}
            </span>
            <span className="text-[#706E6B] font-mono">PIN: {order.deliveryAddress.pincode}</span>
          </div>

          <div>
            <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
              Garments in Parcel
            </span>
            <span className="font-medium text-[#141413] mt-0.5 block">
              {order.items.reduce((acc, it) => acc + it.quantity, 0)} units across {order.items.length} lines
            </span>
          </div>

          <div>
            <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
              Order Valuation
            </span>
            <span className="font-mono font-bold text-sm text-[#141413] mt-0.5 block">
              ₹{order.estimatedTotal.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Courier Details */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <Truck className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              1. Courier Partner & Air Waybill (AWB) Tracking
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Designated Courier Partner <span className="text-red-500">*</span>
              </label>
              <select
                value={courierName}
                onChange={(e) => handleCourierSelect(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                {COURIER_PARTNERS.map((cp) => (
                  <option key={cp.name} value={cp.name}>
                    {cp.name}
                  </option>
                ))}
              </select>
              {courierName === OTHERS_COURIER_OPTION && (
                <div className="mt-3">
                  <label
                    htmlFor="custom-delivery-partner-name"
                    className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5"
                  >
                    Enter Delivery Partner Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="custom-delivery-partner-name"
                    type="text"
                    required
                    value={customCourierName}
                    onChange={(e) => setCustomCourierName(e.target.value)}
                    placeholder="e.g. Local Courier, Professional Courier, Regional Delivery Service"
                    className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                AWB Tracking Barcode Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={trackingNumber}
                onChange={(e) => handleAwbChange(e.target.value)}
                placeholder="e.g. BDL-982184918"
                className="w-full text-sm font-mono uppercase border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none font-semibold"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Customer Direct Tracking Web Link
              </label>
              <input
                type="url"
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                placeholder="https://www.bluedart.com/tracking?trackNumber=..."
                className="w-full text-xs font-mono border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Estimated Doorstep Delivery Date
              </label>
              <input
                type="date"
                value={estimatedDeliveryAt}
                onChange={(e) => setEstimatedDeliveryAt(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Internal Dispatch / Courier Handover Note
              </label>
              <input
                type="text"
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
                placeholder="e.g. Blue Dart Van 12 pickup at 4:30 PM. Sealed with Tamper tape."
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Quality Checkpoints */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
            <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              2. Elavin Fulfillment Checkpoints
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-start gap-3 p-3 bg-[#FBFBF9] border border-[#E8E5DF] cursor-pointer">
              <input
                type="checkbox"
                checked={isGarmentInspected}
                onChange={(e) => setIsGarmentInspected(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-none accent-[#141413]"
              />
              <div>
                <p className="font-semibold text-[#141413]">
                  Garment Physical QC & Inspection Passed
                </p>
                <p className="text-[#706E6B] mt-0.5">
                  Weave, embroidery, hems, and sizing verified against order specifications. Luxury tags and security loops intact.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-[#FBFBF9] border border-[#E8E5DF] cursor-pointer">
              <input
                type="checkbox"
                checked={isBoxPackaged}
                onChange={(e) => setIsBoxPackaged(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-none accent-[#141413]"
              />
              <div>
                <p className="font-semibold text-[#141413]">
                  Signature Archival Packaging Sealed
                </p>
                <p className="text-[#706E6B] mt-0.5">
                  Garment folded in acid-free tissue paper, encased in signature Elavin keepsake box, sealed with security wax seal.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 bg-[#FBFBF9] border border-[#E8E5DF] cursor-pointer">
              <input
                type="checkbox"
                checked={isInvoiceEnclosed}
                onChange={(e) => setIsInvoiceEnclosed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-none accent-[#141413]"
              />
              <div>
                <p className="font-semibold text-[#141413]">
                  Statutory GST Tax Invoice Printed & Enclosed
                </p>
                <p className="text-[#706E6B] mt-0.5">
                  Physical copy of Tax Invoice and 7-day return concierge card enclosed in waterproof shipping pouch.
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href={`/admin/orders/${order.id}`}
            className="px-5 py-2.5 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isSubmitting || !trackingNumber.trim()}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] disabled:opacity-50 transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isSubmitting ? 'Recording Dispatch...' : 'Authorize Dispatch & Notify Customer'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

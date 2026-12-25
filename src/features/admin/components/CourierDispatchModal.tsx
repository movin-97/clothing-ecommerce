'use client';

// ==============================================================================
// ELAVIN FASHION HUB — In-Page Courier Dispatch Modal
// Reuses recordManualDispatch() (PACKED -> SHIPPED + automatic GST invoice)
// and validateTrackingUrl() (HTTPS safety only; AWB & URL are independent).
// ==============================================================================

import React, { useState } from 'react';
import { Truck } from 'lucide-react';
import { Modal, Button, toast } from '@/components/shared';
import { InlineAlert } from '@/components/admin';
import {
  recordManualDispatch,
  type AdminOrderDetail,
  type AdminManualDispatchPayload,
} from '@/features/admin/services/admin-order-service';
import { validateTrackingUrl } from '@/features/admin/utils/whatsapp-shipping';

const OTHERS_COURIER_OPTION = 'Others';

export const COURIER_PARTNERS = [
  { name: 'Blue Dart Express', trackingUrlTemplate: 'https://www.bluedart.com/tracking?trackNumber=' },
  { name: 'Delhivery Surface & Air', trackingUrlTemplate: 'https://www.delhivery.com/track/package/' },
  { name: 'DTDC Courier', trackingUrlTemplate: 'https://www.dtdc.in/tracking.asp?strCNNo=' },
  { name: 'Speed Post (India Post)', trackingUrlTemplate: 'https://www.indiapost.gov.in/_layouts/15/dpt.ept.track/track.aspx' },
  { name: 'Expressbees Logistics', trackingUrlTemplate: 'https://www.xpressbees.com/track?tracking_id=' },
  { name: 'Shadowfax Luxury Deliveries', trackingUrlTemplate: 'https://tracker.shadowfax.in/#/' },
  { name: 'Elavin Express Hand Delivery (Mumbai Concierge)', trackingUrlTemplate: '' },
  { name: OTHERS_COURIER_OPTION, trackingUrlTemplate: '' },
] as const;

const PREDEFINED_COURIER_NAMES = new Set<string>(
  COURIER_PARTNERS.filter((p) => p.name !== OTHERS_COURIER_OPTION).map((p) => p.name)
);

interface CourierDispatchModalProps {
  isOpen: boolean;
  order: AdminOrderDetail;
  onClose: () => void;
  onDispatched: () => Promise<void> | void;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDefaultEtaDateString(): string {
  return new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
}

export function CourierDispatchModal({
  isOpen,
  order,
  onClose,
  onDispatched,
}: CourierDispatchModalProps) {
  const [courierName, setCourierName] = useState<string>(() => {
    if (!order.courierName) return 'Blue Dart Express';
    return PREDEFINED_COURIER_NAMES.has(order.courierName)
      ? order.courierName
      : OTHERS_COURIER_OPTION;
  });
  const [customCourierName, setCustomCourierName] = useState<string>(() =>
    order.courierName && !PREDEFINED_COURIER_NAMES.has(order.courierName)
      ? order.courierName
      : ''
  );
  const [trackingNumber, setTrackingNumber] = useState<string>(order.trackingNumber || '');
  const [trackingUrl, setTrackingUrl] = useState<string>(order.trackingUrl || '');
  const [shipmentDate, setShipmentDate] = useState<string>(getTodayDateString);
  const [estimatedDeliveryAt, setEstimatedDeliveryAt] = useState<string>(getDefaultEtaDateString);
  const [dispatchNote, setDispatchNote] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleCourierSelect = (selectedName: string) => {
    setCourierName(selectedName);
    if (selectedName !== OTHERS_COURIER_OPTION) {
      const partner = COURIER_PARTNERS.find((p) => p.name === selectedName);
      if (partner?.trackingUrlTemplate && trackingNumber && !trackingUrl.trim()) {
        setTrackingUrl(`${partner.trackingUrlTemplate}${trackingNumber.trim()}`);
      }
    }
  };

  const handleAwbChange = (rawAwb: string) => {
    const formatted = rawAwb.toUpperCase().replace(/\s+/g, '');
    setTrackingNumber(formatted);
    if (!trackingUrl.trim()) {
      const partner = COURIER_PARTNERS.find((p) => p.name === courierName);
      if (partner?.trackingUrlTemplate && formatted) {
        setTrackingUrl(`${partner.trackingUrlTemplate}${formatted}`);
      }
    }
  };

  const handleSafeClose = () => {
    if (isSubmitting) return;
    setFormError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (order.orderStatus !== 'PACKED') {
      setFormError(
        `Dispatch can only be recorded for PACKED orders (current status: ${order.orderStatus.replace(/_/g, ' ')}).`
      );
      return;
    }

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
      setFormError('AWB / Tracking number is required.');
      return;
    }

    const safeTrackingUrl = validateTrackingUrl(trackingUrl);
    if (!safeTrackingUrl) {
      setFormError('Please enter a valid HTTPS tracking URL (e.g. https://...).');
      return;
    }

    if (!shipmentDate.trim()) {
      setFormError('Shipment date is required.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: AdminManualDispatchPayload = {
        courierName: effectiveCourierName,
        trackingNumber: trackingNumber.trim(),
        trackingUrl: safeTrackingUrl,
        dispatchedAt: new Date(`${shipmentDate}T12:00:00.000Z`).toISOString(),
        estimatedDeliveryAt: estimatedDeliveryAt
          ? new Date(`${estimatedDeliveryAt}T18:00:00.000Z`).toISOString()
          : undefined,
        note: dispatchNote.trim() || undefined,
      };

      await recordManualDispatch(order.id, payload);

      toast.success('Courier Dispatch Recorded', {
        description: `Order ${order.orderNumber} moved to SHIPPED via ${effectiveCourierName} (AWB: ${trackingNumber.trim()}).`,
      });

      await onDispatched();
      onClose();
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Failed to record dispatch. Please verify shipping and invoice details and retry.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleSafeClose}
      title="Record Courier Dispatch"
      description={`Save shipping details, transition ${order.orderNumber} from PACKED to SHIPPED, and automatically issue the GST tax invoice.`}
      size="lg"
      preventClose={isSubmitting}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSafeClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="courier-dispatch-modal-form"
            size="sm"
            disabled={isSubmitting}
            className="bg-[#141413] text-white hover:bg-[#2E2E2C] inline-flex items-center gap-1.5"
          >
            <Truck className="h-3.5 w-3.5" />
            <span>{isSubmitting ? 'Confirming Dispatch...' : 'Confirm Dispatch'}</span>
          </Button>
        </div>
      }
    >
      <form id="courier-dispatch-modal-form" onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <InlineAlert variant="error" title="Dispatch Validation Error">
            {formError}
          </InlineAlert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {/* Courier Partner */}
          <div className="sm:col-span-2">
            <label
              htmlFor="dispatch-courier-select"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
            >
              Courier / Delivery Partner <span className="text-red-600">*</span>
            </label>
            <select
              id="dispatch-courier-select"
              value={courierName}
              onChange={(e) => handleCourierSelect(e.target.value)}
              disabled={isSubmitting}
              className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
            >
              {COURIER_PARTNERS.map((cp) => (
                <option key={cp.name} value={cp.name}>
                  {cp.name}
                </option>
              ))}
            </select>
          </div>

          {/* Custom Courier Input when Others is selected */}
          {courierName === OTHERS_COURIER_OPTION && (
            <div className="sm:col-span-2">
              <label
                htmlFor="dispatch-custom-courier"
                className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
              >
                Enter Delivery Partner Name <span className="text-red-600">*</span>
              </label>
              <input
                id="dispatch-custom-courier"
                type="text"
                required
                value={customCourierName}
                onChange={(e) => setCustomCourierName(e.target.value)}
                disabled={isSubmitting}
                placeholder="e.g. Professional Courier, Local Dispatch"
                className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
              />
            </div>
          )}

          {/* AWB / Tracking Number */}
          <div>
            <label
              htmlFor="dispatch-awb-input"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
            >
              AWB / Tracking Number <span className="text-red-600">*</span>
            </label>
            <input
              id="dispatch-awb-input"
              type="text"
              required
              value={trackingNumber}
              onChange={(e) => handleAwbChange(e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. BDL982184918"
              className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs font-mono uppercase text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
            />
          </div>

          {/* Shipment Date */}
          <div>
            <label
              htmlFor="dispatch-date-input"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
            >
              Shipment Date <span className="text-red-600">*</span>
            </label>
            <input
              id="dispatch-date-input"
              type="date"
              required
              value={shipmentDate}
              onChange={(e) => setShipmentDate(e.target.value)}
              disabled={isSubmitting}
              className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
            />
          </div>

          {/* Tracking URL */}
          <div className="sm:col-span-2">
            <label
              htmlFor="dispatch-tracking-url"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
            >
              Tracking URL (HTTPS) <span className="text-red-600">*</span>
            </label>
            <input
              id="dispatch-tracking-url"
              type="url"
              required
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              disabled={isSubmitting}
              placeholder="https://www.bluedart.com/tracking?trackNumber=..."
              className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs font-mono text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
            />
            <p className="mt-1 text-[10px] text-[#706E6B]">
              AWB and tracking URL are stored independently. Any valid HTTPS courier link is accepted.
            </p>
          </div>

          {/* Optional Estimated Delivery Date */}
          <div>
            <label
              htmlFor="dispatch-eta-input"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
            >
              Estimated Delivery Date
            </label>
            <input
              id="dispatch-eta-input"
              type="date"
              value={estimatedDeliveryAt}
              onChange={(e) => setEstimatedDeliveryAt(e.target.value)}
              disabled={isSubmitting}
              className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
            />
          </div>

          {/* Optional Shipping Notes */}
          <div>
            <label
              htmlFor="dispatch-notes-input"
              className="block text-[10px] font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5"
            >
              Shipping Notes
            </label>
            <input
              id="dispatch-notes-input"
              type="text"
              value={dispatchNote}
              onChange={(e) => setDispatchNote(e.target.value)}
              disabled={isSubmitting}
              placeholder="Optional pickup / handover note"
              className="w-full h-10 border border-[#E8E5DF] bg-white px-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="border-t border-[#E8E5DF] pt-3 text-[11px] text-[#706E6B]">
          Confirming dispatch validates the order, issues the statutory GST Tax Invoice automatically (idempotent), and advances the status to <strong className="text-[#141413]">SHIPPED</strong>.
        </div>
      </form>
    </Modal>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MessageCircle, CheckCircle2, ExternalLink } from 'lucide-react';
import {
  Modal,
  Button,
  Textarea,
  Checkbox,
  FormError,
  toast,
} from '@/components/shared';
import type { CustomerOrder, DefectType, OrderItemDetail } from '../types';
import { submitReturnRequest } from '../services/order-service';
import { useBusinessSettings } from '@/features/store-settings/BusinessSettingsContext';
import { buildDefectReturnWhatsappUrl, isValidWhatsappNumber } from '@/lib/utils/whatsapp';

export interface ReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: CustomerOrder;
  initialItem?: OrderItemDetail | null;
  onSuccess: () => void;
}

const DEFECT_TYPES: Array<{ value: DefectType; label: string }> = [
  { value: 'DAMAGED_ITEM', label: 'Product Received Damaged / Torn' },
  { value: 'MANUFACTURING_DEFECT', label: 'Manufacturing Defect' },
  { value: 'WRONG_ITEM', label: 'Wrong Item Delivered' },
  { value: 'MISSING_PARTS', label: 'Missing Garment / Accessory' },
];

const CONCISE_POLICY_COPY =
  'Defect-related returns are accepted only for products received in defective or damaged condition. A complete, continuous unboxing video is required for verification. After submitting your request, send the video through our official WhatsApp support number. Approval and refunds are subject to verification.';

export const ReturnModal: React.FC<ReturnModalProps> = ({
  isOpen,
  onClose,
  order,
  initialItem = null,
  onSuccess,
}) => {
  const { whatsappSupportNumber } = useBusinessSettings();

  const [selectedSku, setSelectedSku] = useState<string>(
    initialItem?.sku || order.items[0]?.sku || ''
  );
  const [defectType, setDefectType] = useState<DefectType>('DAMAGED_ITEM');
  const [details, setDetails] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<{
    requestId: string;
    requestNumber: string;
    itemName: string;
  } | null>(null);

  const selectedItem =
    order.items.find((i) => i.sku === selectedSku) || order.items[0] || null;
  const orderReference = `ORD-${order.id.slice(0, 8).toUpperCase()}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedItem) {
      setError('Please select an eligible delivered item.');
      return;
    }

    if (!details.trim() || details.trim().length < 10) {
      setError('Please describe the defect in at least 10 characters.');
      return;
    }

    if (!acceptedPolicies) {
      setError(
        'Please confirm that the product arrived defective/damaged and accept the Return Policy and Privacy Policy.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const defectLabel =
        DEFECT_TYPES.find((d) => d.value === defectType)?.label || 'Defective or damaged item';
      const result = await submitReturnRequest({
        orderId: order.id,
        items: [selectedItem],
        defectType,
        reason: `${defectLabel}: ${details.trim()}`,
        customerNotes: details.trim(),
        hasUnboxingVideoConfirmed: true,
      });

      toast.success('Return Request Submitted', {
        description: `Reference ${result.requestNumber} created.`,
      });

      setSubmittedRequest({
        requestId: result.requestId,
        requestNumber: result.requestNumber,
        itemName: selectedItem.name,
      });
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit defect return request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappUrl = submittedRequest
    ? buildDefectReturnWhatsappUrl({
        whatsappNumber: whatsappSupportNumber,
        orderNumber: orderReference,
        requestNumber: submittedRequest.requestNumber,
        productName: submittedRequest.itemName,
      })
    : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={submittedRequest ? 'Send Unboxing Video on WhatsApp' : 'Request Defect Return'}
      size="md"
    >
      {submittedRequest ? (
        <div className="space-y-4">
          <div className="border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 flex items-start gap-2.5 text-xs">
            <CheckCircle2 className="h-4 w-4 text-[#047857] shrink-0 mt-0.5" />
            <div className="space-y-1 text-[#065F46]">
              <p className="font-medium">
                Request {submittedRequest.requestNumber} submitted for Order {orderReference}
              </p>
              <p className="text-[#047857]">
                Please send your complete unboxing video via WhatsApp quoting{' '}
                <strong className="font-mono">{orderReference}</strong> and{' '}
                <strong className="font-mono">{submittedRequest.requestNumber}</strong>.
              </p>
            </div>
          </div>

          {whatsappUrl && isValidWhatsappNumber(whatsappSupportNumber) ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 bg-[#141413] px-4 py-3 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#2a2a28] transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Send Video on WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <div className="border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
              Official WhatsApp support number is not configured yet. Please reach out via{' '}
              <Link href="/contact" className="underline">
                Contact Support
              </Link>{' '}
              with reference <strong className="font-mono">{submittedRequest.requestNumber}</strong>.
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-[#E8E5DF]">
            <Button variant="secondary" size="sm" type="button" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <FormError error={error} />}

          {/* Item Selector */}
          <div>
            <label
              htmlFor="defect-return-item"
              className="block text-xs font-medium text-[#141413] mb-1.5"
            >
              Delivered Item *
            </label>
            <select
              id="defect-return-item"
              value={selectedItem?.sku || ''}
              onChange={(e) => setSelectedSku(e.target.value)}
              disabled={isSubmitting}
              className="w-full border border-[#E8E5DF] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              {order.items.map((item) => (
                <option key={`${item.sku}-${item.selectedSize}`} value={item.sku}>
                  {item.name} (Size: {item.selectedSize}, Color: {item.selectedColor})
                </option>
              ))}
            </select>
          </div>

          {/* Defect Category */}
          <div>
            <label
              htmlFor="defect-return-category"
              className="block text-xs font-medium text-[#141413] mb-1.5"
            >
              Defect Category *
            </label>
            <select
              id="defect-return-category"
              value={defectType}
              onChange={(e) => setDefectType(e.target.value as DefectType)}
              disabled={isSubmitting}
              className="w-full border border-[#E8E5DF] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              {DEFECT_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Required Defect Description */}
          <Textarea
            label="Defect Description *"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Briefly describe the defect or damage..."
            rows={3}
            required
            disabled={isSubmitting}
          />

          {/* Concise Policy Copy */}
          <p className="border border-[#E8E5DF] bg-[#FBFBF9] p-3 text-[11px] text-[#52504D] leading-relaxed">
            {CONCISE_POLICY_COPY}
          </p>

          {/* Confirmation & Policy Links */}
          <div className="space-y-2">
            <Checkbox
              label="I confirm this product arrived defective or damaged, I have a complete unboxing video for WhatsApp verification, and I accept the Return Policy and Privacy Policy."
              checked={acceptedPolicies}
              onChange={(e) => setAcceptedPolicies(e.target.checked)}
              disabled={isSubmitting}
            />
            <div className="flex flex-wrap items-center gap-4 pl-6 text-[11px]">
              <Link
                href="/returns"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#9E8975] underline underline-offset-2 hover:text-[#141413]"
              >
                Read Return Policy
              </Link>
              <Link
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#9E8975] underline underline-offset-2 hover:text-[#141413]"
              >
                Read Privacy Policy
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8E5DF]">
            <Button variant="ghost" size="sm" type="button" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              isLoading={isSubmitting}
              loadingText="Submitting..."
            >
              Submit Return Request
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

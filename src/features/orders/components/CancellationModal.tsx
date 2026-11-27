'use client';

import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { Button, Spinner, toast } from '@/components/shared';
import { submitCancellationRequest } from '../services/order-service';

interface CancellationModalProps {
  orderId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const CANCELLATION_REASONS = [
  'Ordered wrong size or color variant',
  'Want to change delivery address',
  'Found alternative product / want to reorder',
  'Delivery timeline longer than expected',
  'Placed order by mistake',
  'Other reasons',
];

export function CancellationModal({
  orderId,
  isOpen,
  onClose,
  onSuccess,
}: CancellationModalProps) {
  const [reason, setReason] = useState(CANCELLATION_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return;

    setIsSubmitting(true);
    try {
      const res = await submitCancellationRequest({
        orderId,
        reason,
        customerNotes: notes.trim() || undefined,
      });

      toast.success('Cancellation Request Submitted', {
        description: res.message,
      });
      onSuccess();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit cancellation request';
      toast.error('Submission Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-md bg-white border border-[#E8E5DF] p-6 shadow-xl relative"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-modal-title"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="absolute right-4 top-4 p-1 text-[#706E6B] hover:text-[#141413] transition"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-4">
          <div>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-medium">
              Order Modification
            </span>
            <h2 id="cancel-modal-title" className="font-serif text-xl text-[#141413]">
              Request Order Cancellation
            </h2>
          </div>

          <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Cancellation is permitted prior to dispatch. Submitting this request will pause fulfillment and alert our concierge team.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="cancel-reason" className="block text-xs font-medium text-[#141413] mb-1.5">
                Primary Reason for Cancellation *
              </label>
              <select
                id="cancel-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
                className="w-full border border-[#E8E5DF] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                required
              >
                {CANCELLATION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cancel-notes" className="block text-xs font-medium text-[#141413] mb-1.5">
                Additional Notes (Optional)
              </label>
              <textarea
                id="cancel-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSubmitting}
                rows={3}
                placeholder="Please share any specific details or preferences..."
                className="w-full border border-[#E8E5DF] bg-white p-3 text-xs text-[#141413] placeholder-[#9E8975] focus:border-[#141413] focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Keep Order
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Spinner size="sm" /> Submitting...
                  </span>
                ) : (
                  'Confirm Request'
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { X, AlertCircle, Upload, Check, Trash2, Video } from 'lucide-react';
import { Button, Spinner, toast } from '@/components/shared';
import type { CustomerOrder, OrderItemDetail } from '../types';
import {
  submitReturnRequest,
  uploadReturnEvidencePhoto,
  uploadReturnUnboxingVideo,
} from '../services/order-service';

interface ReturnModalProps {
  order: CustomerOrder;
  userId: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const RETURN_REASONS = [
  'Defective fabric / weaving flaw',
  'Incorrect size / silhouette fit issue',
  'Garment color / texture differs from images',
  'Incorrect item received in shipment',
  'Late delivery arrival',
  'Other reason',
];

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ReturnModal({
  order,
  userId,
  isOpen,
  onClose,
  onSuccess,
}: ReturnModalProps) {
  const [selectedQtyByKey, setSelectedQtyByKey] = useState<Record<string, number>>(() => {
    if (order.items.length === 0) return {};
    const first = order.items[0];
    const key = `${first.sku}__${first.selectedSize}`;
    return { [key]: first.quantity };
  });
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [unboxingVideoUrl, setUnboxingVideoUrl] = useState<string>('');
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const getItemKey = (item: OrderItemDetail) => `${item.sku}__${item.selectedSize}`;

  const toggleItemSelection = (item: OrderItemDetail) => {
    const key = getItemKey(item);
    setSelectedQtyByKey((prev) => {
      if (prev[key]) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: item.quantity };
    });
  };

  const updateItemQty = (item: OrderItemDetail, delta: number) => {
    const key = getItemKey(item);
    setSelectedQtyByKey((prev) => {
      const current = prev[key] || item.quantity;
      const next = Math.min(item.quantity, Math.max(1, current + delta));
      return { ...prev, [key]: next };
    });
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (file.size > 50 * 1024 * 1024) {
      toast.error('Video Too Large', {
        description: 'Unboxing video must be under 50 MB.',
      });
      return;
    }

    setIsUploadingVideo(true);
    try {
      const storagePath = await uploadReturnUnboxingVideo(userId, order.id, file);
      setUnboxingVideoUrl(storagePath);
      toast.success('Unboxing Video Attached', {
        description: 'Continuous unboxing video proof uploaded for Admin verification.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video upload failed';
      toast.error('Upload Error', { description: msg });
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (file.size > 8 * 1024 * 1024) {
      toast.error('File Too Large', {
        description: 'Photo evidence must be under 8 MB.',
      });
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const storagePath = await uploadReturnEvidencePhoto(userId, order.id, file);
      setUploadedPhotos((prev) => [...prev, storagePath]);
      toast.success('Photo Attached', {
        description: 'Evidence successfully uploaded to secure client storage.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      toast.error('Upload Error', { description: msg });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const removePhoto = (index: number) => {
    setUploadedPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const selectedItems: OrderItemDetail[] = order.items
    .filter((item) => Boolean(selectedQtyByKey[getItemKey(item)]))
    .map((item) => {
      const qty = selectedQtyByKey[getItemKey(item)] || item.quantity;
      const unitValue = item.quantity > 0 ? item.lineTotal / item.quantity : item.price;
      const proratedLineTotal = Math.round(unitValue * qty);
      return {
        ...item,
        quantity: qty,
        lineTotal: proratedLineTotal,
      };
    });

  const estimatedRefund = selectedItems.reduce((sum, item) => sum + item.lineTotal, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      toast.error('No Item Selected', {
        description: 'Please select at least one garment to return.',
      });
      return;
    }
    if (!unboxingVideoUrl.trim()) {
      toast.error('Unboxing Video Required', {
        description: 'Please upload your continuous unboxing video proof before submitting.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitReturnRequest({
        orderId: order.id,
        items: selectedItems,
        reason,
        customerNotes: notes.trim() || undefined,
        photos: uploadedPhotos,
        unboxingVideoUrl: unboxingVideoUrl.trim(),
      });

      toast.success('Return Request Logged', {
        description: res.message,
      });
      onSuccess();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Return submission failed';
      toast.error('Submission Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div
        className="w-full max-w-lg bg-white border border-[#E8E5DF] p-6 shadow-xl relative my-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="return-modal-title"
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

        <div className="space-y-5">
          <div>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-medium">
              Client Service
            </span>
            <h2 id="return-modal-title" className="font-serif text-xl text-[#141413]">
              Initiate Return Request
            </h2>
            <p className="text-xs text-[#706E6B] mt-0.5">
              Order #{order.id.slice(0, 8).toUpperCase()} · 7-Day Complimentary Return
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Item Selection */}
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-2">
                Select Garments to Return *
              </label>
              <div className="space-y-2 max-h-56 overflow-y-auto border border-[#E8E5DF] p-2">
                {order.items.map((item) => {
                  const key = getItemKey(item);
                  const chosenQty = selectedQtyByKey[key] || 0;
                  const isChecked = chosenQty > 0;
                  const unitValue = item.quantity > 0 ? item.lineTotal / item.quantity : item.price;
                  const displayTotal = isChecked ? Math.round(unitValue * chosenQty) : item.lineTotal;

                  return (
                    <div
                      key={key}
                      className={`p-2 border transition space-y-2 ${
                        isChecked
                          ? 'border-[#141413] bg-[#FBFBF9]'
                          : 'border-transparent hover:bg-[#F4F1EA]/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleItemSelection(item)}
                        className="w-full text-left flex items-center gap-3"
                      >
                        <div
                          className={`h-4 w-4 border flex items-center justify-center shrink-0 ${
                            isChecked ? 'bg-[#141413] border-[#141413] text-white' : 'border-[#9E8975]'
                          }`}
                        >
                          {isChecked && <Check className="h-3 w-3" />}
                        </div>
                        <div className="relative h-12 w-10 shrink-0 bg-[#F4F1EA] overflow-hidden">
                          <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            className="object-cover"
                            sizes="40px"
                          />
                        </div>
                        <div className="flex-1 min-w-0 text-xs">
                          <p className="font-medium text-[#141413] truncate">{item.name}</p>
                          <p className="text-[#706E6B]">
                            Size: {item.selectedSize} · Ordered Qty: {item.quantity}
                          </p>
                        </div>
                        <span className="text-xs font-sans font-medium tabular-nums text-[#141413] shrink-0">
                          {formatINR(displayTotal)}
                        </span>
                      </button>

                      {isChecked && item.quantity > 1 && (
                        <div className="flex items-center justify-between pl-7 pt-1 border-t border-[#E8E5DF]/70 text-[11px]">
                          <span className="text-[#706E6B]">Return Quantity:</span>
                          <div className="inline-flex items-center border border-[#E8E5DF] bg-white">
                            <button
                              type="button"
                              onClick={() => updateItemQty(item, -1)}
                              disabled={chosenQty <= 1}
                              className="px-2 py-0.5 text-[#141413] disabled:opacity-40"
                              aria-label="Decrease return quantity"
                            >
                              -
                            </button>
                            <span className="px-2.5 py-0.5 font-mono font-medium text-[#141413]">
                              {chosenQty} / {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateItemQty(item, 1)}
                              disabled={chosenQty >= item.quantity}
                              className="px-2 py-0.5 text-[#141413] disabled:opacity-40"
                              aria-label="Increase return quantity"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Reason Selection */}
            <div>
              <label htmlFor="return-reason" className="block text-xs font-medium text-[#141413] mb-1.5">
                Reason for Return *
              </label>
              <select
                id="return-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
                className="w-full border border-[#E8E5DF] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                required
              >
                {RETURN_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Mandatory Unboxing Video Proof */}
            <div className="p-3.5 border border-[#141413] bg-[#F4F1EA]/60 space-y-2">
              <label className="block text-xs font-semibold text-[#141413]">
                Continuous Unboxing Video Proof * (Mandatory)
              </label>
              <p className="text-[11px] text-[#55534E] leading-relaxed">
                Upload a continuous, unedited unboxing video clearly showing the sealed outer package and the product received (Max 50 MB, MP4/WebM/MOV). Requests without unboxing video proof are not eligible.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 border border-[#141413] bg-white text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition">
                  <Video className="h-3.5 w-3.5" />
                  {isUploadingVideo ? 'Uploading Video...' : unboxingVideoUrl ? 'Replace Unboxing Video' : 'Upload Unboxing Video'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/*"
                    onChange={handleVideoUpload}
                    disabled={isUploadingVideo || isSubmitting}
                    className="hidden"
                  />
                </label>
                {isUploadingVideo && <Spinner size="sm" />}
              </div>

              {unboxingVideoUrl && (
                <div className="flex items-center justify-between gap-2 bg-white border border-[#E8E5DF] px-2.5 py-1.5 text-[11px] text-emerald-800">
                  <span className="truncate font-medium">
                    Attached: {unboxingVideoUrl.split('/').pop()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setUnboxingVideoUrl('')}
                    className="text-[#991B1B] hover:text-[#B91C1C] shrink-0 cursor-pointer"
                    aria-label="Remove unboxing video"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* 4. Photo Evidence */}
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                Attach Garment Photo (Optional)
              </label>
              <p className="text-[10px] text-[#706E6B] mb-2">
                Helps expedite quality review for damaged or defective garments (Max 8 MB, JPEG/PNG/WebP).
              </p>

              <div className="flex items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 border border-dashed border-[#9E8975] text-xs text-[#141413] hover:bg-[#F4F1EA] transition">
                  <Upload className="h-3.5 w-3.5" />
                  {isUploadingPhoto ? 'Uploading...' : 'Choose Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileUpload}
                    disabled={isUploadingPhoto || isSubmitting}
                    className="hidden"
                  />
                </label>
                {isUploadingPhoto && <Spinner size="sm" />}
              </div>

              {uploadedPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {uploadedPhotos.map((path, idx) => (
                    <div
                      key={path}
                      className="flex items-center gap-1.5 bg-[#F4F1EA] px-2 py-1 text-[11px] text-[#141413]"
                    >
                      <span className="truncate max-w-[150px]">{path.split('/').pop()}</span>
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        className="text-[#991B1B] hover:text-[#B91C1C]"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Notes */}
            <div>
              <label htmlFor="return-notes" className="block text-xs font-medium text-[#141413] mb-1.5">
                Additional Notes
              </label>
              <textarea
                id="return-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSubmitting}
                rows={2}
                placeholder="Mention specific fit details, packaging status, etc."
                className="w-full border border-[#E8E5DF] bg-white p-2.5 text-xs text-[#141413] placeholder-[#9E8975] focus:border-[#141413] focus:outline-none resize-none"
              />
            </div>

            {/* Refund Estimate */}
            <div className="p-3 bg-[#FBFBF9] border border-[#E8E5DF] flex items-center justify-between text-xs">
              <span className="text-[#706E6B]">Estimated Refund Value:</span>
              <span className="font-sans text-base font-bold tabular-nums text-[#141413]">
                {formatINR(estimatedRefund)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                loadingText="Processing..."
                disabled={isSubmitting || isUploadingVideo || selectedItems.length === 0 || !unboxingVideoUrl}
              >
                Submit Return Request
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

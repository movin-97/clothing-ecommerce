'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { X, Check, Video, Trash2 } from 'lucide-react';
import { Button, Spinner, toast } from '@/components/shared';
import type { CustomerOrder } from '../types';
import {
  submitExchangeRequest,
  uploadReturnUnboxingVideo,
  fetchAvailableExchangeSizes,
} from '../services/order-service';

interface ExchangeModalProps {
  order: CustomerOrder;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AVAILABLE_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const EXCHANGE_REASONS = [
  'Garment is too snug in the bust/waist',
  'Garment is too loose / requires smaller silhouette',
  'Hemline or sleeve length adjustment desired',
  'Prefer a more relaxed fit drape',
  'Other size/measurement reason',
];

export function ExchangeModal({
  order,
  isOpen,
  onClose,
  onSuccess,
}: ExchangeModalProps) {
  const [selectedSku, setSelectedSku] = useState<string>(
    order.items.length > 0 ? order.items[0].sku : ''
  );
  const [exchangeQty, setExchangeQty] = useState<number>(1);
  const [requestedSize, setRequestedSize] = useState<string>('');
  const [reason, setReason] = useState(EXCHANGE_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [unboxingVideoUrl, setUnboxingVideoUrl] = useState('');
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inStockSizes, setInStockSizes] = useState<Record<string, number> | null>(null);
  const [isCheckingStock, setIsCheckingStock] = useState(false);

  const currentItem = order.items.find((i) => i.sku === selectedSku) || order.items[0];
  const currentSku = currentItem?.sku || '';

  useEffect(() => {
    if (!isOpen || !currentSku) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setIsCheckingStock(true);
    });
    fetchAvailableExchangeSizes(currentSku)
      .then((rows) => {
        if (!active) return;
        const map: Record<string, number> = {};
        for (const r of rows) {
          map[r.size.toUpperCase()] = r.availableStock;
        }
        setInStockSizes(map);
      })
      .finally(() => {
        if (active) setIsCheckingStock(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, currentSku]);

  if (!isOpen) return null;

  const maxQty = Math.max(1, currentItem?.quantity || 1);
  const boundedQty = Math.min(maxQty, Math.max(1, exchangeQty));
  const eligibleSizes = AVAILABLE_SIZES.filter((sz) => {
    if (currentItem && sz === currentItem.selectedSize) return false;
    if (inStockSizes === null) return true;
    return (inStockSizes[sz.toUpperCase()] ?? 0) >= boundedQty;
  });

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
      const storagePath = await uploadReturnUnboxingVideo(order.customerId, order.id, file);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;
    if (!requestedSize) {
      toast.error('Size Required', {
        description: 'Please select your desired replacement size.',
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
      const unitValue =
        currentItem.quantity > 0 ? currentItem.lineTotal / currentItem.quantity : currentItem.price;
      const res = await submitExchangeRequest({
        orderId: order.id,
        items: [
          {
            ...currentItem,
            quantity: boundedQty,
            lineTotal: Math.round(unitValue * boundedQty),
          },
        ],
        reason,
        requestedExchangeSize: requestedSize,
        customerNotes: notes.trim() || undefined,
        unboxingVideoUrl: unboxingVideoUrl.trim(),
      });

      toast.success('Exchange Logged', {
        description: res.message,
      });
      onSuccess();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Exchange request failed';
      toast.error('Submission Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div
        className="w-full max-w-lg bg-white border border-[#E8E5DF] p-6 shadow-xl relative"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exchange-modal-title"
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
              Complimentary Tailoring & Sizing
            </span>
            <h2 id="exchange-modal-title" className="font-serif text-xl text-[#141413]">
              Request Size Exchange
            </h2>
            <p className="text-xs text-[#706E6B] mt-0.5">
              Order #{order.id.slice(0, 8).toUpperCase()}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1. Item to exchange */}
            <div>
              <label className="block text-xs font-medium text-[#141413] mb-2">
                Select Item to Exchange *
              </label>
              <div className="space-y-2">
                {order.items.map((item) => {
                  const isSelected = selectedSku === item.sku;
                  return (
                    <button
                      type="button"
                      key={item.sku}
                      onClick={() => {
                        setSelectedSku(item.sku);
                        setExchangeQty(1);
                        setRequestedSize('');
                      }}
                      className={`w-full text-left flex items-center gap-3 p-2.5 border transition ${
                        isSelected
                          ? 'border-[#141413] bg-[#FBFBF9] ring-1 ring-[#141413]'
                          : 'border-[#E8E5DF] hover:bg-[#F4F1EA]/50'
                      }`}
                    >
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
                        <p className="text-[#706E6B]">Current Size: <span className="font-semibold text-[#141413]">{item.selectedSize}</span> · {item.selectedColor}</p>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-[#141413] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Replacement Size Options */}
            {maxQty > 1 && (
              <div className="flex items-center justify-between text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2">
                <span className="font-medium text-[#141413]">Quantity to Exchange:</span>
                <div className="inline-flex items-center border border-[#E8E5DF] bg-white">
                  <button
                    type="button"
                    onClick={() => setExchangeQty((q) => Math.max(1, q - 1))}
                    disabled={boundedQty <= 1}
                    className="px-2.5 py-1 text-[#141413] disabled:opacity-40"
                    aria-label="Decrease exchange quantity"
                  >
                    -
                  </button>
                  <span className="px-3 py-1 font-mono font-medium text-[#141413]">
                    {boundedQty} / {maxQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExchangeQty((q) => Math.min(maxQty, q + 1))}
                    disabled={boundedQty >= maxQty}
                    className="px-2.5 py-1 text-[#141413] disabled:opacity-40"
                    aria-label="Increase exchange quantity"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1.5">
                Choose Replacement Size (Same Product &amp; Color Only) *
              </label>
              {isCheckingStock ? (
                <p className="text-xs text-[#706E6B] py-2">Checking live size availability...</p>
              ) : eligibleSizes.length === 0 ? (
                <div className="p-3 border border-amber-200 bg-amber-50 text-xs text-amber-900">
                  No alternative sizes are currently available in inventory for this garment and color.
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-2">
                  {eligibleSizes.map((sz) => {
                    const isChosen = requestedSize === sz;
                    return (
                      <button
                        type="button"
                        key={sz}
                        onClick={() => setRequestedSize(sz)}
                        className={`py-2 text-xs font-medium border text-center transition ${
                          isChosen
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#E8E5DF] bg-white text-[#141413] hover:border-[#141413]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-2.5 bg-[#FBFBF9] border border-[#E8E5DF] text-[11px] text-[#706E6B] leading-relaxed">
              <strong className="text-[#141413]">Size Exchange Policy:</strong> Elavin Fashion Hub offers size exchange only for eligible delivered orders (same product and color). Normal product returns or refunds are not supported. Admin approval and quality inspection are required.
            </div>

            {/* 3. Reason */}
            <div>
              <label htmlFor="exchange-reason" className="block text-xs font-medium text-[#141413] mb-1.5">
                Reason for Size Exchange *
              </label>
              <select
                id="exchange-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSubmitting}
                className="w-full border border-[#E8E5DF] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                required
              >
                {EXCHANGE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Mandatory Unboxing Video Proof */}
            <div className="p-3.5 border border-[#141413] bg-[#F4F1EA]/60 space-y-2">
              <label className="block text-xs font-semibold text-[#141413]">
                Continuous Unboxing Video Proof * (Mandatory)
              </label>
              <p className="text-[11px] text-[#55534E] leading-relaxed">
                Upload a continuous unboxing video showing the sealed package and garment received (Max 50 MB).
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 border border-[#141413] bg-white text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition">
                  <Video className="h-3.5 w-3.5" />
                  {isUploadingVideo ? 'Uploading Video...' : unboxingVideoUrl ? 'Replace Video' : 'Upload Unboxing Video'}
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

            {/* 5. Notes */}
            <div>
              <label htmlFor="exchange-notes" className="block text-xs font-medium text-[#141413] mb-1.5">
                Fit Specifications / Tailoring Notes
              </label>
              <textarea
                id="exchange-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isSubmitting}
                rows={2}
                placeholder="E.g. Bust fit is perfect but hip area requires extra ease..."
                className="w-full border border-[#E8E5DF] bg-white p-2.5 text-xs text-[#141413] placeholder-[#9E8975] focus:border-[#141413] focus:outline-none resize-none"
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
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                loadingText="Processing..."
                disabled={isSubmitting || isUploadingVideo || !requestedSize || !unboxingVideoUrl}
              >
                Request Size Exchange
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Compact Destructive Confirmation Dialog
// Strictly compliant with Master Prompt UI Policy: Used only for immediate,
// sensitive or irreversible destructive actions.
// ==============================================================================

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button, Spinner } from '@/components/shared';

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  entityName?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
}

export function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  entityName,
  confirmLabel = 'Confirm Action',
  cancelLabel = 'Cancel',
  isDestructive = true,
  isLoading = false,
}: ConfirmationDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  // Lock background scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141413]/60 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md bg-white border border-[#E8E5DF] shadow-xl p-6 space-y-4 animate-in zoom-in-95 duration-200 relative"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          className="absolute top-4 right-4 text-[#706E6B] hover:text-[#141413] transition p-1"
          aria-label="Close dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div
            className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
              isDestructive
                ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                : 'bg-[#FEFCE8] text-[#854D0E] border border-[#FEF08A]'
            }`}
          >
            <AlertTriangle className="h-5 w-5 stroke-[1.75]" />
          </div>

          <div className="space-y-1.5 flex-1 pr-4">
            <h3 id="confirm-dialog-title" className="font-sans text-base text-[#141413] font-semibold leading-snug">
              {title}
            </h3>
            {entityName && (
              <p className="text-xs font-mono font-medium text-[#141413] bg-[#FBFBF9] p-1.5 border border-[#E8E5DF] truncate">
                {entityName}
              </p>
            )}
            <p className="text-xs text-[#706E6B] leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E8E5DF]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`inline-flex items-center justify-center px-4 py-2 text-xs font-medium transition disabled:opacity-50 ${
              isDestructive
                ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B] active:bg-[#7F1D1D]'
                : 'bg-[#141413] text-white hover:bg-[#2A2A28] active:bg-[#000000]'
            }`}
          >
            {isLoading ? (
              <span className="flex items-center gap-1.5">
                <Spinner size="sm" />
                <span>Processing...</span>
              </span>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

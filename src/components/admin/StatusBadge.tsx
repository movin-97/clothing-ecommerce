'use client';

import React from 'react';

export type StatusBadgeType =
  | 'product'
  | 'stock'
  | 'order'
  | 'payment'
  | 'procurement'
  | 'return'
  | 'coupon'
  | 'general';

interface StatusBadgeProps {
  status: string;
  type?: StatusBadgeType;
  size?: 'sm' | 'md';
  className?: string;
}

export function StatusBadge({
  status,
  type = 'general',
  size = 'md',
  className = '',
}: StatusBadgeProps) {
  const normalized = (status || '').toUpperCase().trim();

  let style = 'bg-[#F4F1EA] text-[#706E6B] border-[#E8E5DF]';
  let dotColor = 'bg-[#706E6B]';

  // Green / Success states
  if (
    [
      'PUBLISHED',
      'IN_STOCK',
      'PAID',
      'PAID_CAPTURED',
      'DELIVERED',
      'ACTIVE',
      'FULLY_RECEIVED',
      'APPROVED',
      'COMPLETED',
      'ACCEPTED',
      'SUCCESS',
      'SUCCESSFUL',
    ].includes(normalized)
  ) {
    style = 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]';
    dotColor = 'bg-[#059669]';
  }
  // Amber / Pending / In-progress states
  else if (
    [
      'DRAFT',
      'LOW_STOCK',
      'AUTHORIZED',
      'PENDING',
      'PENDING_PAYMENT',
      'REQUESTED',
      'ALLOCATED',
      'PACKED',
      'ORDERED',
      'PARTIALLY_RECEIVED',
      'PARTIALLY_PAID',
      'UNDER_REVIEW',
      'PROCESSING',
      'DISPATCHED',
      'SHIPPED',
      'OUT_FOR_DELIVERY',
    ].includes(normalized)
  ) {
    style = 'bg-[#FEFCE8] text-[#854D0E] border-[#FEF08A]';
    dotColor = 'bg-[#D97706]';
  }
  // Red / Failed / Cancelled states
  else if (
    [
      'OUT_OF_STOCK',
      'FAILED',
      'CANCELLED',
      'CLOSED',
      'REJECTED',
      'SUSPENDED',
      'FLAGGED_RTO',
      'DAMAGED',
      'UNPAID',
    ].includes(normalized)
  ) {
    style = 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
    dotColor = 'bg-[#DC2626]';
  }
  // Purple / Return states
  else if (['RETURN_INITIATED', 'RETURNED', 'RTO_INITIATED', 'RTO_DELIVERED', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(normalized)) {
    style = 'bg-[#FAF5FF] text-[#6B21A8] border-[#E9D5FF]';
    dotColor = 'bg-[#7C3AED]';
  }
  else if (normalized === 'REFUND_PROCESSING') {
    style = 'bg-[#FEFCE8] text-[#854D0E] border-[#FEF08A]';
    dotColor = 'bg-[#D97706]';
  }
  // Grey / Archived states
  else if (['ARCHIVED', 'INACTIVE'].includes(normalized)) {
    style = 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]';
    dotColor = 'bg-[#6B7280]';
  }

  const sizeClasses = size === 'sm'
    ? 'px-2 py-0.5 text-[10px]'
    : 'px-2.5 py-0.5 text-xs';

  const formatText = (text: string) => {
    if (text === 'PAID_CAPTURED') return 'Paid / Captured';
    return text.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium border rounded-xs tracking-wide shrink-0 ${sizeClasses} ${style} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{formatText(status)}</span>
    </span>
  );
}

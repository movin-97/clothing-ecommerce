'use client';

import React from 'react';
import type { OrderStatus, PaymentStatus } from '@/types';
import type { RefundStatus, OrderRequestStatus } from '../types';

interface OrderStatusBadgeProps {
  status: OrderStatus | PaymentStatus | RefundStatus | OrderRequestStatus | string;
  type?: 'order' | 'payment' | 'refund' | 'request';
  className?: string;
}

export function OrderStatusBadge({
  status,
  type = 'order',
  className = '',
}: OrderStatusBadgeProps) {
  let label = status.replace(/_/g, ' ');
  let colorClass = 'bg-[#F4F1EA] text-[#706E6B] border-[#E8E5DF]';

  switch (status) {
    case 'CONFIRMED':
    case 'PAID':
    case 'COMPLETED':
    case 'APPROVED':
    case 'DELIVERED':
      colorClass = 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]';
      break;

    case 'ORDER_PLACED':
    case 'PROCESSING':
    case 'UNDER_REVIEW':
    case 'RECEIVED':
    case 'INSPECTED':
    case 'ALLOCATED':
    case 'PACKED':
    case 'AUTHORIZED':
      colorClass = 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]';
      break;

    case 'SHIPPED':
    case 'OUT_FOR_DELIVERY':
      colorClass = 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
      break;

    case 'PENDING':
    case 'PENDING_PAYMENT':
    case 'VERIFICATION_PENDING':
    case 'REQUESTED':
    case 'REFUND_PENDING':
      colorClass = 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
      break;

    case 'CANCELLED':
    case 'DELIVERY_FAILED':
    case 'FAILED':
    case 'REFUND_FAILED':
    case 'REJECTED':
      colorClass = 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
      break;

    case 'RETURN_INITIATED':
    case 'RETURNED':
    case 'RTO_INITIATED':
    case 'RTO_DELIVERED':
      colorClass = 'bg-[#FAF5FF] text-[#6B21A8] border-[#E9D5FF]';
      break;

    case 'NONE':
      return null;
  }

  // Format label for display
  if (status === 'OUT_FOR_DELIVERY') label = 'Out For Delivery';
  else if (status === 'PENDING_PAYMENT') label = 'Pending Payment';
  else if (status === 'UNDER_REVIEW') label = 'Under Review';
  else if (status === 'RETURN_INITIATED') label = 'Return Initiated';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border rounded-none ${colorClass} ${className}`}
    >
      {label}
    </span>
  );
}

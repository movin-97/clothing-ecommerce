// ==============================================================================
// ELAVIN FASHION HUB — Customer Order & Tracking Domain Types
// ==============================================================================

import type { OrderStatus, PaymentStatus, AddressObject } from '@/types';

export type OrderFilterTab =
  | 'ALL'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED';

export type RefundStatus =
  | 'NONE'
  | 'REQUESTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'REJECTED';

export type OrderRequestType = 'CANCELLATION' | 'RETURN' | 'EXCHANGE';

export type OrderRequestStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'RECEIVED'
  | 'INSPECTED'
  | 'REJECTED'
  | 'PROCESSING'
  | 'REFUND_PENDING'
  | 'REFUND_FAILED'
  | 'COMPLETED';

export interface OrderItemDetail {
  readonly productId: string;
  readonly productSlug: string;
  readonly name: string;
  readonly sku: string;
  readonly selectedSize: string;
  readonly selectedColor: string;
  readonly colorHex?: string;
  readonly price: number;
  readonly originalPrice?: number;
  readonly image: string;
  readonly quantity: number;
  readonly maxStock?: number;
  readonly gstRate?: number;
  readonly taxableAmount?: number;
  readonly gstAmount?: number;
  readonly lineTotal: number;
}

export interface OrderStatusHistoryItem {
  readonly id: string;
  readonly orderId: string;
  readonly status: OrderStatus | string;
  readonly title: string;
  readonly description?: string | null;
  readonly location?: string | null;
  readonly createdAt: string;
}

export interface CustomerOrderRequest {
  readonly id: string;
  readonly orderId: string;
  readonly customerId: string;
  readonly requestType: OrderRequestType;
  readonly status: OrderRequestStatus;
  readonly items: readonly OrderItemDetail[];
  readonly reason: string;
  readonly customerNotes?: string | null;
  readonly photos?: readonly string[];
  readonly unboxingVideoUrl?: string | null;
  readonly videoVerificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'MISSING';
  readonly adminVideoNotes?: string | null;
  readonly requestedExchangeSize?: string | null;
  readonly refundAmount: number;
  readonly adminNotes?: string | null;
  readonly razorpayRefundId?: string | null;
  readonly refundError?: string | null;
  readonly receivedAt?: string | null;
  readonly inspectedAt?: string | null;
  readonly inspectionOutcome?: string | null;
  readonly replacementOrderId?: string | null;
  readonly reviewedAt?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CustomerNotification {
  readonly id: string;
  readonly orderId?: string | null;
  readonly title: string;
  readonly message: string;
  readonly type: string;
  readonly isRead: boolean;
  readonly createdAt: string;
}

export interface CustomerOrder {
  readonly id: string;
  readonly customerId: string;
  readonly brandId: string;
  readonly items: readonly OrderItemDetail[];
  readonly deliveryAddress: AddressObject;
  readonly subtotal: number;
  readonly discountAmount?: number;
  readonly couponCode?: string;
  readonly shippingFee: number;
  readonly taxAmount: number;
  readonly taxRate: number;
  readonly estimatedTotal: number;
  readonly razorpayOrderId: string;
  readonly razorpayPaymentId?: string;
  readonly razorpaySignature?: string;
  readonly razorpayRefundId?: string;
  readonly paymentStatus: PaymentStatus | string;
  readonly orderStatus: OrderStatus | string;
  readonly checkoutSessionId: string;
  readonly courierName?: string;
  readonly trackingNumber?: string;
  readonly trackingUrl?: string;
  readonly estimatedDeliveryAt?: string;
  readonly dispatchedAt?: string;
  readonly deliveredAt?: string;
  readonly cancellationReason?: string;
  readonly cancellationRequestedAt?: string;
  readonly cancelledAt?: string;
  readonly refundStatus: RefundStatus;
  readonly refundAmount: number;
  readonly refundNotes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateCancellationPayload {
  readonly orderId: string;
  readonly reason: string;
  readonly customerNotes?: string;
}

export interface CreateReturnPayload {
  readonly orderId: string;
  readonly items: readonly OrderItemDetail[];
  readonly reason: string;
  readonly customerNotes?: string;
  readonly photos?: readonly string[];
  readonly unboxingVideoUrl: string;
}

export interface CreateExchangePayload {
  readonly orderId: string;
  readonly items: readonly OrderItemDetail[];
  readonly reason: string;
  readonly requestedExchangeSize: string;
  readonly customerNotes?: string;
  readonly unboxingVideoUrl: string;
}

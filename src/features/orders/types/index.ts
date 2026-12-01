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

export type DefectType =
  | 'DAMAGED_ITEM'
  | 'MANUFACTURING_DEFECT'
  | 'WRONG_ITEM'
  | 'MISSING_PARTS';

export type OrderRequestStatus =
  | 'SUBMITTED'
  | 'PENDING'
  | 'AWAITING_VIDEO'
  | 'VIDEO_RECEIVED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'RECEIVED'
  | 'INSPECTED'
  | 'REJECTED'
  | 'PROCESSING'
  | 'REFUND_PENDING'
  | 'REFUND_FAILED'
  | 'COMPLETED'
  | 'EXCHANGE_REQUESTED'
  | 'EXCHANGE_APPROVED'
  | 'EXCHANGE_PICKUP_ARRANGED'
  | 'ORIGINAL_ITEM_RECEIVED'
  | 'INSPECTION_COMPLETED'
  | 'REPLACEMENT_PROCESSING'
  | 'REPLACEMENT_SHIPPED'
  | 'EXCHANGE_COMPLETED'
  | 'EXCHANGE_REJECTED'
  | 'EXCHANGE_CANCELLED'
  | 'EXCHANGE_FAILED';

export interface AdminReviewHistoryEntry {
  readonly timestamp: string;
  readonly actor_id?: string | null;
  readonly from_status?: string | null;
  readonly to_status: string;
  readonly video_status?: string | null;
  readonly note?: string;
}

export interface CustomerRefundTransaction {
  readonly id: string;
  readonly orderId: string;
  readonly orderRequestId?: string | null;
  readonly parentRefundId?: string | null;
  readonly razorpayRefundId?: string | null;
  readonly amount: number;
  readonly currency: string;
  readonly status: 'REQUESTED' | 'PROCESSING' | 'SUCCESSFUL' | 'FAILED';
  readonly failureReason?: string | null;
  readonly notes?: string | null;
  readonly initiatedAt: string;
  readonly completedAt?: string | null;
}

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
  readonly grossLineTotalPaise?: number;
  readonly couponDiscountPaise?: number;
  readonly couponDiscountByUnitPaise?: readonly number[];
  readonly discountedLineTotalPaise?: number;
  readonly couponSnapshot?: {
    readonly code: string;
    readonly type: 'PERCENTAGE' | 'FIXED_AMOUNT';
    readonly value: number;
    readonly eligibleSubtotalPaise: number;
    readonly originalMerchandiseSubtotalPaise: number;
    readonly appliedDiscountPaise: number;
    readonly eligibleProductIds: readonly string[];
    readonly eligibleCategorySlugs: readonly string[];
  } | null;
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
  readonly requestNumber: string;
  readonly orderId: string;
  readonly customerId: string;
  readonly requestType: OrderRequestType;
  readonly status: OrderRequestStatus;
  readonly items: readonly OrderItemDetail[];
  readonly defectType?: DefectType | string | null;
  readonly reason: string;
  readonly customerNotes?: string | null;
  readonly photos?: readonly string[];
  readonly hasUnboxingVideoConfirmed?: boolean;
  readonly unboxingVideoUrl?: string | null;
  readonly videoVerificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'MISSING';
  readonly videoReceivedAt?: string | null;
  readonly videoVerifiedAt?: string | null;
  readonly adminVideoNotes?: string | null;
  readonly adminReviewHistory?: readonly AdminReviewHistoryEntry[];
  readonly requestedExchangeSize?: string | null;
  readonly replacementCourier?: string | null;
  readonly replacementTrackingNumber?: string | null;
  readonly replacementDispatchedAt?: string | null;
  readonly refundAmount: number;
  readonly refundStatus?: RefundStatus | string;
  readonly adminNotes?: string | null;
  readonly razorpayRefundId?: string | null;
  readonly refundError?: string | null;
  readonly refundInitiatedAt?: string | null;
  readonly refundCompletedAt?: string | null;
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
  readonly defectType: DefectType;
  readonly reason: string;
  readonly customerNotes?: string;
  readonly hasUnboxingVideoConfirmed: boolean;
}

export interface CreateExchangePayload {
  readonly orderId: string;
  readonly items: readonly OrderItemDetail[];
  readonly reason: string;
  readonly requestedExchangeSize: string;
  readonly customerNotes?: string;
}

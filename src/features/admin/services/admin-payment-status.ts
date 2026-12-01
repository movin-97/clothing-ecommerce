export type AdminPaymentOutcome =
  | 'PAID_CAPTURED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'REFUND_PROCESSING'
  | 'PENDING'
  | 'FAILED'
  | 'CANCELLED'
  | 'VERIFICATION_PENDING';

export function deriveAdminPaymentOutcome(input: {
  paymentStatus: string;
  capturedAmount: number;
  confirmedRefundAmount: number;
  processingRefundAmount: number;
  hasProcessingRefund?: boolean;
}): AdminPaymentOutcome {
  const status = input.paymentStatus.toUpperCase();
  if (status === 'PAID') {
    if (input.capturedAmount > 0 && input.confirmedRefundAmount >= input.capturedAmount) {
      return 'REFUNDED';
    }
    if (input.processingRefundAmount > 0 || input.hasProcessingRefund) return 'REFUND_PROCESSING';
    if (input.confirmedRefundAmount > 0) return 'PARTIALLY_REFUNDED';
    return 'PAID_CAPTURED';
  }
  if (status === 'FAILED') return 'FAILED';
  if (status === 'CANCELLED') return 'CANCELLED';
  if (status === 'VERIFICATION_PENDING') return 'VERIFICATION_PENDING';
  return 'PENDING';
}

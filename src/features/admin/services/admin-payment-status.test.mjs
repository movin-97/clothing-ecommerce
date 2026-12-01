import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveAdminPaymentOutcome } from './admin-payment-status.ts';

test('paid capture without a refund remains Paid / Captured', () => {
  assert.equal(deriveAdminPaymentOutcome({
    paymentStatus: 'PAID', capturedAmount: 1419, confirmedRefundAmount: 0, processingRefundAmount: 0,
  }), 'PAID_CAPTURED');
});

test('refund request alone never marks a payment refunded', () => {
  assert.equal(deriveAdminPaymentOutcome({
    paymentStatus: 'PAID', capturedAmount: 1419, confirmedRefundAmount: 0,
    processingRefundAmount: 120, hasProcessingRefund: true,
  }), 'REFUND_PROCESSING');
});

test('confirmed partial and full refunds are distinguished', () => {
  assert.equal(deriveAdminPaymentOutcome({
    paymentStatus: 'PAID', capturedAmount: 1419, confirmedRefundAmount: 120, processingRefundAmount: 0,
  }), 'PARTIALLY_REFUNDED');
  assert.equal(deriveAdminPaymentOutcome({
    paymentStatus: 'PAID', capturedAmount: 1419, confirmedRefundAmount: 1419, processingRefundAmount: 0,
  }), 'REFUNDED');
});

test('pending, failed, cancelled and verification states remain distinct', () => {
  const result = (paymentStatus) => deriveAdminPaymentOutcome({
    paymentStatus, capturedAmount: 0, confirmedRefundAmount: 0, processingRefundAmount: 0,
  });
  assert.equal(result('PENDING'), 'PENDING');
  assert.equal(result('FAILED'), 'FAILED');
  assert.equal(result('CANCELLED'), 'CANCELLED');
  assert.equal(result('VERIFICATION_PENDING'), 'VERIFICATION_PENDING');
});

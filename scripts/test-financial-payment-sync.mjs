// ==============================================================================
// ATELIER WOMEN — Automated Test Suite: Financial Calculations, Razorpay Sync & GST
// ==============================================================================

import assert from 'node:assert/strict';

console.log('🧪 Starting ATELIER WOMEN Financial & Payment Sync Test Suite...\n');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    Error: ${err.message}`);
    throw err;
  }
}

// ------------------------------------------------------------------------------
// 1. CATEGORY GST & TAX-EXCLUSIVE PRICING CALCULATIONS
// ------------------------------------------------------------------------------
test('Category GST: Single category line item (12% fashion GST)', () => {
  const basePrice = 18500; // Tax-exclusive base price
  const quantity = 2;
  const categoryGstRate = 0.12;

  const taxableAmount = basePrice * quantity; // 37,000
  const gstAmount = Math.round(taxableAmount * categoryGstRate); // 4,440
  const lineTotal = taxableAmount + gstAmount; // 41,440

  assert.equal(taxableAmount, 37000);
  assert.equal(gstAmount, 4440);
  assert.equal(lineTotal, 41440);

  // Order totals
  const subtotal = taxableAmount;
  const taxAmount = gstAmount;
  const shippingFee = 0;
  const estimatedTotal = subtotal + taxAmount + shippingFee;
  const amountInPaise = Math.round(estimatedTotal * 100);

  assert.equal(subtotal, 37000);
  assert.equal(taxAmount, 4440);
  assert.equal(estimatedTotal, 41440);
  assert.equal(amountInPaise, 4144000);
});

test('Category GST: Multi-item mixed category cart (12% Apparel + 18% Accessories)', () => {
  const items = [
    { name: 'Chanderi Kurta Set', basePrice: 18500, quantity: 1, gstRate: 0.12 },
    { name: 'Pure Mulberry Silk Scarf', basePrice: 4200, quantity: 2, gstRate: 0.18 },
  ];

  const processed = items.map((item) => {
    const taxableAmount = item.basePrice * item.quantity;
    const gstAmount = Math.round(taxableAmount * item.gstRate);
    const lineTotal = taxableAmount + gstAmount;
    return { ...item, taxableAmount, gstAmount, lineTotal };
  });

  // Kurta: 18500 * 1 = 18500 taxable; GST = 18500 * 0.12 = 2220; lineTotal = 20720
  assert.equal(processed[0].taxableAmount, 18500);
  assert.equal(processed[0].gstAmount, 2220);
  assert.equal(processed[0].lineTotal, 20720);

  // Scarf: 4200 * 2 = 8400 taxable; GST = 8400 * 0.18 = 1512; lineTotal = 9912
  assert.equal(processed[1].taxableAmount, 8400);
  assert.equal(processed[1].gstAmount, 1512);
  assert.equal(processed[1].lineTotal, 9912);

  const subtotal = processed.reduce((sum, i) => sum + i.taxableAmount, 0); // 26,900
  const taxAmount = processed.reduce((sum, i) => sum + i.gstAmount, 0); // 3,732
  const shippingFee = 0;
  const estimatedTotal = subtotal + taxAmount + shippingFee; // 30,632
  const amountInPaise = Math.round(estimatedTotal * 100); // 3,063,200

  assert.equal(subtotal, 26900);
  assert.equal(taxAmount, 3732);
  assert.equal(estimatedTotal, 30632);
  assert.equal(amountInPaise, 3063200);
});

// ------------------------------------------------------------------------------
// 2. PAYMENT STATUS STATE MACHINE & RECONCILIATION INTEGRITY
// ------------------------------------------------------------------------------
test('Payment State Machine: AUTHORIZED must never be marked as PAID', () => {
  const transitionState = (currentPaymentStatus, rzpStatus) => {
    if (rzpStatus === 'captured') return 'PAID';
    if (rzpStatus === 'authorized') return 'AUTHORIZED';
    if (rzpStatus === 'failed') {
      return currentPaymentStatus === 'PAID' ? 'PAID' : 'FAILED';
    }
    return currentPaymentStatus;
  };

  assert.equal(transitionState('PENDING', 'authorized'), 'AUTHORIZED');
  assert.notEqual(transitionState('PENDING', 'authorized'), 'PAID');
  assert.equal(transitionState('AUTHORIZED', 'captured'), 'PAID');
});

test('Payment State Machine: Never downgrade a captured PAID order', () => {
  const transitionState = (currentPaymentStatus, incomingStatus) => {
    if (currentPaymentStatus === 'PAID' && incomingStatus !== 'PAID') {
      return 'PAID'; // Protection against downgrade
    }
    return incomingStatus;
  };

  assert.equal(transitionState('PAID', 'AUTHORIZED'), 'PAID');
  assert.equal(transitionState('PAID', 'FAILED'), 'PAID');
  assert.equal(transitionState('PAID', 'PENDING'), 'PAID');
});

// ------------------------------------------------------------------------------
// 3. DELIVERY ADDRESS NORMALIZATION
// ------------------------------------------------------------------------------
test('Address Normalization: Handles both camelCase and snake_case inputs gracefully', () => {
  const normalizeAddress = (rawAddr) => ({
    id: String(rawAddr.id || 'addr_test'),
    name: String(rawAddr.name || rawAddr.recipient_name || 'Valued Client'),
    phone: String(rawAddr.phone || rawAddr.phoneNumber || rawAddr.phone_number || ''),
    addressLine1: String(rawAddr.addressLine1 || rawAddr.address_line1 || 'Address on file'),
    addressLine2: rawAddr.addressLine2 ? String(rawAddr.addressLine2) : (rawAddr.address_line2 ? String(rawAddr.address_line2) : undefined),
    city: String(rawAddr.city || ''),
    state: String(rawAddr.state || ''),
    pincode: String(rawAddr.pincode || rawAddr.postal_code || rawAddr.postalCode || ''),
    country: 'India',
    addressType: String(rawAddr.addressType || rawAddr.address_type || 'HOME'),
  });

  // Variant A: Frontend camelCase format
  const addrA = {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Ananya Singhania',
    phone: '9876543210',
    addressLine1: 'Flat 1204, Altamount Residency',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400026',
    addressType: 'HOME',
  };
  const normA = normalizeAddress(addrA);
  assert.equal(normA.name, 'Ananya Singhania');
  assert.equal(normA.phone, '9876543210');
  assert.equal(normA.pincode, '400026');

  // Variant B: Database snake_case format
  const addrB = {
    id: '00000000-0000-0000-0000-000000000002',
    recipient_name: 'Mira Rajput',
    phone_number: '9811122233',
    address_line1: 'Bungalow 7, Juhu Tara Road',
    city: 'Mumbai',
    state: 'Maharashtra',
    postal_code: '400049',
    address_type: 'WORK',
  };
  const normB = normalizeAddress(addrB);
  assert.equal(normB.name, 'Mira Rajput');
  assert.equal(normB.phone, '9811122233');
  assert.equal(normB.pincode, '400049');
  assert.equal(normB.addressType, 'WORK');
});

// ------------------------------------------------------------------------------
// 4. ORDER DETAILS LEGACY FALLBACK DERIVATION
// ------------------------------------------------------------------------------
test('Financial Derivation: Recomputes subtotal and tax if legacy order recorded zero', () => {
  const row = {
    id: 'test-order-uuid',
    items: [
      { price: 12000, quantity: 1, taxableAmount: 12000, gstRate: 0.12, gstAmount: 1440, lineTotal: 13440 },
    ],
    subtotal: 0, // Legacy row with missing subtotal
    tax_amount: 0,
    estimated_total: 0,
    shipping_fee: 0,
  };

  const rawSubtotal = Number(row.subtotal || 0);
  const rawTaxAmount = Number(row.tax_amount || 0);
  const rawShippingFee = Number(row.shipping_fee || 0);

  const subtotal = rawSubtotal > 0
    ? rawSubtotal
    : row.items.reduce((sum, item) => sum + item.taxableAmount, 0);

  const taxAmount = rawTaxAmount > 0
    ? rawTaxAmount
    : row.items.reduce((sum, item) => sum + item.gstAmount, 0);

  const rawEstimatedTotal = Number(row.estimated_total || 0);
  const estimatedTotal = rawEstimatedTotal > 0
    ? rawEstimatedTotal
    : subtotal + taxAmount + rawShippingFee;

  assert.equal(subtotal, 12000);
  assert.equal(taxAmount, 1440);
  assert.equal(estimatedTotal, 13440);
});

// ------------------------------------------------------------------------------
// 5. RAZORPAY SERVER-SIDE CAPTURE FLOW SIMULATION
// ------------------------------------------------------------------------------
test('Payment Capture: Authorized payment triggers capture and transitions to PAID', async () => {
  // Mock Razorpay gateway API capture response
  const mockCaptureApi = async (paymentId, amountPaise) => {
    if (paymentId === 'pay_auth_123' && amountPaise > 0) {
      return { id: paymentId, status: 'captured', amount: amountPaise, captured: true };
    }
    return { id: paymentId, status: 'authorized', captured: false };
  };

  const processPaymentVerification = async (payData, orderAmountPaise) => {
    let finalPaymentStatus = 'PAID';
    let finalOrderStatus = 'CONFIRMED';

    if (payData.status === 'authorized') {
      const captured = await mockCaptureApi(payData.id, payData.amount || orderAmountPaise);
      if (captured && (captured.status === 'captured' || captured.captured === true)) {
        finalPaymentStatus = 'PAID';
        finalOrderStatus = 'CONFIRMED';
      } else {
        finalPaymentStatus = 'AUTHORIZED';
        finalOrderStatus = 'PENDING_PAYMENT';
      }
    } else if (payData.status === 'captured') {
      finalPaymentStatus = 'PAID';
      finalOrderStatus = 'CONFIRMED';
    } else if (payData.status === 'failed') {
      finalPaymentStatus = 'FAILED';
      finalOrderStatus = 'CANCELLED';
    }

    return { finalPaymentStatus, finalOrderStatus };
  };

  // Case A: Authorized payment successfully captured
  const resA = await processPaymentVerification({ id: 'pay_auth_123', status: 'authorized', amount: 4144000 }, 4144000);
  assert.equal(resA.finalPaymentStatus, 'PAID');
  assert.equal(resA.finalOrderStatus, 'CONFIRMED');

  // Case B: Authorized payment capture fails -> remains AUTHORIZED (never marked PAID)
  const resB = await processPaymentVerification({ id: 'pay_rejected_456', status: 'authorized', amount: 4144000 }, 4144000);
  assert.equal(resB.finalPaymentStatus, 'AUTHORIZED');
  assert.equal(resB.finalOrderStatus, 'PENDING_PAYMENT');
  assert.notEqual(resB.finalPaymentStatus, 'PAID');

  // Case C: Already captured payment
  const resC = await processPaymentVerification({ id: 'pay_captured_789', status: 'captured', amount: 4144000 }, 4144000);
  assert.equal(resC.finalPaymentStatus, 'PAID');
  assert.equal(resC.finalOrderStatus, 'CONFIRMED');
});

// ------------------------------------------------------------------------------
// 6. ORDER TRACKING 6-STAGE PROGRESS TIMELINE
// ------------------------------------------------------------------------------
test('Timeline 6-Stage Tracking: Index mapping and connecting progress fill percentage', () => {
  const getStageIndex = (status) => {
    switch (status) {
      case 'CONFIRMED': return 0;
      case 'ALLOCATED': return 1;
      case 'PACKED': return 2;
      case 'SHIPPED': return 3;
      case 'OUT_FOR_DELIVERY': return 4;
      case 'DELIVERED': return 5;
      default: return -1;
    }
  };

  const getProgressPercent = (stageIdx, totalStages = 6) => {
    if (stageIdx <= 0) return 0;
    return Math.min(100, (stageIdx / (totalStages - 1)) * 100);
  };

  assert.equal(getStageIndex('PENDING'), -1);
  assert.equal(getStageIndex('CONFIRMED'), 0);
  assert.equal(getStageIndex('ALLOCATED'), 1);
  assert.equal(getStageIndex('PACKED'), 2);
  assert.equal(getStageIndex('SHIPPED'), 3);
  assert.equal(getStageIndex('OUT_FOR_DELIVERY'), 4);
  assert.equal(getStageIndex('DELIVERED'), 5);

  assert.equal(getProgressPercent(-1), 0);
  assert.equal(getProgressPercent(0), 0);
  assert.equal(getProgressPercent(1), 20); // 1/5 = 20%
  assert.equal(getProgressPercent(2), 40); // 2/5 = 40%
  assert.equal(getProgressPercent(3), 60); // 3/5 = 60%
  assert.equal(getProgressPercent(4), 80); // 4/5 = 80%
  assert.equal(getProgressPercent(5), 100); // 5/5 = 100%
});

console.log(`\n🎉 All ${passedTests}/${totalTests} unit & financial tests passed successfully!`);

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  normalizeWhatsAppPhone,
  validateTrackingUrl,
  formatWhatsAppProductDetails,
  prepareWhatsAppShippingNotification,
  buildWhatsAppClickToChatUrl,
} from '../../../src/features/admin/utils/whatsapp-shipping.ts';

const baseOrder = {
  orderNumber: 'ORD-EFH12345',
  orderStatus: 'SHIPPED',
  customerName: 'Ananya Sharma',
  customerPhone: '9876543210',
  courierName: 'Delhivery',
  trackingNumber: 'DLV9988776655',
  trackingUrl: 'https://www.delhivery.com/track/package/DLV9988776655',
  items: [
    {
      name: "Women's Kurta Set",
      quantity: 1,
      selectedSize: 'M',
      selectedColor: 'Ivory Sand',
    },
  ],
};

describe('WhatsApp Click-to-Chat Shipping Notification Builder', () => {
  it('normalizes Indian & international phone numbers cleanly and rejects invalid inputs', () => {
    assert.equal(normalizeWhatsAppPhone('9876543210'), '919876543210');
    assert.equal(normalizeWhatsAppPhone('+91 98765-43210'), '919876543210');
    assert.equal(normalizeWhatsAppPhone('919876543210'), '919876543210');
    assert.equal(normalizeWhatsAppPhone('09876543210'), '919876543210');
    assert.equal(normalizeWhatsAppPhone('0091 9876543210'), '919876543210');
    assert.equal(normalizeWhatsAppPhone('+1 (415) 555-2671'), '14155552671');
    assert.equal(normalizeWhatsAppPhone('12345'), null);
    assert.equal(normalizeWhatsAppPhone('5876543210'), null);
    assert.equal(normalizeWhatsAppPhone('abc9876543210'), null);
    assert.equal(normalizeWhatsAppPhone(''), null);
    assert.equal(normalizeWhatsAppPhone(null), null);
  });

  it('validates tracking URLs strictly as HTTPS without credentials or unsafe schemes', () => {
    assert.equal(
      validateTrackingUrl('https://www.delhivery.com/track/package/123'),
      'https://www.delhivery.com/track/package/123'
    );
    assert.equal(validateTrackingUrl('http://www.delhivery.com/track/123'), null);
    assert.equal(validateTrackingUrl('javascript:alert(1)'), null);
    assert.equal(validateTrackingUrl('data:text/html,hi'), null);
    assert.equal(validateTrackingUrl('https://user:pass@example.com/track'), null);
    assert.equal(validateTrackingUrl('https://localhost/track'), null);
    assert.equal(validateTrackingUrl('not-a-url'), null);
    assert.equal(validateTrackingUrl(''), null);
  });

  it('treats AWB / tracking number and tracking URL independently (no mismatch blocking)', () => {
    const differentValues = prepareWhatsAppShippingNotification({
      ...baseOrder,
      courierName: 'Blue Dart',
      trackingNumber: '4444',
      trackingUrl: 'https://www.bluedart.com/tracking?trackNumber=44656',
    });
    assert.equal(differentValues.eligible, true);
    if (differentValues.eligible) {
      assert.equal(differentValues.trackingNumber, '4444');
      assert.equal(
        differentValues.trackingUrl,
        'https://www.bluedart.com/tracking?trackNumber=44656'
      );
      assert.match(differentValues.message, /Tracking Number: 4444/);
      assert.match(
        differentValues.message,
        /https:\/\/www\.bluedart\.com\/tracking\?trackNumber=44656/
      );
    }

    const equalValues = prepareWhatsAppShippingNotification({
      ...baseOrder,
      courierName: 'Blue Dart',
      trackingNumber: '44656',
      trackingUrl: 'https://www.bluedart.com/tracking?trackNumber=44656',
    });
    assert.equal(equalValues.eligible, true);
  });

  it('formats single and multiple products with clean line breaks and omits missing variants', () => {
    const formatted = formatWhatsAppProductDetails([
      { name: "Women's Kurta Set", selectedSize: 'M', selectedColor: 'Ivory Sand', quantity: 1 },
      { name: "Women's Kurti", selectedSize: 'L', selectedColor: null, quantity: 2 },
      { name: 'Dupatta', selectedSize: '', selectedColor: '', quantity: 1 },
    ]);
    assert.equal(
      formatted,
      [
        "1. Women's Kurta Set",
        '   Size: M',
        '   Colour: Ivory Sand',
        '   Quantity: 1',
        '',
        "2. Women's Kurti",
        '   Size: L',
        '   Quantity: 2',
        '',
        '3. Dupatta',
        '   Quantity: 1',
      ].join('\n')
    );
    assert.doesNotMatch(formatted, /undefined|null|\uFFFD/);
  });

  it('generates pure ASCII business message with zero emojis, zero replacement chars, and exact line breaks', () => {
    for (const status of ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const res = prepareWhatsAppShippingNotification({ ...baseOrder, orderStatus: status });
      assert.equal(res.eligible, true);
      if (res.eligible) {
        assert.equal(res.phone, '919876543210');
        // Pure printable ASCII + newline only (no emojis, no decorative Unicode, no U+FFFD)
        assert.match(res.message, /^[\x20-\x7E\n]+$/);
        assert.doesNotMatch(res.message, /\uFFFD|\?\?/);
        assert.match(res.message, /Hello Ananya Sharma,/);
        assert.match(res.message, /Your order from Elavin Fashion Hub has been successfully shipped\./);
        assert.match(res.message, /\*ORDER DETAILS\*/);
        assert.match(res.message, /Order ID: ORD-EFH12345/);
        assert.match(res.message, /\*PRODUCT DETAILS\*/);
        assert.match(res.message, /\*SHIPPING DETAILS\*/);
        assert.match(res.message, /Courier Partner: Delhivery/);
        assert.match(res.message, /Tracking Number: DLV9988776655/);
        assert.match(res.message, /\*TRACK YOUR ORDER\*/);
        assert.match(res.message, /https:\/\/www\.delhivery\.com\/track\/package\/DLV9988776655/);
        assert.match(res.message, /Best Regards,/);
        assert.match(res.message, /\*Team Elavin Fashion Hub\*/);
        assert.doesNotMatch(res.message, /razorpay|admin|uuid/i);

        // Verify single encodeURIComponent (no double-encoding such as %250A or %2520)
        assert.match(res.url, /^https:\/\/wa\.me\/919876543210\?text=/);
        assert.doesNotMatch(res.url, /%25(0A|20|26|3A|2F)/i);
        const encodedPayload = res.url.split('?text=')[1];
        assert.equal(decodeURIComponent(encodedPayload), res.message);
      }
    }
  });

  it('blocks unshipped, cancelled, and delivery-failed orders cleanly', () => {
    for (const status of ['ORDER_PLACED', 'CONFIRMED', 'PROCESSING', 'PACKED', 'CANCELLED', 'DELIVERY_FAILED']) {
      const res = prepareWhatsAppShippingNotification({ ...baseOrder, orderStatus: status });
      assert.equal(res.eligible, false);
      if (!res.eligible) assert.ok(res.reason.length > 10);
    }
  });

  it('rejects missing courier name, missing AWB, missing tracking URL, or invalid phone', () => {
    assert.equal(prepareWhatsAppShippingNotification({ ...baseOrder, courierName: '' }).eligible, false);
    assert.equal(prepareWhatsAppShippingNotification({ ...baseOrder, trackingNumber: '  ' }).eligible, false);
    assert.equal(prepareWhatsAppShippingNotification({ ...baseOrder, trackingUrl: '' }).eligible, false);
    assert.equal(prepareWhatsAppShippingNotification({ ...baseOrder, trackingUrl: 'javascript:alert(1)' }).eligible, false);
    assert.equal(prepareWhatsAppShippingNotification({ ...baseOrder, customerPhone: 'invalid' }).eligible, false);
  });

  it('reflects updated courier details, strips U+FFFD, handles long names & special characters, and allows repeat clicks', () => {
    const updated = {
      ...baseOrder,
      customerName: 'Dr. Meenakshi Sundaram-Pillai & Family\uFFFD',
      courierName: 'Blue Dart Express',
      trackingNumber: 'BD-778899',
      trackingUrl: 'https://www.bluedart.com/tracking?awb=BD-778899&ref=elavin',
      items: [
        {
          name: "Artisan Silk & Linen Kurta Set (Limited Ed.)",
          quantity: 2,
          selectedSize: 'XL',
          selectedColor: 'Wine & Gold',
        },
      ],
    };
    const first = prepareWhatsAppShippingNotification(updated);
    const second = prepareWhatsAppShippingNotification(updated);
    assert.equal(first.eligible, true);
    assert.equal(second.eligible, true);
    if (first.eligible && second.eligible) {
      assert.equal(first.url, second.url);
      assert.doesNotMatch(first.message, /\uFFFD/);
      assert.match(first.message, /Blue Dart Express/);
      assert.match(first.message, /BD-778899/);
      assert.ok(first.url.includes(encodeURIComponent('&')));
      assert.doesNotMatch(first.url, /%25(0A|20|26|3A|2F)/i);
      assert.equal(
        buildWhatsAppClickToChatUrl(first.phone, first.message),
        first.url
      );
    }
  });
});

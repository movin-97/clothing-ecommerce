// ==============================================================================
// ELAVIN FASHION HUB — WhatsApp Click-to-Chat Shipping Notification Builder
// Pure, read-only utility. Zero external APIs, zero database writes, zero PII logs.
// Generates prefilled https://wa.me/ URLs for manual Admin review & sending.
// ==============================================================================

export const WHATSAPP_ELIGIBLE_STATUSES = [
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

export type WhatsAppEligibleStatus = (typeof WHATSAPP_ELIGIBLE_STATUSES)[number];

export interface WhatsAppShippingItem {
  name: string;
  quantity: number;
  selectedSize?: string | null;
  selectedColor?: string | null;
}

export interface WhatsAppShippingOrderInput {
  orderNumber: string;
  orderStatus: string;
  customerName?: string | null;
  customerPhone?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  items: WhatsAppShippingItem[];
  brandName?: string | null;
}

export type WhatsAppNotificationResult =
  | {
    eligible: true;
    phone: string;
    orderNumber: string;
    courierName: string;
    trackingNumber: string;
    trackingUrl: string;
    message: string;
    url: string;
  }
  | {
    eligible: false;
    reason: string;
  };

/**
 * Normalizes a customer phone number into E.164 digits-only format for wa.me.
 * - Strips spaces, hyphens, parentheses, dots, and leading '+' / '00'.
 * - Prepends '91' for 10-digit Indian mobile numbers (6–9 prefix).
 * - Never double-prepends '91' if already present.
 * - Rejects incomplete or invalid numbers.
 */
export function normalizeWhatsAppPhone(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject alphabetic characters (other than optional nothing — letters indicate invalid phone)
  if (/[a-zA-Z]/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  // Strip international dialing prefix "00"
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Indian 10-digit mobile number without country code
  if (digits.length === 10) {
    return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null;
  }

  // Indian number with leading trunk 0 (e.g. 09876543210)
  if (digits.length === 11 && digits.startsWith('0')) {
    const ten = digits.slice(1);
    return /^[6-9]\d{9}$/.test(ten) ? `91${ten}` : null;
  }

  // Indian number with country code already present (do not double-prepend 91)
  if (digits.length === 12 && digits.startsWith('91')) {
    return /^91[6-9]\d{9}$/.test(digits) ? digits : null;
  }

  // General international E.164 digits (8–15 digits, cannot start with 0)
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith('0')) {
    return digits;
  }

  return null;
}

/**
 * Validates that a tracking URL is a safe, legitimate HTTPS URL.
 * Rejects javascript:, data:, http:, credentials, and malformed URLs.
 */
export function validateTrackingUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    if (parsed.hostname.toLowerCase() === 'localhost') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Strips any Unicode replacement characters from interpolated text to prevent
 * corrupted characters in the generated WhatsApp message.
 */
function sanitizeMessageText(value: string | undefined | null): string {
  if (!value || typeof value !== 'string') return '';
  return value.replace(/\uFFFD/g, '').trim();
}

/**
 * Formats order items into a clean numbered multi-line ASCII list.
 * Omits undefined, null, or empty variant attributes gracefully.
 */
export function formatWhatsAppProductDetails(items: WhatsAppShippingItem[]): string {
  if (!Array.isArray(items) || items.length === 0) {
    return '1. Order Items\n   Quantity: 1';
  }

  return items
    .map((item, idx) => {
      const name = sanitizeMessageText(item.name) || 'Item';
      const lines: string[] = [`${idx + 1}. ${name}`];

      const size = sanitizeMessageText(item.selectedSize);
      if (size) lines.push(`   Size: ${size}`);

      const color = sanitizeMessageText(item.selectedColor);
      if (color) lines.push(`   Colour: ${color}`);

      const qty =
        Number.isFinite(item.quantity) && item.quantity > 0
          ? Math.floor(item.quantity)
          : 1;
      lines.push(`   Quantity: ${qty}`);

      return lines.join('\n');
    })
    .join('\n\n');
}

/**
 * Builds the official Elavin Fashion Hub shipping notification WhatsApp message.
 * Pure clean ASCII business format — zero emojis, zero decorative Unicode icons.
 * Strictly excludes internal UUIDs, admin URLs, private notes, and payment details.
 */
export function buildWhatsAppShippingMessage(params: {
  customerName: string;
  orderNumber: string;
  productDetails: string;
  courierName: string;
  trackingNumber: string;
  trackingUrl: string;
  brandName?: string | null;
}): string {
  const brand = sanitizeMessageText(params.brandName) || 'Elavin Fashion Hub';
  const customer = sanitizeMessageText(params.customerName) || 'Customer';
  const orderNumber = sanitizeMessageText(params.orderNumber);
  const courierName = sanitizeMessageText(params.courierName);
  const trackingNumber = sanitizeMessageText(params.trackingNumber);
  const trackingUrl = sanitizeMessageText(params.trackingUrl);

  return [
    `Hello ${customer},`,
    `Your order from ${brand} has been successfully shipped.`,
    '',
    '*ORDER DETAILS*',
    params.productDetails,
    `2.Order ID: ${orderNumber}`,

    `3.Courier Partner: ${courierName}`,
    `4.Tracking Number: ${trackingNumber}`,
    `5.Track Your Order: ${trackingUrl}`,
    '',
    `Thank you for choosing ${brand}.`,
    'We appreciate your trust and look forward to serving you again.',
    '',
    'Best Regards,',
    `*Team ${brand}*`,
  ].join('\n');
}

/**
 * Builds the official Click-to-Chat URL using encodeURIComponent.
 */
export function buildWhatsAppClickToChatUrl(normalizedPhone: string, message: string): string {
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

/**
 * Evaluates order eligibility, validates phone & tracking URL, and constructs
 * the complete WhatsApp shipping notification payload.
 */
export function prepareWhatsAppShippingNotification(
  input: WhatsAppShippingOrderInput
): WhatsAppNotificationResult {
  const status = (input.orderStatus ?? '').trim().toUpperCase();
  if (!WHATSAPP_ELIGIBLE_STATUSES.includes(status as WhatsAppEligibleStatus)) {
    return {
      eligible: false,
      reason:
        status === 'CANCELLED'
          ? 'WhatsApp shipping notifications are unavailable for cancelled orders.'
          : status === 'DELIVERY_FAILED'
            ? 'WhatsApp shipping notifications are disabled for delivery-failed orders.'
            : 'WhatsApp notification is available only after the order is Shipped, Out for Delivery, or Delivered.',
    };
  }

  const phone = normalizeWhatsAppPhone(input.customerPhone);
  if (!phone) {
    return {
      eligible: false,
      reason: 'Customer mobile number is missing or invalid.',
    };
  }

  const courierName = (input.courierName ?? '').trim();
  if (!courierName) {
    return {
      eligible: false,
      reason: 'Courier partner name is missing. Please update shipping details first.',
    };
  }

  const trackingNumber = (input.trackingNumber ?? '').trim();
  if (!trackingNumber) {
    return {
      eligible: false,
      reason: 'AWB / tracking number is missing. Please update shipping details first.',
    };
  }

  const trackingUrl = validateTrackingUrl(input.trackingUrl);
  if (!trackingUrl) {
    return {
      eligible: false,
      reason:
        'A valid HTTPS tracking URL is missing. Please add the courier tracking link in Courier / Shipping Details first.',
    };
  }

  const orderNumber = (input.orderNumber ?? '').trim();
  if (!orderNumber) {
    return {
      eligible: false,
      reason: 'Order number is missing.',
    };
  }

  const productDetails = formatWhatsAppProductDetails(input.items);
  const message = buildWhatsAppShippingMessage({
    customerName: (input.customerName ?? '').trim() || 'Customer',
    orderNumber,
    productDetails,
    courierName,
    trackingNumber,
    trackingUrl,
    brandName: input.brandName,
  });

  return {
    eligible: true,
    phone,
    orderNumber,
    courierName,
    trackingNumber,
    trackingUrl,
    message,
    url: buildWhatsAppClickToChatUrl(phone, message),
  };
}

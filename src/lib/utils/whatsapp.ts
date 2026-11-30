/**
 * WhatsApp Support Number & Deep-Link Utilities
 * Never invents a fallback number; returns null when no valid number is configured.
 */

export function extractWhatsappDigits(raw: string | null | undefined): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  // Normalize 10-digit Indian mobile numbers to India country code (91)
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    digits = `91${digits}`;
  }
  return digits;
}

export function normalizeWhatsappNumber(raw: string | null | undefined): string {
  const digits = extractWhatsappDigits(raw);
  if (!digits) return '';
  return `+${digits}`;
}

export function isValidWhatsappNumber(raw: string | null | undefined): boolean {
  if (!raw || !raw.trim()) return false;
  const digits = extractWhatsappDigits(raw);
  return digits.length >= 10 && digits.length <= 15;
}

export function buildDefectReturnWhatsappUrl(params: {
  whatsappNumber: string | null | undefined;
  orderNumber: string;
  requestNumber: string;
  productName?: string;
}): string | null {
  if (!isValidWhatsappNumber(params.whatsappNumber)) {
    return null;
  }
  const digits = extractWhatsappDigits(params.whatsappNumber);
  const itemText = params.productName ? ` for ${params.productName}` : '';
  const message =
    `Hello Elavin Fashion Hub Support, I am sharing the complete unboxing video${itemText} ` +
    `for Order ${params.orderNumber} and Defect Return Request ${params.requestNumber}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

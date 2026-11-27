import 'server-only';

export interface RazorpayServerConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  currency: 'INR';
}

export function getRazorpayServerConfig(): RazorpayServerConfig | null {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!keyId || !keySecret || !webhookSecret) {
    return null;
  }

  return {
    keyId,
    keySecret,
    webhookSecret,
    currency: 'INR',
  };
}

/** Convert an INR amount at a system boundary to its integer paise value. */
export function rupeesToPaise(amount: number | string): number {
  if (typeof amount === 'number' && !Number.isFinite(amount)) {
    throw new Error('Invalid INR amount.');
  }
  const normalized = String(amount).trim();
  const match = normalized.match(/^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
  if (!match) throw new Error('Invalid INR amount.');

  const [, sign, whole, fraction = '', exponentText = '0'] = match;
  const exponent = Number(exponentText);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 100) {
    throw new Error('Invalid INR amount.');
  }
  const digits = BigInt(`${whole}${fraction}`);
  const decimalPlaces = fraction.length - exponent;
  if (decimalPlaces < -20 || decimalPlaces > 100) throw new Error('Invalid INR amount.');
  const absolutePaise = decimalPlaces <= 2
    ? digits * 10n ** BigInt(2 - decimalPlaces)
    : (() => {
        const divisor = 10n ** BigInt(decimalPlaces - 2);
        return (digits + divisor / 2n) / divisor;
      })();
  const signedPaise = sign === '-' ? -absolutePaise : absolutePaise;
  const result = Number(signedPaise);
  if (!Number.isSafeInteger(result)) throw new Error('INR amount exceeds the supported range.');
  return result;
}

/** Convert integer paise to the two-decimal INR representation stored in Postgres. */
export function paiseToRupees(amountInPaise: number): number {
  if (!Number.isSafeInteger(amountInPaise)) throw new Error('Invalid paise amount.');
  return amountInPaise / 100;
}

export function calculatePayablePaise(
  merchandisePaise: number,
  discountPaise: number,
  shippingPaise: number
): number {
  for (const value of [merchandisePaise, discountPaise, shippingPaise]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid checkout amount.');
  }
  return Math.max(0, merchandisePaise - discountPaise) + shippingPaise;
}

export function isExactPaiseMatch(expectedPaise: number, receivedPaise: number): boolean {
  return Number.isSafeInteger(expectedPaise) &&
    Number.isSafeInteger(receivedPaise) &&
    expectedPaise === receivedPaise;
}

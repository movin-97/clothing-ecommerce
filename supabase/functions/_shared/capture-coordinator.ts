export interface CapturePayment {
  id: string;
  status: string;
  captured?: boolean;
  [key: string]: unknown;
}

export interface CaptureDependencies<T extends CapturePayment> {
  claim(): Promise<'CLAIMED' | 'BUSY' | 'PAID' | 'UNKNOWN'>;
  capture(): Promise<T | null>;
  fetchCurrent(): Promise<T | null>;
  release(): Promise<void>;
}

export type CaptureResult<T> =
  | { state: 'CAPTURED'; payment: T }
  | { state: 'AUTHORIZED'; payment: T }
  | { state: 'BUSY' | 'UNKNOWN' | 'PAID' };

/** Serializes capture and resolves ambiguous gateway responses before retrying. */
export async function captureWithClaim<T extends CapturePayment>(
  dependencies: CaptureDependencies<T>
): Promise<CaptureResult<T>> {
  const claim = await dependencies.claim();
  if (claim !== 'CLAIMED') return { state: claim };

  let payment = await dependencies.capture();
  if (payment?.status === 'authorized') {
    await dependencies.release();
    return { state: 'AUTHORIZED', payment };
  }
  if (!payment || (payment.status !== 'captured' && payment.captured !== true)) {
    try {
      payment = await dependencies.fetchCurrent();
    } catch {
      return { state: 'UNKNOWN' };
    }
  }

  if (payment?.status === 'captured' || payment?.captured === true) {
    return { state: 'CAPTURED', payment };
  }
  if (payment?.status === 'authorized') {
    await dependencies.release();
    return { state: 'AUTHORIZED', payment };
  }
  if (payment) await dependencies.release();
  return { state: 'UNKNOWN' };
}

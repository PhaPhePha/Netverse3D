import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Canonicalizes a PayOS webhook `data` object by sorting keys alphabetically
 * and joining them as `key=value&...`, matching the PayOS HMAC-SHA256 spec.
 */
export function buildPayOsSignaturePayload(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .map((key) => {
      const raw = data[key];
      let normalized: string;
      if (raw === null || raw === undefined || raw === 'null' || raw === 'undefined') {
        normalized = '';
      } else if (typeof raw === 'object') {
        normalized = JSON.stringify(raw);
      } else {
        normalized = String(raw);
      }
      return `${key}=${normalized}`;
    })
    .join('&');
}

export function computePayOsHmacSignature(
  data: Record<string, unknown>,
  checksumKey: string,
): string {
  const canonical = buildPayOsSignaturePayload(data);
  return createHmac('sha256', checksumKey).update(canonical).digest('hex');
}

/**
 * Constant-time HMAC-SHA256 verification to prevent timing side-channel attacks.
 */
export function verifyPayOsWebhookSignature(
  data: Record<string, unknown>,
  receivedSignature: string | undefined,
  checksumKey: string,
): boolean {
  if (!receivedSignature || !checksumKey) {
    return false;
  }
  const expected = computePayOsHmacSignature(data, checksumKey);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(receivedSignature.trim().toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, receivedBuf);
}

import {
  buildPayOsSignaturePayload,
  computePayOsHmacSignature,
  verifyPayOsWebhookSignature,
} from './payos-signature.util';

describe('PayOS HMAC-SHA256 Signature Util', () => {
  const checksumKey = 'test_payos_checksum_secret_key_2026';

  it('sorts keys alphabetically and normalizes nullish values', () => {
    const canonical = buildPayOsSignaturePayload({
      orderCode: 123456,
      amount: 2000,
      description: 'NETVERSE',
      emptyVal: null,
    });
    expect(canonical).toBe('amount=2000&description=NETVERSE&emptyVal=&orderCode=123456');
  });

  it('accepts a valid HMAC-SHA256 signature and rejects tampered payload or wrong key', () => {
    const data = { orderCode: 999000111, amount: 2000, description: 'Goi 1h May Ao' };
    const validSig = computePayOsHmacSignature(data, checksumKey);

    expect(verifyPayOsWebhookSignature(data, validSig, checksumKey)).toBe(true);
    expect(verifyPayOsWebhookSignature({ ...data, amount: 999999 }, validSig, checksumKey)).toBe(false);
    expect(verifyPayOsWebhookSignature(data, 'invalid_signature', checksumKey)).toBe(false);
    expect(verifyPayOsWebhookSignature(data, validSig, 'wrong_key')).toBe(false);
  });
});

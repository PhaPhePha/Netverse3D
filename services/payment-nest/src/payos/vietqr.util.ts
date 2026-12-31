/**
 * Builds an EMVCo / VietQR (NAPAS 247) formatted QR payload with CRC-16/CCITT-FALSE.
 * Used in Sandbox Simulator mode when live PayOS Sandbox API credentials are not set.
 */
function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

export function computeCrc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQrPayload(params: {
  bin: string;
  accountNumber: string;
  amountVnd: number;
  description: string;
}): string {
  const beneficiary = tlv('00', params.bin) + tlv('01', params.accountNumber);
  const merchantAccount =
    tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');

  const safeDesc = params.description.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 25);
  const additionalData = tlv('08', safeDesc || 'NETVERSE3D');

  const payloadWithoutCrc =
    tlv('00', '01') + // Payload Format Indicator
    tlv('01', '12') + // Dynamic QR
    tlv('38', merchantAccount) + // NAPAS VietQR Consumer Presented Account
    tlv('53', '704') + // Currency VND
    tlv('54', String(params.amountVnd)) +
    tlv('58', 'VN') +
    tlv('62', additionalData) +
    '6304';

  return `${payloadWithoutCrc}${computeCrc16Ccitt(payloadWithoutCrc)}`;
}

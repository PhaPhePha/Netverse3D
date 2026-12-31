/**
 * Domain entities strictly enforcing Netverse3D Principle #1:
 *   Order != Entitlement != Seat Occupancy
 *
 * - PaymentOrder: Billing record linked to PayOS checkout link / QR.
 * - WebhookEventLog: Immutable PayOS callback log + idempotency key.
 * - RentalEntitlement: Time-bound authorization to use a Virtual PC in a cafe.
 */

export type PaymentOrderStatus =
  | 'PENDING'
  | 'PAID'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'FAILED';

export type WebhookProcessStatus =
  | 'PROCESSED'
  | 'DUPLICATE_IGNORED'
  | 'INVALID_SIGNATURE'
  | 'ORDER_NOT_FOUND';

export type EntitlementStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export type PayOsProviderMode = 'payos-sandbox-live' | 'sandbox-simulator';

export interface PayOsBankTransferInfo {
  bin: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  transferContent: string;
}

export interface PaymentOrder {
  id: string;
  orderCode: number;
  userId: string;
  cafeId: string;
  packageId: string;
  packageName: string;
  amountVnd: number;
  durationMinutes: number;
  status: PaymentOrderStatus;
  providerMode: PayOsProviderMode;
  payosPaymentLinkId: string;
  checkoutUrl: string;
  qrCode: string;
  bankInfo: PayOsBankTransferInfo;
  expiresAt: string;
  paidAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookEventLog {
  id: string;
  orderCode: number;
  eventHash: string;
  signatureValid: boolean;
  processedStatus: WebhookProcessStatus;
  rawPayload: Record<string, unknown>;
  receivedAt: string;
  processedAt: string;
}

export interface RentalEntitlement {
  id: string;
  orderId: string;
  userId: string;
  cafeId: string;
  status: EntitlementStatus;
  startsAt: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

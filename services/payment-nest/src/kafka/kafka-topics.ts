export const NETVERSE_KAFKA_TOPICS = {
  PAYMENT_VERIFIED: 'payment.order.verified',
  ENTITLEMENT_UPDATED: 'rental.entitlement.updated',
  LAYOUT_PUBLISHED: 'cafe.layout.published',
  AUDIT_LOG: 'system.audit.logged',
} as const;

export type NetverseKafkaTopic =
  (typeof NETVERSE_KAFKA_TOPICS)[keyof typeof NETVERSE_KAFKA_TOPICS];

export interface PaymentOrderVerifiedEvent {
  eventType: 'PAYMENT_ORDER_VERIFIED';
  eventId: string;
  orderId: string;
  orderCode: number;
  userId: string;
  cafeId: string;
  packageId: string;
  amountVnd: number;
  durationMinutes: number;
  verifiedAt: string;
}

export interface RentalEntitlementUpdatedEvent {
  eventType: 'RENTAL_ENTITLEMENT_UPDATED';
  eventId: string;
  action: 'GRANTED' | 'EXPIRED' | 'REVOKED';
  entitlementId: string;
  orderId: string;
  userId: string;
  cafeId: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  expiresAt: string;
  occurredAt: string;
}

export interface KafkaBusStatusSnapshot {
  enabled: boolean;
  connected: boolean;
  brokers: string[];
  requiredTopics: string[];
  existingTopics: string[];
  publishedCount: number;
  lastPublishedAt: string | null;
  lastError: string | null;
}

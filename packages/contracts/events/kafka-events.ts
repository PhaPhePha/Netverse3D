/**
 * NETVERSE3D - REDPANDA / KAFKA EVENT BUS & REDIS KEY CONTRACT v1
 * Gatekeeper: Nguyễn Hoàng Pha (NT) & Tô Nguyễn Khải (Mod 5)
 *
 * Khớp 100% với tên biến môi trường trong `.env.example` và `docker-compose.yml`.
 */

/**
 * 4 Kafka Topics chuẩn trên Redpanda (`:9092` nội bộ Docker / `localhost:19092` máy dev).
 */
export const KAFKA_TOPICS = {
  /** Payment Service phát sau khi verify chữ ký HMAC-SHA256 của PayOS Webhook thành công */
  PAYMENT_ORDER_VERIFIED: 'payment.order.verified',
  /** Payment Service phát khi cấp mới, cộng dồn hoặc thu hồi (Expiry Worker) quyền thuê máy ảo */
  RENTAL_ENTITLEMENT_UPDATED: 'rental.entitlement.updated',
  /** Business Service (builder-asset) phát khi Chủ tiệm Publish mặt bằng 3D hợp lệ mới */
  CAFE_LAYOUT_PUBLISHED: 'cafe.layout.published',
  /** Các service phát khi có hành động quản trị/bảo mật quan trọng để Admin Service lưu Audit Log */
  SYSTEM_AUDIT_LOGGED: 'system.audit.logged',
} as const;

export type KafkaTopicName = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

export interface KafkaEventEnvelope<TTopic extends KafkaTopicName, TPayload> {
  eventId: string;     // UUID v4 chống xử lý trùng ở phía Consumer
  topic: TTopic;
  occurredAt: string;  // ISO-8601 UTC
  producer: 'game-service' | 'business-service' | 'payment-service' | 'admin-service' | 'ai-service';
  payload: TPayload;
}

// ==================== 1. payment.order.verified ====================
export interface PaymentOrderVerifiedPayload {
  orderId: string;
  orderCode: number;
  userId: string;
  cafeId: string;
  packageId: string;
  amountVnd: number;
  durationMinutes: number;
  payosTransactionRef: string;
  verifiedAt: string;
}

// ==================== 2. rental.entitlement.updated ====================
export interface RentalEntitlementUpdatedPayload {
  entitlementId: string;
  userId: string;
  cafeId: string;
  packageId: string;
  sourceOrderCode?: number;
  action: 'GRANTED' | 'EXTENDED' | 'EXPIRED' | 'ADMIN_REVOKED';
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  expiresAt: string; // ISO-8601 UTC
}

// ==================== 3. cafe.layout.published ====================
export interface CafeLayoutPublishedPayload {
  cafeId: string;
  ownerId: string;
  layoutVersion: number;
  totalSeats: number;
  layoutJson: string; // Chuỗi JSON đã pass Server-side Layout Validation (layout.schema.json v1)
  publishedAt: string;
}

// ==================== 4. system.audit.logged ====================
export interface SystemAuditLoggedPayload {
  actorUserId: string;
  actorRole: 'PLAYER' | 'OWNER' | 'ADMIN' | 'SYSTEM';
  action: string;       // Ví dụ: 'USER_SUSPENDED' | 'CAFE_APPROVED' | 'QUOTA_UPDATED' | 'ENTITLEMENT_REVOKED'
  targetType: 'USER' | 'CAFE' | 'ASSET' | 'ORDER' | 'ENTITLEMENT' | 'SYSTEM_CONFIG';
  targetId: string;
  metadata?: Record<string, unknown>;
}

export type NetverseKafkaEvent =
  | KafkaEventEnvelope<typeof KAFKA_TOPICS.PAYMENT_ORDER_VERIFIED, PaymentOrderVerifiedPayload>
  | KafkaEventEnvelope<typeof KAFKA_TOPICS.RENTAL_ENTITLEMENT_UPDATED, RentalEntitlementUpdatedPayload>
  | KafkaEventEnvelope<typeof KAFKA_TOPICS.CAFE_LAYOUT_PUBLISHED, CafeLayoutPublishedPayload>
  | KafkaEventEnvelope<typeof KAFKA_TOPICS.SYSTEM_AUDIT_LOGGED, SystemAuditLoggedPayload>;

/**
 * Quy ước đặt tên Redis Keys thống nhất trên cụm Redis 7 (`:6379`) để tránh đụng key giữa các module.
 */
export const REDIS_KEYS = {
  /** Hash/Set danh sách người chơi đang ở trong phòng 3D (Mod 1 - Go) */
  roomPlayers: (cafeId: string) => `room:${cafeId}:players`,
  /** Khóa ghế độc quyền: SET seat_lock:{cafeId}:{seatId} {userId} NX EX 60 (Mod 1 - Go) */
  seatLock: (cafeId: string, seatId: string) => `seat_lock:${cafeId}:${seatId}`,
  /** Trạng thái online & phòng hiện tại của 1 user (Mod 1 - Go & Mod 3 - Discovery) */
  userPresence: (userId: string) => `presence:${userId}`,
  /** Cache quyền thuê máy ảo còn hạn: TTL = số giây còn lại của gói (Mod 5 ghi, Mod 1/2/3 đọc) */
  activeEntitlement: (cafeId: string, userId: string) => `entitlement:${cafeId}:${userId}`,
  /** Bộ đếm hạn ngạch gọi AI trong ngày (YYYY-MM-DD) của từng user (Mod 6 - Python) */
  aiDailyQuota: (userId: string, dateIso: string) => `ai:quota:${userId}:${dateIso}`,
} as const;

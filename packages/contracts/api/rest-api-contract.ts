/**
 * NETVERSE3D - UNIFIED REST API & GATEWAY ROUTING CONTRACT v1
 * Gatekeeper: Nguyễn Hoàng Pha (NT)
 *
 * Khớp 100% với cấu hình Nginx API Gateway (`infra/gateway/nginx.conf` tại cổng `:8080`).
 * Mọi Backend Service (NestJS, Go, Python FastAPI) và Frontend (`apps/web-client`)
 * tuân thủ cùng một khung JSON Envelope để xử lý dữ liệu và thông báo lỗi thống nhất.
 */

import type { UserRole } from '../ws/ws-protocol';

/**
 * Bảng tiền tố đường dẫn chuẩn qua API Gateway (`http://localhost:8080`).
 */
export const GATEWAY_ROUTES = {
  HEALTH: '/health',
  WEBSOCKET: '/ws',
  GAME: '/api/game',           // -> game-service:4000/*
  AUTH: '/api/auth',           // -> business-service:4001/auth/*
  BUSINESS: '/api/business',   // -> business-service:4001/* (cafes, packages, builder, assets, social)
  PAYMENTS: '/api/payments',   // -> payment-service:4002/*  (orders, webhooks/payos, entitlements)
  ADMIN: '/api/admin',         // -> admin-service:4003/*    (users, moderation, quotas, audit, reconciliation)
  AI: '/api/ai',               // -> ai-service:4004/*       (chat, jobs/:id, cancel, quota, health)
} as const;

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

/**
 * Chuẩn JSON trả về khi thành công (HTTP 200 / 201).
 */
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
  serverTime: string; // ISO-8601 UTC
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN_ROLE'
  | 'NOT_OWNED_RESOURCE'
  | 'RESOURCE_NOT_FOUND'
  | 'CONFLICT_DUPLICATE'
  | 'LAYOUT_INVALID'
  | 'ENTITLEMENT_REQUIRED'
  | 'PAYMENT_SIGNATURE_INVALID'
  | 'AI_QUEUE_FULL'
  | 'AI_QUOTA_EXCEEDED'
  | 'AI_TIMEOUT'
  | 'RATE_LIMITED'
  | 'ACCOUNT_SUSPENDED'
  | 'CAFE_SUSPENDED'
  | 'INTERNAL_ERROR';

/**
 * Chuẩn JSON trả về khi thất bại (HTTP 4xx / 5xx).
 */
export interface ApiErrorResponse {
  success: false;
  error: {
    code: ApiErrorCode;
    message: string; // Thông báo rõ ràng (ưu tiên tiếng Việt thân thiện cho UI)
    details?: string[] | Record<string, unknown>;
  };
  serverTime: string; // ISO-8601 UTC
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ==================== SHARED CROSS-MODULE DTOs ====================

/** Module 4 (Auth/User - Quốc Huy): Kết quả đăng nhập / làm mới token */
export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresInSec: number;
  user: {
    id: string;
    username: string;
    email: string;
    role: UserRole;
    avatarId: string;
  };
}

/** Module 3 (Café Discovery - Phúc An) & Module 1 (Room Presence - Hoàng Pha) */
export interface CafeSummaryDto {
  id: string;
  name: string;
  ownerId: string;
  ownerUsername: string;
  description: string;
  thumbnailUrl?: string;
  status: 'PENDING_APPROVAL' | 'PUBLISHED' | 'CLOSED' | 'SUSPENDED';
  onlinePlayers: number;
  maxCapacity: number; // Mặc định 100
  totalSeats: number;
  occupiedSeats: number;
}

/** Module 3 (Owner Packages - Phúc An) & Module 5 (PayOS Checkout - Nguyễn Khải) */
export interface RentalPackageDto {
  id: string;
  cafeId: string;
  name: string;
  priceVnd: number;
  durationMinutes: number;
  isActive: boolean;
}

export interface CreatePayOsOrderRequestDto {
  cafeId: string;
  packageId: string;
}

export interface CreatePayOsOrderResponseDto {
  orderId: string;
  orderCode: number; // Mã đơn số nguyên PayOS
  cafeId: string;
  packageId: string;
  amountVnd: number;
  durationMinutes: number;
  qrCode: string;
  checkoutUrl: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
  expiresAt: string;
}

export interface ActiveEntitlementDto {
  userId: string;
  cafeId: string;
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  expiresAt: string | null;
  remainingSeconds: number;
}

/**
 * Module 6 (Vietnamese Local AI & TTS - Phan Gia Huy):
 * Bắt buộc trả đủ 4 chỉ số độ trễ tách biệt phục vụ báo cáo đánh giá hiệu năng (M4 -> M6).
 */
export interface AiLatencyMetricsDto {
  queueDelayMs: number;      // 1. Thời gian chờ trong hàng đợi trước khi vào worker
  ttftMs: number;            // 2. Time To First Token từ Ollama (Qwen2.5-3B)
  totalAnswerMs: number;     // 3. Tổng thời gian sinh hoàn chỉnh câu trả lời văn bản
  ttsGenerationMs: number;   // 4. Thời gian Piper TTS sinh âm thanh + đẩy lên MinIO
}

export interface AiAssistantJobResponseDto {
  jobId: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'TIMEOUT' | 'FAILED';
  queuePosition?: number;
  replyText?: string;
  ttsAudioUrl?: string;      // URL file âm thanh trên bucket `netverse-tts-audio`
  metrics?: AiLatencyMetricsDto;
  remainingDailyQuota?: number;
}

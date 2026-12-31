// Dinh nghia kieu du lieu dung chung cho API Gateway, Auth, Cafe, PayOS, AI va WebSocket

// Tien to duong dan qua Nginx API Gateway
export const GATEWAY_ROUTES = {
  HEALTH: '/health',
  WEBSOCKET: '/ws',
  GAME: '/api/game',
  AUTH: '/api/auth',
  BUSINESS: '/api/business',
  PAYMENTS: '/api/payments',
  ADMIN: '/api/admin',
  AI: '/api/ai',
} as const;

// Vai tro nguoi dung trong he thong
export type UserRole = 'PLAYER' | 'OWNER' | 'ADMIN';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  displayName?: string | null;
  role: UserRole;
  avatarId: string;
  avatarPhotoUrl?: string | null;
}

export interface JwtClaims {
  sub: string;
  username: string;
  role: UserRole;
  avatarId?: string;
  iat?: number;
  exp?: number;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresInSec: number;
  user: AuthUser;
}

// Cau truc JSON Envelope chung cho phan hoi thanh cong va loi tu backend
export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
  serverTime: string;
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

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details?: string[] | Record<string, unknown>;
  };
  serverTime: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// Kieu du lieu preset avatar 3D va ho so avatar cua nguoi dung (Mod 3)
export interface AvatarPresetDto {
  id: string;
  name: string;
  styleLabel: string;
  accentColor: string;
  modelKey: string;
  isDefault: boolean;
}

export interface UserAvatarProfileDto {
  userId: string;
  username: string;
  email: string;
  displayName: string | null;
  role: UserRole;
  avatarId: string;
  preset: AvatarPresetDto;
  updatedAt: string;
}

export interface UpdateAvatarPayload {
  avatarId: string;
  displayName?: string;
}

// Kieu du lieu tiem Net va goi thue may ao
export type CafeStatus = 'PENDING_APPROVAL' | 'PUBLISHED' | 'CLOSED' | 'SUSPENDED';

export interface CafeSummaryDto {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  ownerUsername: string;
  description: string;
  thumbnailUrl?: string;
  status: CafeStatus;
  isOpen: boolean;
  onlinePlayers: number;
  maxCapacity: number;
  totalSeats: number;
  occupiedSeats: number;
  canJoin: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface QueryCafesParams {
  search?: string;
  availableOnly?: boolean;
  includeClosed?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateCafePayload {
  name: string;
  slug?: string;
  description?: string;
  thumbnailUrl?: string;
  maxCapacity?: number;
  isOpen?: boolean;
}

export interface UpdateCafePayload {
  name?: string;
  description?: string;
  thumbnailUrl?: string | null;
  maxCapacity?: number;
  isOpen?: boolean;
}

export interface DeleteCafeResultDto {
  deleted: true;
  id: string;
  slug: string;
}

export interface RentalPackageDto {
  id: string;
  cafeId: string;
  name: string;
  priceVnd: number;
  durationMinutes: number;
  isActive: boolean;
}

// Kieu du lieu don thanh toan PayOS va quyen su dung may ao
export type PaymentOrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED';

export type EntitlementStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface ActiveEntitlementDto {
  userId: string;
  cafeId: string;
  status: EntitlementStatus;
  expiresAt: string | null;
  remainingSeconds: number;
}

// Kieu du lieu hang doi tro ly AI tieng Viet va trang thai ket noi WebSocket
export interface AiLatencyMetricsDto {
  queueDelayMs: number;
  ttftMs: number;
  totalAnswerMs: number;
  ttsGenerationMs: number;
}

export interface AiAssistantJobResponseDto {
  jobId: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED' | 'TIMEOUT' | 'FAILED';
  queuePosition?: number;
  replyText?: string;
  ttsAudioUrl?: string;
  metrics?: AiLatencyMetricsDto;
  remainingDailyQuota?: number;
}

export type WsConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

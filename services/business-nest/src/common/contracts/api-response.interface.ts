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

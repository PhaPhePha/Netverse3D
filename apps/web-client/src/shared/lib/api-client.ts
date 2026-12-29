// Ham goi HTTP API qua Gateway: gan JWT, doc JSON envelope va chuan hoa loi
import { useAuthStore } from '@/shared/stores/useAuthStore';
import { useUiStore } from '@/shared/stores/useUiStore';
import {
  GATEWAY_ROUTES,
  type ApiErrorCode,
  type ApiResponse,
  type ApiSuccessResponse,
} from '@/shared/types/contracts';

// Bang anh xa ma loi API sang thong bao tieng Viet cho nguoi dung
export const API_ERROR_MESSAGES_VI: Record<ApiErrorCode, string> = {
  VALIDATION_ERROR: 'Dữ liệu gửi lên chưa hợp lệ, vui lòng kiểm tra lại.',
  UNAUTHORIZED: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.',
  FORBIDDEN_ROLE: 'Bạn không có quyền truy cập chức năng này.',
  NOT_OWNED_RESOURCE: 'Bạn chỉ được thao tác trên tiệm Net thuộc quyền sở hữu của mình.',
  RESOURCE_NOT_FOUND: 'Không tìm thấy dữ liệu yêu cầu.',
  CONFLICT_DUPLICATE: 'Dữ liệu đã tồn tại hoặc bị xung đột.',
  LAYOUT_INVALID: 'Mặt bằng tiệm 3D chưa hợp lệ (kiểm tra biên lưới hoặc chồng lấn).',
  ENTITLEMENT_REQUIRED: 'Bạn cần mua gói thuê máy ảo còn hiệu lực để sử dụng tính năng này.',
  PAYMENT_SIGNATURE_INVALID: 'Chữ ký xác thực thanh toán không hợp lệ.',
  AI_QUEUE_FULL: 'Hàng đợi trợ lý AI đang đầy, vui lòng thử lại sau giây lát.',
  AI_QUOTA_EXCEEDED: 'Bạn đã dùng hết hạn mức hỏi AI trong ngày hôm nay.',
  AI_TIMEOUT: 'Yêu cầu trợ lý AI vượt quá thời gian chờ (30 giây).',
  RATE_LIMITED: 'Bạn thao tác quá nhanh, vui lòng chậm lại vài giây.',
  ACCOUNT_SUSPENDED: 'Tài khoản của bạn hiện đang bị tạm khóa.',
  CAFE_SUSPENDED: 'Tiệm Net này hiện đang tạm ngưng hoạt động.',
  INTERNAL_ERROR: 'Hệ thống đang gặp sự cố tạm thời, vui lòng thử lại sau.',
};

// Lop loi chuan hoa gom ma HTTP, ma loi nghiep vu va chi tiet kem theo
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: string[] | Record<string, unknown>;
  readonly serverTime?: string;

  constructor(params: {
    status: number;
    code: ApiErrorCode;
    message?: string;
    details?: string[] | Record<string, unknown>;
    serverTime?: string;
  }) {
    super(params.message || API_ERROR_MESSAGES_VI[params.code]);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.serverTime = params.serverTime;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
  notifyOnError?: boolean;
}

// Suy ra ma loi mac dinh tu HTTP status khi backend khong tra ve JSON Envelope
function resolveHttpFallbackCode(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN_ROLE';
  if (status === 404) return 'RESOURCE_NOT_FOUND';
  if (status === 409) return 'CONFLICT_DUPLICATE';
  if (status === 422 || status === 400) return 'VALIDATION_ERROR';
  if (status === 429) return 'RATE_LIMITED';
  return 'INTERNAL_ERROR';
}

function isApiEnvelope(value: unknown): value is ApiResponse<unknown> {
  return typeof value === 'object' && value !== null && 'success' in value;
}

// Kiem tra loi do huy request bang AbortController de tranh bao loi mang gia
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

// Ham gui request chung: dinh kem Bearer token, xu ly JSON/FormData va bat loi mang
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiSuccessResponse<T>> {
  const { body, headers: customHeaders, skipAuth = false, notifyOnError = false, ...rest } = options;

  // Tu dong gan Bearer token tru khi goi API cong khai (skipAuth) hoac da tu truyen header Authorization
  const headers = new Headers(customHeaders);
  if (!skipAuth) {
    const token = useAuthStore.getState().accessToken;
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  // Giu nguyen FormData/Blob khi upload file, tu stringify voi object JSON
  let preparedBody: BodyInit | undefined;
  if (body instanceof FormData || typeof body === 'string' || body instanceof Blob) {
    preparedBody = body;
  } else if (body !== undefined && body !== null) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    preparedBody = JSON.stringify(body);
  }

  // fetch chi nem loi khi mat mang, nen gom thanh ApiClientError status 0 de giao dien xu ly dong nhat
  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers,
      body: preparedBody,
    });
  } catch (err) {
    if (isAbortError(err)) {
      throw err;
    }
    const networkErr = new ApiClientError({
      status: 0,
      code: 'INTERNAL_ERROR',
      message: 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng hoặc API Gateway.',
    });
    if (notifyOnError) {
      useUiStore.getState().addToast({ type: 'error', title: 'Lỗi kết nối', description: networkErr.message });
    }
    throw networkErr;
  }

  // Chi doc JSON khi phan hoi co noi dung JSON (tranh loi voi 204 No Content)
  let parsed: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (response.status !== 204 && contentType.includes('application/json')) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }
  }

  // Truong hop thanh cong dung chuan JSON Envelope
  if (response.ok && isApiEnvelope(parsed) && parsed.success === true) {
    return parsed as ApiSuccessResponse<T>;
  }

  // Truong hop thanh cong voi du lieu JSON thuan hoac phan hoi rong (vd: 204 No Content)
  if (response.ok && (parsed === null || !isApiEnvelope(parsed))) {
    return {
      success: true,
      data: (parsed ?? undefined) as T,
      serverTime: new Date().toISOString(),
    };
  }

  // Co envelope loi thi lay ma loi cua backend; khong co (Gateway tra 502/504, HTML...) thi suy ra tu HTTP status
  let error: ApiClientError;
  if (isApiEnvelope(parsed) && parsed.success === false) {
    const code = parsed.error.code ?? resolveHttpFallbackCode(response.status);
    error = new ApiClientError({
      status: response.status,
      code,
      message: parsed.error.message || API_ERROR_MESSAGES_VI[code],
      details: parsed.error.details,
      serverTime: parsed.serverTime,
    });
  } else {
    const code = resolveHttpFallbackCode(response.status);
    const gatewayMsg =
      response.status === 502 || response.status === 504
        ? 'Dịch vụ backend tạm thời không phản hồi qua API Gateway.'
        : API_ERROR_MESSAGES_VI[code];
    error = new ApiClientError({
      status: response.status,
      code,
      message: gatewayMsg,
    });
  }

  if (notifyOnError) {
    useUiStore.getState().addToast({
      type: 'error',
      title: 'Không thể hoàn tất yêu cầu',
      description: error.message,
    });
  }

  throw error;
}

// Cac phuong thuc goi nhanh theo HTTP method dung cho tat ca modules
export const apiClient = {
  routes: GATEWAY_ROUTES,
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

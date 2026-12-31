// Lop goi API Mod 3 qua API Gateway cho preset avatar, kham pha va CRUD tiem Net
import { ApiClientError, apiClient, isAbortError } from '@/shared/lib/api-client';
import {
  GATEWAY_ROUTES,
  type AvatarPresetDto,
  type CafeSummaryDto,
  type CreateCafePayload,
  type DeleteCafeResultDto,
  type PaginationMeta,
  type QueryCafesParams,
  type UpdateAvatarPayload,
  type UpdateCafePayload,
  type UserAvatarProfileDto,
} from '@/shared/types/contracts';

export { isAbortError };

export interface DiscoverCafesResult {
  items: CafeSummaryDto[];
  meta: PaginationMeta;
}

const BUSINESS_BASE = GATEWAY_ROUTES.BUSINESS;

// Tao chuoi query string cho API kham pha tiem Net, bo qua gia tri rong hoac undefined
export function buildCafesQueryString(params?: QueryCafesParams): string {
  if (!params) return '';
  const query = new URLSearchParams();
  const keyword = params.search?.trim();
  if (keyword) {
    query.set('search', keyword);
  }
  if (params.availableOnly !== undefined) {
    query.set('availableOnly', String(params.availableOnly));
  }
  if (params.includeClosed !== undefined) {
    query.set('includeClosed', String(params.includeClosed));
  }
  if (params.page !== undefined) {
    query.set('page', String(params.page));
  }
  if (params.limit !== undefined) {
    query.set('limit', String(params.limit));
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

// Lay thong bao loi de hien thi tren UI (uu tien chi tiet validate dau tien neu co)
export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Không thể xử lý yêu cầu, vui lòng thử lại.',
): string {
  if (error instanceof ApiClientError) {
    if (Array.isArray(error.details) && error.details.length > 0) {
      return String(error.details[0]);
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

// Loai bo chuoi rong o cac truong tuy chon de khong vuong validate @Matches / @IsUrl o backend
function cleanCafeCreatePayload(payload: CreateCafePayload): CreateCafePayload {
  const cleaned: CreateCafePayload = {
    name: payload.name.trim(),
  };
  const slug = payload.slug?.trim();
  if (slug) cleaned.slug = slug;
  const description = payload.description?.trim();
  if (description) cleaned.description = description;
  const thumbnailUrl = payload.thumbnailUrl?.trim();
  if (thumbnailUrl) cleaned.thumbnailUrl = thumbnailUrl;
  if (payload.maxCapacity !== undefined) cleaned.maxCapacity = payload.maxCapacity;
  if (payload.isOpen !== undefined) cleaned.isOpen = payload.isOpen;
  return cleaned;
}

function cleanCafeUpdatePayload(payload: UpdateCafePayload): UpdateCafePayload {
  const cleaned: UpdateCafePayload = {};
  if (payload.name !== undefined) cleaned.name = payload.name.trim();
  if (payload.description !== undefined) cleaned.description = payload.description.trim();
  if (payload.thumbnailUrl !== undefined) {
    cleaned.thumbnailUrl =
      payload.thumbnailUrl === null ? null : payload.thumbnailUrl.trim() || null;
  }
  if (payload.maxCapacity !== undefined) cleaned.maxCapacity = payload.maxCapacity;
  if (payload.isOpen !== undefined) cleaned.isOpen = payload.isOpen;
  return cleaned;
}

export const mod3Api = {
  // Lay danh muc preset avatar 3D cong khai
  async listAvatarPresets(signal?: AbortSignal): Promise<AvatarPresetDto[]> {
    const res = await apiClient.get<AvatarPresetDto[]>(`${BUSINESS_BASE}/avatars/presets`, {
      skipAuth: true,
      signal,
    });
    return res.data;
  },

  // Lay thong tin avatar hien tai cua tai khoan dang dang nhap
  async getMyAvatar(signal?: AbortSignal): Promise<UserAvatarProfileDto> {
    const res = await apiClient.get<UserAvatarProfileDto>(`${BUSINESS_BASE}/avatars/me`, {
      signal,
    });
    return res.data;
  },

  // Cap nhat preset avatar va ten hien thi (neu co)
  async updateMyAvatar(payload: UpdateAvatarPayload): Promise<UserAvatarProfileDto> {
    const body: UpdateAvatarPayload = {
      avatarId: payload.avatarId.trim(),
    };
    const displayName = payload.displayName?.trim();
    if (displayName) body.displayName = displayName;
    const res = await apiClient.patch<UserAvatarProfileDto>(`${BUSINESS_BASE}/avatars/me`, body);
    return res.data;
  },

  // Trang Kham pha: lay danh sach tiem Net da duyet kem so nguoi online va phan trang
  async discoverCafes(
    params?: QueryCafesParams,
    signal?: AbortSignal,
  ): Promise<DiscoverCafesResult> {
    const qs = buildCafesQueryString(params);
    const res = await apiClient.get<CafeSummaryDto[]>(`${BUSINESS_BASE}/cafes${qs}`, {
      skipAuth: true,
      signal,
    });
    return {
      items: res.data,
      meta: res.meta ?? {
        page: params?.page ?? 1,
        limit: params?.limit ?? 12,
        totalItems: res.data.length,
        totalPages: 1,
      },
    };
  },

  // Xem chi tiet 1 tiem Net cong khai theo UUID hoac slug
  async getCafeDetail(idOrSlug: string, signal?: AbortSignal): Promise<CafeSummaryDto> {
    const res = await apiClient.get<CafeSummaryDto>(
      `${BUSINESS_BASE}/cafes/${encodeURIComponent(idOrSlug)}`,
      { skipAuth: true, signal },
    );
    return res.data;
  },

  // Lay danh sach tat ca tiem thuoc so huu cua Chu tiem hien tai
  async listMyCafes(signal?: AbortSignal): Promise<CafeSummaryDto[]> {
    const res = await apiClient.get<CafeSummaryDto[]>(`${BUSINESS_BASE}/cafes/mine`, {
      signal,
    });
    return res.data;
  },

  // Tao ho so tiem Net moi (trang thai ban dau PENDING_APPROVAL)
  async createCafe(payload: CreateCafePayload): Promise<CafeSummaryDto> {
    const res = await apiClient.post<CafeSummaryDto>(
      `${BUSINESS_BASE}/cafes`,
      cleanCafeCreatePayload(payload),
    );
    return res.data;
  },

  // Cap nhat thong tin co ban hoac dong/mo cua tiem Net
  async updateCafe(idOrSlug: string, payload: UpdateCafePayload): Promise<CafeSummaryDto> {
    const res = await apiClient.patch<CafeSummaryDto>(
      `${BUSINESS_BASE}/cafes/${encodeURIComponent(idOrSlug)}`,
      cleanCafeUpdatePayload(payload),
    );
    return res.data;
  },

  // Xoa ho so tiem Net co ban (chan khi phong con nguoi choi online)
  async deleteCafe(idOrSlug: string): Promise<DeleteCafeResultDto> {
    const res = await apiClient.delete<DeleteCafeResultDto>(
      `${BUSINESS_BASE}/cafes/${encodeURIComponent(idOrSlug)}`,
    );
    return res.data;
  },
};

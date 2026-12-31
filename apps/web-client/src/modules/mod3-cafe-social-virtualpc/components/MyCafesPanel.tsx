// Bang quan ly danh sach tiem Net cua Chu tiem voi day du thao tac CRUD va dong/mo cua
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Cuboid,
  Monitor,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Store,
  Trash2,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { OwnerCafeFormModal } from '@/modules/mod3-cafe-social-virtualpc/components/OwnerCafeFormModal';
import { MOCK_CAFES } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import {
  extractApiErrorMessage,
  isAbortError,
  mod3Api,
} from '@/modules/mod3-cafe-social-virtualpc/services/mod3Api';
import {
  Badge,
  Button,
  EmptyState,
  Modal,
  Skeleton,
} from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import { useAuthStore, useUiStore } from '@/shared/stores';
import type {
  CafeSummaryDto,
  CreateCafePayload,
  UpdateCafePayload,
} from '@/shared/types/contracts';

export interface MyCafesPanelProps {
  selectedCafeId: string | null;
  onSelectCafe: (cafe: CafeSummaryDto | null) => void;
}

function getOwnerCafeBadge(cafe: CafeSummaryDto): {
  label: string;
  variant: 'success' | 'warning' | 'danger' | 'neutral';
} {
  if (cafe.status === 'PENDING_APPROVAL') return { label: 'Chờ duyệt', variant: 'warning' };
  if (cafe.status === 'SUSPENDED') return { label: 'Tạm khóa', variant: 'danger' };
  if (cafe.status === 'CLOSED' || !cafe.isOpen) return { label: 'Tạm đóng', variant: 'neutral' };
  return { label: 'Đang mở', variant: 'success' };
}

// shortcut: tao du lieu tam khi chay DEV mock jwt hoac offline fallback
function buildLocalDevCafes(username: string): CafeSummaryDto[] {
  return [
    { ...MOCK_CAFES[0], ownerUsername: username },
    { ...MOCK_CAFES[5], ownerUsername: username },
  ];
}

// Sinh slug kebab-case cuc bo chi dung cho che do DEV
function toLocalSlug(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `tiem-${Date.now()}`
  );
}

export function MyCafesPanel({ selectedCafeId, onSelectCafe }: MyCafesPanelProps) {
  const navigate = useNavigate();
  const { user, accessToken, isAuthenticated } = useAuthStore();
  const addToast = useUiStore((s) => s.addToast);

  const isDevMockSession = Boolean(accessToken?.startsWith('dev-mock-jwt-'));

  const [cafes, setCafes] = useState<CafeSummaryDto[]>([]);
  const [isLoading, setIsLoading] = useState(!isDevMockSession);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [useLocalMode, setUseLocalMode] = useState(isDevMockSession);
  const [reloadTick, setReloadTick] = useState(0);

  const [formModal, setFormModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    cafe: CafeSummaryDto | null;
  }>({ open: false, mode: 'create', cafe: null });
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<CafeSummaryDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Giu tham chieu moi nhat de khong refetch API moi khi doi tiem dang chon
  const onSelectCafeRef = useRef(onSelectCafe);
  const selectedCafeIdRef = useRef(selectedCafeId);
  onSelectCafeRef.current = onSelectCafe;
  selectedCafeIdRef.current = selectedCafeId;

  useEffect(() => {
    setUseLocalMode(isDevMockSession);
  }, [isDevMockSession]);

  useEffect(() => {
    if (useLocalMode) {
      const localItems = buildLocalDevCafes(user?.username ?? 'owner01');
      setCafes(localItems);
      setErrorMessage(null);
      setIsLoading(false);
      if (!selectedCafeIdRef.current || !localItems.some((c) => c.id === selectedCafeIdRef.current)) {
        onSelectCafeRef.current(localItems[0] ?? null);
      }
      return;
    }

    if (!isAuthenticated) {
      setCafes([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setErrorMessage(null);

    mod3Api
      .listMyCafes(controller.signal)
      .then((items) => {
        setCafes(items);
        const currentId = selectedCafeIdRef.current;
        const stillExists = currentId ? items.find((item) => item.id === currentId) : undefined;
        onSelectCafeRef.current(stillExists ?? items[0] ?? null);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setCafes([]);
        setErrorMessage(extractApiErrorMessage(error, 'Không thể tải danh sách tiệm Net của bạn.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [isAuthenticated, reloadTick, useLocalMode, user?.username]);

  const handleCreate = async (payload: CreateCafePayload) => {
    setIsSubmittingForm(true);
    try {
      let created: CafeSummaryDto;
      if (useLocalMode) {
        const slug = payload.slug || toLocalSlug(payload.name);
        created = {
          id: `local-${Date.now()}`,
          slug,
          name: payload.name,
          ownerId: user?.id ?? 'dev-owner-001',
          ownerUsername: user?.username ?? 'owner01',
          description: payload.description ?? '',
          thumbnailUrl: payload.thumbnailUrl,
          status: 'PENDING_APPROVAL',
          isOpen: payload.isOpen ?? true,
          onlinePlayers: 0,
          maxCapacity: payload.maxCapacity ?? 100,
          totalSeats: 12,
          occupiedSeats: 0,
          canJoin: false,
        };
      } else {
        created = await mod3Api.createCafe(payload);
      }

      setCafes((prev) => [created, ...prev]);
      onSelectCafe(created);
      setFormModal({ open: false, mode: 'create', cafe: null });
      addToast({
        type: 'success',
        title: 'Đã tạo tiệm Net',
        description: 'Tiệm đang ở trạng thái chờ quản trị viên duyệt.',
      });
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleEdit = async (cafeId: string, payload: UpdateCafePayload) => {
    setIsSubmittingForm(true);
    try {
      let updated: CafeSummaryDto;
      if (useLocalMode) {
        const existing = cafes.find((item) => item.id === cafeId);
        if (!existing) throw new Error('Không tìm thấy tiệm Net cần cập nhật.');
        const nextIsOpen = payload.isOpen ?? existing.isOpen;
        let nextStatus = existing.status;
        if (existing.status === 'PUBLISHED' && !nextIsOpen) nextStatus = 'CLOSED';
        if (existing.status === 'CLOSED' && nextIsOpen) nextStatus = 'PUBLISHED';
        updated = {
          ...existing,
          name: payload.name ?? existing.name,
          description: payload.description !== undefined ? payload.description : existing.description,
          thumbnailUrl:
            payload.thumbnailUrl !== undefined
              ? payload.thumbnailUrl || undefined
              : existing.thumbnailUrl,
          maxCapacity: payload.maxCapacity ?? existing.maxCapacity,
          isOpen: nextIsOpen,
          status: nextStatus,
          canJoin: nextStatus === 'PUBLISHED' && nextIsOpen && existing.onlinePlayers < (payload.maxCapacity ?? existing.maxCapacity),
        };
      } else {
        updated = await mod3Api.updateCafe(cafeId, payload);
      }

      setCafes((prev) => prev.map((item) => (item.id === cafeId ? updated : item)));
      if (selectedCafeId === cafeId) {
        onSelectCafe(updated);
      }
      setFormModal({ open: false, mode: 'edit', cafe: null });
      addToast({
        type: 'success',
        title: 'Đã cập nhật tiệm Net',
        description: `Thông tin tiệm "${updated.name}" đã được lưu.`,
      });
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleToggleOpen = async (cafe: CafeSummaryDto) => {
    if (cafe.status !== 'PUBLISHED' && cafe.status !== 'CLOSED') return;
    setTogglingId(cafe.id);
    const nextIsOpen = !cafe.isOpen;

    try {
      let updated: CafeSummaryDto;
      if (useLocalMode) {
        const nextStatus = nextIsOpen ? 'PUBLISHED' : 'CLOSED';
        updated = {
          ...cafe,
          isOpen: nextIsOpen,
          status: nextStatus,
          canJoin: nextStatus === 'PUBLISHED' && nextIsOpen && cafe.onlinePlayers < cafe.maxCapacity,
        };
      } else {
        updated = await mod3Api.updateCafe(cafe.id, { isOpen: nextIsOpen });
      }

      setCafes((prev) => prev.map((item) => (item.id === cafe.id ? updated : item)));
      if (selectedCafeId === cafe.id) {
        onSelectCafe(updated);
      }
      addToast({
        type: 'success',
        title: nextIsOpen ? 'Đã mở cửa tiệm' : 'Đã tạm đóng tiệm',
        description: `"${updated.name}" hiện đang ${nextIsOpen ? 'mở cửa' : 'tạm đóng'}.`,
      });
    } catch (error: unknown) {
      addToast({
        type: 'error',
        title: 'Không thể đổi trạng thái tiệm',
        description: extractApiErrorMessage(error),
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      if (useLocalMode) {
        if (deleteTarget.onlinePlayers > 0) {
          throw new Error('Không thể xóa tiệm Net khi vẫn còn người chơi đang ở trong phòng.');
        }
      } else {
        await mod3Api.deleteCafe(deleteTarget.id);
      }

      const remaining = cafes.filter((item) => item.id !== deleteTarget.id);
      setCafes(remaining);
      if (selectedCafeId === deleteTarget.id) {
        onSelectCafe(remaining[0] ?? null);
      }
      addToast({
        type: 'success',
        title: 'Đã xóa tiệm Net',
        description: `Đã xóa "${deleteTarget.name}" khỏi danh sách của bạn.`,
      });
      setDeleteTarget(null);
    } catch (error: unknown) {
      const msg = extractApiErrorMessage(error, 'Không thể xóa tiệm Net.');
      setDeleteError(msg);
      addToast({ type: 'error', title: 'Chưa xóa được tiệm Net', description: msg });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold tracking-tight text-text-primary">
            Tiệm Net của tôi
          </h2>
          {!isLoading && (
            <Badge variant="neutral" className="tabular-nums">
              {cafes.length}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isDevMockSession && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isLoading}
              leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />}
              onClick={() => {
                setUseLocalMode(false);
                setReloadTick((n) => n + 1);
              }}
            >
              Làm mới
            </Button>
          )}
          <Button
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setFormModal({ open: true, mode: 'create', cafe: null })}
          >
            Tạo tiệm mới
          </Button>
        </div>
      </div>

      {useLocalMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border-strong bg-bg-surface px-4 py-2.5 text-xs text-text-secondary">
          <span>Đang chạy ở chế độ DEV: dữ liệu tạo/sửa chỉ lưu tạm trên trình duyệt.</span>
          {!isDevMockSession && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setUseLocalMode(false);
                setReloadTick((n) => n + 1);
              }}
            >
              Kết nối lại API
            </Button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <Skeleton className="h-36 w-full rounded-[14px]" />
          <Skeleton className="h-36 w-full rounded-[14px]" />
        </div>
      ) : errorMessage && !useLocalMode ? (
        <div className="flex flex-col items-start gap-3 rounded-[14px] border border-danger/35 bg-bg-surface p-5">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div>
              <p className="text-sm font-medium text-text-primary">
                Không tải được danh sách tiệm của bạn
              </p>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary">{errorMessage}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setReloadTick((n) => n + 1)}>
              Thử lại
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setUseLocalMode(true)}>
              Dùng dữ liệu mẫu
            </Button>
          </div>
        </div>
      ) : cafes.length === 0 ? (
        <EmptyState
          icon={<Store className="h-5 w-5" />}
          title="Bạn chưa có tiệm Net nào"
          description="Tạo hồ sơ tiệm đầu tiên để bắt đầu quản lý phòng máy và dựng mặt bằng 3D."
          action={
            <Button
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setFormModal({ open: true, mode: 'create', cafe: null })}
            >
              Tạo tiệm đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {cafes.map((cafe) => {
            const badge = getOwnerCafeBadge(cafe);
            const isSelected = cafe.id === selectedCafeId;
            const canToggle = cafe.status === 'PUBLISHED' || cafe.status === 'CLOSED';

            return (
              <div
                key={cafe.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCafe(cafe)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCafe(cafe);
                  }
                }}
                className={cn(
                  'flex flex-col justify-between gap-3 rounded-[14px] border p-4 text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'border-accent bg-brand/30'
                    : 'border-border bg-bg-surface hover:border-border-strong',
                )}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-text-primary">{cafe.name}</h3>
                    <Badge variant={badge.variant} dot className="shrink-0">
                      {badge.label}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-text-secondary">
                    {cafe.description || 'Chưa có mô tả cho tiệm Net này.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-text-muted" />
                      {cafe.onlinePlayers}/{cafe.maxCapacity} người
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Monitor className="h-3.5 w-3.5 text-text-muted" />
                      {cafe.totalSeats} ghế
                    </span>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2 border-t border-border pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canToggle}
                    isLoading={togglingId === cafe.id}
                    leftIcon={<Power className="h-3.5 w-3.5" />}
                    onClick={() => void handleToggleOpen(cafe)}
                  >
                    {cafe.isOpen && cafe.status === 'PUBLISHED' ? 'Đóng cửa' : 'Mở cửa'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => setFormModal({ open: true, mode: 'edit', cafe })}
                  >
                    Sửa
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Cuboid className="h-3.5 w-3.5" />}
                    onClick={() => navigate(`/owner/builder/${cafe.id}`)}
                  >
                    Builder 3D
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(cafe);
                    }}
                  >
                    Xóa
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <OwnerCafeFormModal
        open={formModal.open}
        mode={formModal.mode}
        initialCafe={formModal.cafe}
        isSubmitting={isSubmittingForm}
        onClose={() => setFormModal({ open: false, mode: 'create', cafe: null })}
        onSubmitCreate={handleCreate}
        onSubmitEdit={handleEdit}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={isDeleting ? () => undefined : () => setDeleteTarget(null)}
        closeOnBackdrop={!isDeleting}
        size="sm"
        title="Xác nhận xóa tiệm Net"
        description="Hành động này sẽ xóa hồ sơ tiệm khỏi hệ thống và không thể hoàn tác."
        footer={
          <>
            <Button variant="ghost" disabled={isDeleting} onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              Xóa tiệm
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3 text-xs leading-relaxed text-text-secondary">
          <p>
            Bạn có chắc muốn xóa tiệm{' '}
            <strong className="text-text-primary">{deleteTarget?.name}</strong>? Hệ thống sẽ chặn
            xóa nếu trong phòng đang có người chơi online.
          </p>
          {deleteError && (
            <div className="flex items-start gap-2 rounded-[10px] border border-danger/35 bg-danger/10 px-3 py-2 text-text-primary">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <span>{deleteError}</span>
            </div>
          )}
        </div>
      </Modal>
    </section>
  );
}

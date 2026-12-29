// Trang Kham pha Tiem Net 3D (D01 Desktop / M01 Mobile) ket noi API /api/business/cafes
import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';
import { CafeCard } from '@/modules/mod3-cafe-social-virtualpc/components/CafeCard';
import { ExploreSidebar } from '@/modules/mod3-cafe-social-virtualpc/components/ExploreSidebar';
import { MOCK_CAFES } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import {
  extractApiErrorMessage,
  isAbortError,
  mod3Api,
} from '@/modules/mod3-cafe-social-virtualpc/services/mod3Api';
import { Button, EmptyState, Input, Skeleton, Tabs } from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import type { CafeSummaryDto, PaginationMeta } from '@/shared/types/contracts';

type ExploreFilter = 'all' | 'open' | 'available';

const PAGE_LIMIT = 12;

const INITIAL_META: PaginationMeta = {
  page: 1,
  limit: PAGE_LIMIT,
  totalItems: 0,
  totalPages: 1,
};

// Loc danh sach mau cuc bo khi nguoi dung chon che do xem du lieu mau
function filterMockCafes(keyword: string, filter: ExploreFilter, page: number) {
  const normalized = keyword.trim().toLowerCase();
  const filtered = MOCK_CAFES.filter((cafe) => {
    const matchesText =
      !normalized ||
      cafe.name.toLowerCase().includes(normalized) ||
      cafe.slug.toLowerCase().includes(normalized) ||
      cafe.description.toLowerCase().includes(normalized);
    if (!matchesText) return false;

    if (filter === 'open') return cafe.status === 'PUBLISHED';
    if (filter === 'available') return cafe.canJoin;
    return true;
  });

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_LIMIT));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_LIMIT;

  return {
    items: filtered.slice(start, start + PAGE_LIMIT),
    meta: {
      page: safePage,
      limit: PAGE_LIMIT,
      totalItems,
      totalPages,
    },
  };
}

export function CafeExplorePage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filter, setFilter] = useState<ExploreFilter>('all');
  const [page, setPage] = useState(1);

  const [cafes, setCafes] = useState<CafeSummaryDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(INITIAL_META);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [useMockFallback, setUseMockFallback] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Tri hoan tu khoa tim kiem 300ms de giam so request gui len API
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Goi API kham pha tiem Net hoac chuyen sang du lieu mau khi nguoi dung chon fallback
  useEffect(() => {
    if (useMockFallback) {
      const mockResult = filterMockCafes(debouncedQuery, filter, page);
      setCafes(mockResult.items);
      setMeta(mockResult.meta);
      setErrorMessage(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setErrorMessage(null);

    mod3Api
      .discoverCafes(
        {
          search: debouncedQuery || undefined,
          includeClosed: filter === 'all',
          availableOnly: filter === 'available',
          page,
          limit: PAGE_LIMIT,
        },
        controller.signal,
      )
      .then((result) => {
        setCafes(result.items);
        setMeta(result.meta);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setCafes([]);
        setMeta(INITIAL_META);
        setErrorMessage(extractApiErrorMessage(error, 'Không thể tải danh sách tiệm Net từ máy chủ.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [debouncedQuery, filter, page, reloadTick, useMockFallback]);

  const summary = useMemo(() => {
    const openCafes = cafes.filter((c) => c.status === 'PUBLISHED' && c.isOpen);
    const totalOnline = openCafes.reduce((sum, c) => sum + c.onlinePlayers, 0);
    const totalFreeSeats = openCafes.reduce(
      (sum, c) => sum + Math.max(0, c.totalSeats - c.occupiedSeats),
      0,
    );
    return {
      openCount: openCafes.length,
      totalOnline,
      totalFreeSeats,
    };
  }, [cafes]);

  const hasActiveFilter = Boolean(debouncedQuery) || filter !== 'all';

  const handleFilterChange = (nextId: string) => {
    setFilter(nextId as ExploreFilter);
    setPage(1);
  };

  const handleRefresh = () => {
    if (useMockFallback) {
      setUseMockFallback(false);
    }
    setReloadTick((n) => n + 1);
  };

  const handleResetFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setFilter('all');
    setPage(1);
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Tieu de, thong ke nhanh va o tim kiem */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">
            Khám phá tiệm Net
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-text-secondary tabular-nums">
            <span>
              Đang mở: <strong className="text-text-primary">{summary.openCount}</strong>
            </span>
            <span>
              Online: <strong className="text-success">{summary.totalOnline}</strong>
            </span>
            <span>
              Ghế trống: <strong className="text-accent">{summary.totalFreeSeats}</strong>
            </span>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="flex-1 sm:w-64">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm tên tiệm Net..."
              leftIcon={<Search className="h-4 w-4" />}
              aria-label="Tìm tên tiệm Net"
            />
          </div>
          <Button
            size="md"
            variant="secondary"
            onClick={handleRefresh}
            disabled={isLoading}
            aria-label="Làm mới danh sách tiệm Net"
            title="Làm mới danh sách"
            leftIcon={<RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />}
          >
            <span className="hidden sm:inline">Làm mới</span>
          </Button>
        </div>
      </div>

      {/* Thong bao khi dang xem du lieu mau cuc bo */}
      {useMockFallback && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border-strong bg-bg-surface px-4 py-2.5 text-xs text-text-secondary">
          <span>Đang xem dữ liệu mẫu cục bộ.</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setUseMockFallback(false);
              setReloadTick((n) => n + 1);
            }}
          >
            Kết nối lại API
          </Button>
        </div>
      )}

      {/* Bo loc trang thai tiem */}
      <Tabs
        activeId={filter}
        onChange={handleFilterChange}
        items={[
          {
            id: 'all',
            label: 'Tất cả',
            badge: filter === 'all' && !isLoading ? meta.totalItems : undefined,
          },
          {
            id: 'open',
            label: 'Đang mở',
            badge: filter === 'open' && !isLoading ? meta.totalItems : undefined,
          },
          {
            id: 'available',
            label: 'Còn ghế trống',
            badge: filter === 'available' && !isLoading ? meta.totalItems : undefined,
          },
        ]}
      />

      {/* Bo cuc 2 cot tren Desktop: luoi tiem Net ben trai + cot phu ben phai */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_290px]">
        <div className="flex flex-col gap-5">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-48 w-full rounded-[14px]" />
              ))}
            </div>
          ) : errorMessage && !useMockFallback ? (
            <div className="flex flex-col items-start gap-3 rounded-[14px] border border-danger/35 bg-bg-surface p-5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
                <div>
                  <p className="text-sm font-medium text-text-primary">
                    Không tải được danh sách tiệm Net
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    {errorMessage}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => setReloadTick((n) => n + 1)}>
                  Thử lại
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setUseMockFallback(true)}
                >
                  Xem dữ liệu mẫu
                </Button>
              </div>
            </div>
          ) : cafes.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title={hasActiveFilter ? 'Không tìm thấy tiệm phù hợp' : 'Chưa có tiệm Net nào được mở'}
              description={
                hasActiveFilter
                  ? 'Thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc khác.'
                  : 'Hãy tải lại danh sách sau ít phút khi chủ tiệm hoàn tất duyệt phòng.'
              }
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={hasActiveFilter ? handleResetFilters : handleRefresh}
                >
                  {hasActiveFilter ? 'Đặt lại bộ lọc' : 'Tải lại danh sách'}
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {cafes.map((cafe) => (
                  <CafeCard key={cafe.id} cafe={cafe} />
                ))}
              </div>

              {meta.totalPages > 1 && (
                <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="text-xs text-text-secondary tabular-nums">
                    Trang {meta.page} / {meta.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={meta.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Trang trước
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={meta.page >= meta.totalPages}
                      onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                    >
                      Trang sau
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Cot phu ben phai: trang thai goi thue va ban be dang truc tuyen */}
        <ExploreSidebar />
      </div>
    </div>
  );
}

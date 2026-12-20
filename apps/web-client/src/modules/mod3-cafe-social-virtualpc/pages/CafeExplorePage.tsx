// Trang Kham pha Tiem Net 3D (D01 Desktop / M01 Mobile)
import { useMemo, useState } from 'react';
import { ArrowRight, Clock, Monitor, Search, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  MOCK_CAFES,
  MOCK_FRIENDS,
} from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Tabs,
} from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import { useRoomStore } from '@/shared/stores';
import type { CafeSummaryDto } from '@/shared/types/contracts';

type ExploreFilter = 'all' | 'open' | 'available';

function getCafeStatusMeta(cafe: CafeSummaryDto): {
  label: string;
  variant: 'success' | 'danger' | 'neutral';
  canJoin: boolean;
} {
  if (cafe.status !== 'PUBLISHED') {
    return { label: 'Tạm đóng', variant: 'neutral', canJoin: false };
  }
  if (cafe.onlinePlayers >= cafe.maxCapacity) {
    return { label: 'Đầy phòng', variant: 'danger', canJoin: false };
  }
  return { label: 'Đang mở', variant: 'success', canJoin: true };
}

export function CafeExplorePage() {
  const navigate = useNavigate();
  const entitlement = useRoomStore((s) => s.entitlement);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ExploreFilter>('all');

  // Tinh tong chi so hien thi o dai thong ke dau trang
  const summary = useMemo(() => {
    const openCafes = MOCK_CAFES.filter((c) => c.status === 'PUBLISHED');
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
  }, []);

  // Loc theo tu khoa (ten, mo ta) truoc, sau do theo bo loc: 'open' = dang mo, 'available' = dang mo va con cho/con ghe
  const filteredCafes = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return MOCK_CAFES.filter((cafe) => {
      const matchesText =
        !normalized ||
        cafe.name.toLowerCase().includes(normalized) ||
        cafe.description.toLowerCase().includes(normalized);
      if (!matchesText) return false;

      if (filter === 'open') return cafe.status === 'PUBLISHED';
      if (filter === 'available') {
        return (
          cafe.status === 'PUBLISHED' &&
          cafe.onlinePlayers < cafe.maxCapacity &&
          cafe.occupiedSeats < cafe.totalSeats
        );
      }
      return true;
    });
  }, [query, filter]);

  const onlineFriends = MOCK_FRIENDS.filter((f) => f.status !== 'offline');

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Tieu de va dai thong ke gon */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">
            Khám phá tiệm Net
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary tabular-nums">
            <span>
              Đang mở: <strong className="text-text-primary">{summary.openCount}</strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              Online: <strong className="text-success">{summary.totalOnline}</strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              Ghế trống: <strong className="text-accent">{summary.totalFreeSeats}</strong>
            </span>
          </div>
        </div>

        <div className="w-full sm:w-72">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên tiệm Net..."
            leftIcon={<Search className="h-4 w-4" />}
            aria-label="Tìm tên tiệm Net"
          />
        </div>
      </div>

      {/* Bo loc trang thai tiem */}
      <Tabs
        activeId={filter}
        onChange={(id) => setFilter(id as ExploreFilter)}
        items={[
          { id: 'all', label: 'Tất cả', badge: MOCK_CAFES.length },
          { id: 'open', label: 'Đang mở', badge: summary.openCount },
          { id: 'available', label: 'Còn ghế trống' },
        ]}
      />

      {/* Bo cuc 2 cot tren Desktop: luoi tiem Net ben trai + cot phu ben phai */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_290px]">
        <div>
          {filteredCafes.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="Không tìm thấy tiệm phù hợp"
              description="Thử thay đổi từ khóa tìm kiếm hoặc chọn bộ lọc khác."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                >
                  Đặt lại bộ lọc
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredCafes.map((cafe) => {
                const statusMeta = getCafeStatusMeta(cafe);
                const freeSeats = Math.max(0, cafe.totalSeats - cafe.occupiedSeats);
                const occupancyPct =
                  cafe.maxCapacity > 0
                    ? Math.min(100, Math.round((cafe.onlinePlayers / cafe.maxCapacity) * 100))
                    : 0;

                return (
                  <Card
                    key={cafe.id}
                    variant={statusMeta.canJoin ? 'default' : 'dashed'}
                    className="flex flex-col justify-between overflow-hidden hover:border-border-strong"
                  >
                    {/* Thanh nhan dau the gon de phan tach thi giac giua cac tiem */}
                    <div className="flex items-center justify-between border-b border-border bg-bg-base/55 px-5 py-2.5">
                      <span className="font-mono text-[11px] text-text-muted">#{cafe.id}</span>
                      <Badge variant={statusMeta.variant} dot>
                        {statusMeta.label}
                      </Badge>
                    </div>

                    <CardHeader className="pt-4">
                      <CardTitle className="truncate">{cafe.name}</CardTitle>
                      <CardDescription className="line-clamp-2">{cafe.description}</CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-3 pt-0">
                      <div className="flex items-center justify-between text-xs text-text-secondary tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-text-muted" />
                          {cafe.onlinePlayers}/{cafe.maxCapacity} người
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Monitor className="h-3.5 w-3.5 text-text-muted" />
                          Còn {freeSeats}/{cafe.totalSeats} ghế
                        </span>
                      </div>

                      {/* Thanh ty le lap day phong manh */}
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-300',
                            occupancyPct >= 100
                              ? 'bg-danger'
                              : occupancyPct >= 80
                                ? 'bg-warning'
                                : 'bg-accent',
                          )}
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                    </CardContent>

                    <CardFooter>
                      <span className="text-xs text-text-muted">Chủ tiệm: @{cafe.ownerUsername}</span>
                      <Button
                        size="sm"
                        disabled={!statusMeta.canJoin}
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                        onClick={() => navigate(`/room/${cafe.id}`)}
                      >
                        {statusMeta.canJoin ? 'Vào phòng 3D' : statusMeta.label}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Cot phu ben phai: trang thai goi thue va ban be dang truc tuyen */}
        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Gói thuê hiện tại</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {entitlement && entitlement.status === 'ACTIVE' ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-text-secondary">Trạng thái</span>
                    <Badge variant="success" dot>
                      Còn hiệu lực
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-text-secondary tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-accent" />
                    <span>Còn lại khoảng {Math.ceil(entitlement.remainingSeconds / 60)} phút</span>
                  </div>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-text-secondary">
                  Chưa có gói thuê máy ảo đang hoạt động. Bạn có thể mua gói qua PayOS bất cứ lúc nào.
                </p>
              )}
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => navigate('/payments')}
              >
                Xem gói thuê &amp; PayOS
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Bạn bè online</CardTitle>
                <Badge variant="neutral" className="tabular-nums">
                  {onlineFriends.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {onlineFriends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-border bg-bg-elevated/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-text-primary">
                      @{friend.username}
                    </p>
                    <p className="truncate text-[11px] text-text-muted">
                      {friend.cafeName ?? 'Đang trực tuyến'}
                    </p>
                  </div>

                  {friend.cafeId ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-accent"
                      onClick={() => navigate(`/room/${friend.cafeId}`)}
                    >
                      Vào cùng
                    </Button>
                  ) : (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-success" aria-label="Online" />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

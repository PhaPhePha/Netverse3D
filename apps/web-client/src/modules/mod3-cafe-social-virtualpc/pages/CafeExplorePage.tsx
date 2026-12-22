// Trang Kham pha Tiem Net 3D (D01 Desktop / M01 Mobile)
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CafeCard } from '@/modules/mod3-cafe-social-virtualpc/components/CafeCard';
import { ExploreSidebar } from '@/modules/mod3-cafe-social-virtualpc/components/ExploreSidebar';
import { MOCK_CAFES } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import { Button, EmptyState, Input, Tabs } from '@/shared/components/ui';

type ExploreFilter = 'all' | 'open' | 'available';

export function CafeExplorePage() {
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
              {filteredCafes.map((cafe) => (
                <CafeCard key={cafe.id} cafe={cafe} />
              ))}
            </div>
          )}
        </div>

        {/* Cot phu ben phai: trang thai goi thue va ban be dang truc tuyen */}
        <ExploreSidebar />
      </div>
    </div>
  );
}

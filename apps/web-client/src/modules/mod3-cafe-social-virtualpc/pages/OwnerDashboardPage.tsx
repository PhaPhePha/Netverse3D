// Trang Tong quan Quan ly Chu tiem: CRUD tiem Net, luoi 8 may PC va danh sach goi thue (D06 / M06)
import { useMemo, useState } from 'react';
import { Cuboid, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MyCafesPanel } from '@/modules/mod3-cafe-social-virtualpc/components/MyCafesPanel';
import { OwnerPcCard } from '@/modules/mod3-cafe-social-virtualpc/components/OwnerPcCard';
import { RentalPackagesCard } from '@/modules/mod3-cafe-social-virtualpc/components/RentalPackagesCard';
import { MOCK_OWNER_PCS } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import { Button, EmptyState, Input, Tabs } from '@/shared/components/ui';
import type { CafeSummaryDto } from '@/shared/types/contracts';

type PcFilter = 'all' | 'occupied' | 'available';

export function OwnerDashboardPage() {
  const navigate = useNavigate();
  const [selectedCafe, setSelectedCafe] = useState<CafeSummaryDto | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PcFilter>('all');

  // Dem may theo trang thai; ty le su dung = may dang co khach / tong so may (lam tron, tranh chia cho 0)
  const stats = useMemo(() => {
    const occupied = MOCK_OWNER_PCS.filter((pc) => pc.status === 'occupied').length;
    const available = MOCK_OWNER_PCS.filter((pc) => pc.status === 'available').length;
    const disconnected = MOCK_OWNER_PCS.filter((pc) => pc.status === 'disconnected').length;
    const total = MOCK_OWNER_PCS.length;
    const usagePct = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return {
      total,
      occupied,
      available,
      disconnected,
      usagePct,
    };
  }, []);

  // Loc danh sach may PC theo ma may, ten khach va trang thai
  const filteredPcs = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return MOCK_OWNER_PCS.filter((pc) => {
      if (filter === 'occupied' && pc.status !== 'occupied') return false;
      if (filter === 'available' && pc.status !== 'available') return false;
      if (!normalized) return true;
      return (
        pc.label.toLowerCase().includes(normalized) ||
        (pc.playerName?.toLowerCase().includes(normalized) ?? false) ||
        (pc.packageName?.toLowerCase().includes(normalized) ?? false)
      );
    });
  }, [query, filter]);

  const activeCafeTarget = selectedCafe?.slug || selectedCafe?.id || 'cyberzone-q1';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Khu vuc CRUD ho so tiem Net cua Chu tiem */}
      <MyCafesPanel selectedCafeId={selectedCafe?.id ?? null} onSelectCafe={setSelectedCafe} />

      {/* Khu vuc theo doi may PC va goi thue cua tiem dang chon */}
      <div className="flex flex-col gap-6 border-t border-border pt-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              {selectedCafe?.name ?? 'CyberZone Quận 1'}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-text-secondary tabular-nums">
              <span>
                Tổng máy: <strong className="text-text-primary">{stats.total} PC</strong>
              </span>
              <span>
                Đang ngồi: <strong className="text-accent">{stats.occupied} PC</strong>
              </span>
              <span>
                Trống: <strong className="text-success">{stats.available} PC</strong>
              </span>
              <span>
                Mất kết nối: <strong className="text-danger">{stats.disconnected} PC</strong>
              </span>
            </div>

            {/* Thanh cong suat hoat dong */}
            <div className="mt-2.5 flex items-center gap-3">
              <div className="h-1.5 w-44 overflow-hidden rounded-full bg-bg-elevated">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{ width: `${stats.usagePct}%` }}
                />
              </div>
              <span className="text-[11px] text-text-muted tabular-nums">
                Công suất {stats.usagePct}%
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-full sm:w-64">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm mã máy hoặc người chơi..."
                leftIcon={<Search className="h-4 w-4" />}
                aria-label="Tìm mã máy hoặc người chơi"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            activeId={filter}
            onChange={(id) => setFilter(id as PcFilter)}
            items={[
              { id: 'all', label: 'Tất cả', badge: stats.total },
              { id: 'occupied', label: 'Đang ngồi', badge: stats.occupied },
              { id: 'available', label: 'Máy trống', badge: stats.available },
            ]}
          />

          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Cuboid className="h-4 w-4" />}
            onClick={() => navigate(`/owner/builder/${activeCafeTarget}`)}
          >
            Chỉnh mặt bằng 3D
          </Button>
        </div>

        {filteredPcs.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="Không tìm thấy máy phù hợp"
            description="Thử tìm theo mã PC 1..PC 8 hoặc đặt lại bộ lọc."
          />
        ) : (
          <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
            {filteredPcs.map((pc) => (
              <OwnerPcCard key={pc.id} pc={pc} />
            ))}
          </div>
        )}

        <RentalPackagesCard />
      </div>
    </div>
  );
}

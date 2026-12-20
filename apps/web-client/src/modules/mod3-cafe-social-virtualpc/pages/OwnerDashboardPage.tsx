// Trang Tong quan Quan ly Chu tiem voi luoi 8 may PC va danh sach goi thue (D06 / M06)
import { useMemo, useState } from 'react';
import { Cuboid, Search, WifiOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  MOCK_OWNER_PCS,
  MOCK_RENTAL_PACKAGES,
} from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Tabs,
} from '@/shared/components/ui';

type PcFilter = 'all' | 'occupied' | 'available';

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function OwnerDashboardPage() {
  const navigate = useNavigate();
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

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      {/* Dai thong ke trang thai may va thanh tim kiem */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-text-primary">
            CyberZone Quận 1
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary tabular-nums">
            <span>
              Tổng máy: <strong className="text-text-primary">{stats.total} PC</strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              Đang ngồi: <strong className="text-accent">{stats.occupied} PC</strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              Trống: <strong className="text-success">{stats.available} PC</strong>
            </span>
            <span className="text-border-strong">·</span>
            <span>
              Mất kết nối: <strong className="text-danger">{stats.disconnected} PC</strong>
            </span>
          </div>

          {/* Thanh cong suat hoat dong gon */}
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

      {/* Thanh bo loc va nut chuyen sang 3D Builder */}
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
          onClick={() => navigate('/owner/builder/cyberzone-q1')}
        >
          Chỉnh mặt bằng 3D
        </Button>
      </div>

      {/* Luoi the may PC: vien lien cho may dang hoat dong, vien dut net cho may trong */}
      {filteredPcs.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Không tìm thấy máy phù hợp"
          description="Thử tìm theo mã PC 1..PC 8 hoặc đặt lại bộ lọc."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
          {filteredPcs.map((pc) => {
            if (pc.status === 'available') {
              return (
                <Card
                  key={pc.id}
                  variant="dashed"
                  className="flex min-h-[148px] flex-col items-center justify-center gap-1 p-4 text-center"
                >
                  <span className="text-sm font-medium text-text-secondary tabular-nums">{pc.label}</span>
                  <span className="text-xs text-text-muted">Trống</span>
                </Card>
              );
            }

            const isDisconnected = pc.status === 'disconnected';

            return (
              <Card
                key={pc.id}
                className={
                  isDisconnected
                    ? 'flex min-h-[148px] flex-col justify-between border-danger/40 p-4'
                    : 'flex min-h-[148px] flex-col justify-between p-4 hover:border-border-strong'
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-[8px] bg-brand px-2.5 py-1 text-xs font-semibold text-accent tabular-nums">
                    {pc.label}
                  </span>

                  {isDisconnected ? (
                    <WifiOff className="h-3.5 w-3.5 text-danger" aria-label="Mất kết nối" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-success" aria-label="Đang hoạt động" />
                  )}
                </div>

                <div className="mt-3">
                  <p className="truncate text-sm font-medium text-text-primary">
                    {pc.packageName}
                  </p>
                </div>

                <div className="mt-3 border-t border-border pt-2.5">
                  <p className="truncate text-xs font-medium text-text-secondary">
                    @{pc.playerName}
                  </p>
                  <p
                    className={
                      isDisconnected
                        ? 'text-[11px] text-danger'
                        : 'text-[11px] text-text-muted tabular-nums'
                    }
                  >
                    {pc.elapsedLabel}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Danh sach goi thue may ao hien co cua tiem */}
      <Card>
        <CardHeader className="flex-row items-center justify-between pb-3">
          <CardTitle>Gói thuê máy ảo</CardTitle>
          <Button size="sm" variant="secondary" onClick={() => navigate('/owner/packages')}>
            Quản lý gói
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-y border-border bg-bg-base/50 text-text-muted">
                  <th className="px-5 py-2.5 font-medium">Tên gói</th>
                  <th className="px-5 py-2.5 font-medium">Thời lượng</th>
                  <th className="px-5 py-2.5 font-medium">Đơn giá</th>
                  <th className="px-5 py-2.5 text-right font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {MOCK_RENTAL_PACKAGES.map((pkg) => (
                  <tr key={pkg.id} className="hover:bg-bg-elevated/40">
                    <td className="px-5 py-3 font-medium text-text-primary">{pkg.name}</td>
                    <td className="px-5 py-3 text-text-secondary">{pkg.durationMinutes} phút</td>
                    <td className="px-5 py-3 text-text-primary">{formatVnd(pkg.priceVnd)}</td>
                    <td className="px-5 py-3 text-right">
                      <Badge variant={pkg.isActive ? 'success' : 'neutral'} dot>
                        {pkg.isActive ? 'Đang bán' : 'Tạm ẩn'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// The tiem Net trong luoi Kham pha: trang thai, suc chua, so ghe trong va nut vao phong 3D
import { Monitor, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import type { CafeSummaryDto } from '@/shared/types/contracts';

function getCafeStatusMeta(cafe: CafeSummaryDto): {
  label: string;
  variant: 'success' | 'danger' | 'warning' | 'neutral';
  canJoin: boolean;
} {
  if (cafe.status === 'PENDING_APPROVAL') {
    return { label: 'Chờ duyệt', variant: 'warning', canJoin: false };
  }
  if (cafe.status === 'SUSPENDED') {
    return { label: 'Tạm khóa', variant: 'danger', canJoin: false };
  }
  if (cafe.status === 'CLOSED' || !cafe.isOpen) {
    return { label: 'Tạm đóng', variant: 'neutral', canJoin: false };
  }
  if (!cafe.canJoin || cafe.onlinePlayers >= cafe.maxCapacity) {
    return { label: 'Đầy phòng', variant: 'danger', canJoin: false };
  }
  return { label: 'Đang mở', variant: 'success', canJoin: true };
}

export function CafeCard({ cafe }: { cafe: CafeSummaryDto }) {
  const navigate = useNavigate();
  const statusMeta = getCafeStatusMeta(cafe);
  const freeSeats = Math.max(0, cafe.totalSeats - cafe.occupiedSeats);
  const occupancyPct =
    cafe.maxCapacity > 0
      ? Math.min(100, Math.round((cafe.onlinePlayers / cafe.maxCapacity) * 100))
      : 0;

  return (
    <Card
      variant={statusMeta.canJoin ? 'default' : 'dashed'}
      className="flex flex-col justify-between overflow-hidden hover:border-border-strong"
    >
      {cafe.thumbnailUrl && (
        <img
          src={cafe.thumbnailUrl}
          alt={cafe.name}
          className="h-28 w-full border-b border-border object-cover"
          loading="lazy"
        />
      )}

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="truncate">{cafe.name}</CardTitle>
          <Badge variant={statusMeta.variant} dot className="shrink-0">
            {statusMeta.label}
          </Badge>
        </div>
        <CardDescription className="line-clamp-2">
          {cafe.description || 'Chưa có mô tả cho tiệm Net này.'}
        </CardDescription>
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

        {/* Thanh ty le lap day phong */}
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
        <span className="truncate text-xs text-text-muted">@{cafe.ownerUsername}</span>
        <Button
          size="sm"
          disabled={!statusMeta.canJoin}
          onClick={() => navigate(`/room/${cafe.slug || cafe.id}`)}
        >
          {statusMeta.canJoin ? 'Vào phòng 3D' : statusMeta.label}
        </Button>
      </CardFooter>
    </Card>
  );
}

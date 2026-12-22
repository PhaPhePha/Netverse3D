// The tiem Net trong luoi Kham pha: trang thai, suc chua, so ghe trong va nut vao phong 3D
import { ArrowRight, Monitor, Users } from 'lucide-react';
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
}

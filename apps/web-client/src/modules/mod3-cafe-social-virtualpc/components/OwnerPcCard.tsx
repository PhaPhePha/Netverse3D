// The mot may PC trong luoi quan ly cua chu tiem: trong, dang co khach hoac mat ket noi
import { WifiOff } from 'lucide-react';
import type { OwnerPcSlot } from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import { Card } from '@/shared/components/ui';

export function OwnerPcCard({ pc }: { pc: OwnerPcSlot }) {
  if (pc.status === 'available') {
    return (
      <Card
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
}

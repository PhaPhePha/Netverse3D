// Danh sach nguoi choi dang co mat trong phong 3D kem toa do dong bo 20Hz va bo phim thu di chuyen
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, LocateFixed, User } from 'lucide-react';
import { Badge, Button, Card } from '@/shared/components/ui';
import type { PlayerStateSnapshot } from '../types';

export interface OnlinePlayersCardProps {
  players: PlayerStateSnapshot[];
  selfUserId: string | null;
  selfPlayer: PlayerStateSnapshot | null;
  isConnected: boolean;
  onStepMove: (dx: number, dz: number, rotY: number) => void;
  onResetSpawn: () => void;
}

export function OnlinePlayersCard({
  players,
  selfUserId,
  selfPlayer,
  isConnected,
  onStepMove,
  onResetSpawn,
}: OnlinePlayersCardProps) {
  return (
    <Card variant="elevated" className="p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-primary">
          Người chơi trong phòng ({players.length})
        </span>
        {selfPlayer && (
          <span className="font-mono text-[11px] text-text-secondary tabular-nums">
            ({selfPlayer.x.toFixed(1)}, {selfPlayer.z.toFixed(1)})
          </span>
        )}
      </div>

      {/* Cum nut dieu huong nhanh giup kiem chung dong bo MOVE -> STATE_TICK 20Hz giua nhieu tab */}
      {isConnected && selfPlayer && (
        <div className="mt-2.5 flex items-center justify-between gap-1.5 rounded-[10px] border border-border bg-bg-surface px-2.5 py-2">
          <span className="text-[11px] text-text-secondary">Thử bước đi:</span>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="secondary"
              className="h-7 w-7 p-0"
              title="Sang trái (-X)"
              onClick={() => onStepMove(-1, 0, -Math.PI / 2)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 w-7 p-0"
              title="Tiến lên (-Z)"
              onClick={() => onStepMove(0, -1, Math.PI)}
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 w-7 p-0"
              title="Lùi xuống (+Z)"
              onClick={() => onStepMove(0, 1, 0)}
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 w-7 p-0"
              title="Sang phải (+X)"
              onClick={() => onStepMove(1, 0, Math.PI / 2)}
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0"
              title="Về điểm Spawn (10, 13)"
              onClick={onResetSpawn}
            >
              <LocateFixed className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {players.length === 0 ? (
        <p className="mt-3 py-3 text-center text-xs text-text-muted">
          {isConnected
            ? 'Đang tải danh sách người chơi trong phòng...'
            : 'Chưa có dữ liệu đồng bộ phòng.'}
        </p>
      ) : (
        <ul className="mt-2.5 flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-0.5">
          {players.map((player) => {
            const isSelf = player.userId === selfUserId;

            return (
              <li
                key={player.userId}
                className={`flex items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-xs ${
                  isSelf
                    ? 'border-accent/40 bg-bg-surface'
                    : 'border-border bg-bg-surface/60'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bg-elevated text-text-secondary">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-text-primary">
                        {player.username}
                      </span>
                      {isSelf && (
                        <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                          Bạn
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-text-muted">
                      {player.occupiedSeatId ? `Ghế: ${player.occupiedSeatId}` : player.avatarId}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 font-mono text-[11px] text-text-secondary tabular-nums">
                  {player.x.toFixed(1)}, {player.z.toFixed(1)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

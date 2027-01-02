/**
 * MODULE 1 (Frontend Sync & Chat): Nguyễn Hoàng Pha - 091206012728
 * Phụ trách: WebSocket Client SDK nối vào Game Service (Go :4000), đồng bộ phòng 100 CCU (20Hz) & khung Chat phòng.
 */
import { Activity, MessageSquare, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';
import { Badge, Button, Card } from '@/shared/components/ui';
import type { WsConnectionStatus } from '@/shared/types/contracts';
import { OnlinePlayersCard } from './components/OnlinePlayersCard';
import { RoomErrorBanner } from './components/RoomErrorBanner';
import { useGameRoomSync } from './hooks/useGameRoomSync';
import { gameWsClient } from './lib/gameWsClient';

// Khoi dong bo theo doi useRoomStore.currentCafeId ngay khi RoomLayout nap module,
// dam bao ket noi WS van duy tri khi an khung Chat tren Mobile hoac bat Fullscreen Walk (phim F)
gameWsClient.ensureAutoSyncStarted();

const STATUS_META: Record<
  WsConnectionStatus,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  connected: { label: 'Đã đồng bộ', variant: 'success' },
  connecting: { label: 'Đang kết nối...', variant: 'warning' },
  reconnecting: { label: 'Đang nối lại...', variant: 'warning' },
  disconnected: { label: 'Ngắt kết nối', variant: 'danger' },
};

export function RoomChatAndSyncPanel() {
  const {
    cafeId,
    wsStatus,
    onlineCount,
    maxCapacity,
    selfUserId,
    selfPlayer,
    players,
    lastTickSeq,
    latencyMs,
    lastError,
    sendMove,
    reconnect,
    clearError,
  } = useGameRoomSync();

  const statusMeta = STATUS_META[wsStatus];
  const isConnected = wsStatus === 'connected';
  const isReconnecting = wsStatus === 'connecting' || wsStatus === 'reconnecting';

  const handleStepMove = (dx: number, dz: number, rotY: number) => {
    const baseX = selfPlayer?.x ?? 10;
    const baseY = selfPlayer?.y ?? 0;
    const baseZ = selfPlayer?.z ?? 13;
    sendMove(baseX + dx, baseY, baseZ + dz, rotY);
  };

  const handleResetSpawn = () => {
    sendMove(10, 0, 13, 0);
  };

  return (
    <section className="flex flex-col gap-3 text-text-primary">
      {/* The trang thai ket noi WebSocket, Ping RTT va si so 100 CCU */}
      <Card variant="elevated" className="p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {isConnected ? (
              <Wifi className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <WifiOff className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
            )}
            <h3 className="truncate text-xs font-semibold text-text-primary">
              Đồng bộ Phòng 3D
            </h3>
          </div>

          <Badge variant={statusMeta.variant} dot>
            {statusMeta.label}
          </Badge>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-[8px] border border-border bg-bg-surface px-2 py-1.5">
            <p className="text-[10px] text-text-muted">Sĩ số CCU</p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-text-primary">
              <Users className="h-3 w-3 text-accent" aria-hidden="true" />
              {onlineCount}/{maxCapacity}
            </p>
          </div>

          <div className="rounded-[8px] border border-border bg-bg-surface px-2 py-1.5">
            <p className="text-[10px] text-text-muted">Độ trễ Ping</p>
            <p className="mt-0.5 text-xs font-semibold tabular-nums text-text-primary">
              {isConnected && latencyMs !== null ? `${latencyMs} ms` : '--'}
            </p>
          </div>

          <div className="rounded-[8px] border border-border bg-bg-surface px-2 py-1.5">
            <p className="text-[10px] text-text-muted">Tick 20Hz</p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-text-primary">
              <Activity className="h-3 w-3 text-success" aria-hidden="true" />#{lastTickSeq}
            </p>
          </div>
        </div>

        {!isConnected && cafeId && (
          <div className="mt-2.5 flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              isLoading={isReconnecting}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={reconnect}
              className="w-full"
            >
              Kết nối lại phòng #{cafeId}
            </Button>
          </div>
        )}
      </Card>

      {/* Hop canh bao khi phong day 100/100, chua xac thuc hoac rot mang */}
      {lastError && (
        <RoomErrorBanner
          error={lastError}
          isReconnecting={isReconnecting}
          onReconnect={reconnect}
          onDismiss={clearError}
        />
      )}

      {/* Danh sach nguoi choi online & toa do realtime */}
      <OnlinePlayersCard
        players={players}
        selfUserId={selfUserId}
        selfPlayer={selfPlayer}
        isConnected={isConnected}
        onStepMove={handleStepMove}
        onResetSpawn={handleResetSpawn}
      />

      {/* Khung cho Chat phong (mo khoa gui tin nhan o Sprint 3 - M3) */}
      <Card variant="dashed" className="p-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="text-xs font-semibold text-text-primary">Trò chuyện trong phòng</span>
          <Badge variant="neutral" className="ml-auto text-[10px]">
            M3
          </Badge>
        </div>
        <p className="mt-1.5 text-xs text-text-secondary leading-relaxed">
          Luồng đồng bộ vị trí 100 CCU đã hoạt động ở M2. Khóa ghế độc quyền Redis &amp; gửi tin nhắn
          phòng (`ROOM_CHAT`) sẽ mở ở Sprint 3.
        </p>
      </Card>
    </section>
  );
}

export { useGameRoomSync } from './hooks/useGameRoomSync';
export {
  fetchAllGameRoomsStats,
  fetchCafeRoomStats,
  gameWsClient,
} from './lib/gameWsClient';
export { useMultiplayerStore } from './store/useMultiplayerStore';
export * from './types';

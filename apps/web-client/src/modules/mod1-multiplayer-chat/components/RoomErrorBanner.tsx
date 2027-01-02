// Hop canh bao loi ket noi WebSocket, phong day 100/100 (ROOM_FULL) hoac het han JWT
import { AlertCircle, AlertTriangle, Compass, RefreshCw, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/components/ui';
import type { RoomErrorBannerState } from '../types';

export interface RoomErrorBannerProps {
  error: RoomErrorBannerState;
  isReconnecting: boolean;
  onReconnect: () => void;
  onDismiss: () => void;
}

export function RoomErrorBanner({
  error,
  isReconnecting,
  onReconnect,
  onDismiss,
}: RoomErrorBannerProps) {
  const navigate = useNavigate();
  const isRoomFull = error.code === 'ROOM_FULL';
  const isUnauthorized = error.code === 'UNAUTHORIZED';

  const borderClass = isRoomFull
    ? 'border-warning/45 bg-warning/10'
    : 'border-danger/45 bg-danger/10';

  const title = isRoomFull
    ? 'Phòng đã đạt tối đa 100/100 người'
    : isUnauthorized
      ? 'Chưa xác thực phiên đăng nhập'
      : 'Gián đoạn kết nối thời gian thực';

  return (
    <div
      role="alert"
      className={`flex flex-col gap-2.5 rounded-[12px] border p-3 ${borderClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          {isRoomFull ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-text-primary">{title}</p>
            <p className="mt-0.5 text-xs text-text-secondary leading-relaxed">{error.message}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng cảnh báo"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-text-secondary hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isRoomFull ? (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Compass className="h-3.5 w-3.5" />}
            onClick={() => navigate('/')}
          >
            Khám phá tiệm khác
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            isLoading={isReconnecting}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={onReconnect}
          >
            Kết nối lại
          </Button>
        )}
      </div>
    </div>
  );
}

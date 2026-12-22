// Lop tien ich noi (ten tiem, phim tat, nut chat/may tinh ao) khi o che do di dao toan man hinh
import { MessageSquare, Minimize2, Monitor } from 'lucide-react';
import { Badge, Button } from '@/shared/components/ui';
import { useRoomStore, useUiStore } from '@/shared/stores';

export interface FullscreenHudProps {
  cafeId: string;
  isRoomMode: boolean;
  onExit: () => void;
}

export function FullscreenHud({ cafeId, isRoomMode, onExit }: FullscreenHudProps) {
  const currentCafeName = useRoomStore((s) => s.currentCafeName);
  const onlineCount = useRoomStore((s) => s.onlineCount);
  const maxCapacity = useRoomStore((s) => s.maxCapacity);
  const toggleRoomChat = useUiStore((s) => s.toggleRoomChat);
  const openModal = useUiStore((s) => s.openModal);

  return (
    <>
      {/* HUD o goc tren trai: nut thoat va ten tiem */}
      <div className="pointer-events-auto absolute left-4 top-4 z-20 flex items-center gap-2 rounded-[12px] border border-border-strong bg-bg-surface/90 px-2.5 py-1.5 shadow-xl backdrop-blur-xs">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2 text-xs"
          leftIcon={<Minimize2 className="h-3.5 w-3.5" />}
          onClick={onExit}
        >
          Thoát toàn màn hình
        </Button>
        <span className="h-3.5 w-px bg-border" aria-hidden="true" />
        <span className="text-xs font-medium text-text-primary">
          {isRoomMode ? (currentCafeName ?? `Tiệm #${cafeId}`) : `3D Builder · ${cafeId}`}
        </span>
        {isRoomMode && (
          <Badge variant="success" dot className="py-0 text-[11px] tabular-nums">
            {onlineCount}/{maxCapacity}
          </Badge>
        )}
      </div>

      {/* Thanh phim tat va nut tat o giua day man hinh (chi trong phong choi) */}
      {isRoomMode && (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-[14px] border border-border-strong bg-bg-surface/90 px-3 py-2 shadow-xl backdrop-blur-xs">
          <span className="hidden md:inline text-[11px] text-text-secondary">
            <strong className="text-text-primary">WASD</strong> Di chuyển ·{' '}
            <strong className="text-text-primary">E</strong> Ngồi máy ·{' '}
            <strong className="text-text-primary">Esc</strong> Thoát
          </span>
          <span className="hidden md:inline h-3.5 w-px bg-border" aria-hidden="true" />
          <Button
            size="sm"
            variant="secondary"
            className="h-8 px-2.5 text-xs"
            leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
            onClick={toggleRoomChat}
          >
            Chat
          </Button>
          <Button
            size="sm"
            className="h-8 px-3 text-xs"
            leftIcon={<Monitor className="h-3.5 w-3.5" />}
            onClick={() => openModal('virtual-pc')}
          >
            Máy tính ảo
          </Button>
        </div>
      )}
    </>
  );
}

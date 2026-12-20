// Khung toan man hinh 100dvh cho Phong 3D, 3D Builder va che do Di dao toan man hinh
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Cpu,
  CreditCard,
  Maximize2,
  MessageSquare,
  Monitor,
  Users,
  X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { RoomChatAndSyncPanel } from '@/modules/mod1-multiplayer-chat';
import { CafeWorld3DCanvas } from '@/modules/mod2-world3d-builder';
import { Badge, Button } from '@/shared/components/ui';
import { useRoomStore, useUiStore } from '@/shared/stores';
import { FullscreenHud } from './room/FullscreenHud';
import { VirtualPcModal } from './room/VirtualPcModal';

export interface RoomLayoutProps {
  mode?: 'room' | 'builder';
}

export function RoomLayout({ mode = 'room' }: RoomLayoutProps) {
  const navigate = useNavigate();
  const { cafeId = 'demo' } = useParams();
  // Che do di dao toan man hinh: an thanh tren/duoi de danh >95% khung cho 3D
  const [isFullscreenWalk, setIsFullscreenWalk] = useState(false);

  const {
    currentCafeName,
    onlineCount,
    maxCapacity,
    occupiedSeatId,
    enterRoom,
    leaveRoom,
  } = useRoomStore();

  const {
    graphicsQuality,
    toggleGraphicsQuality,
    isRoomChatOpen,
    setRoomChatOpen,
    toggleRoomChat,
    activeModal,
    openModal,
    closeModal,
  } = useUiStore();

  // Cung layout nay dung cho phong choi (room) va trang dung tiem cua chu tiem (builder)
  // Builder khong co chat, thanh ghe va may tinh ao
  const isRoomMode = mode === 'room';

  // Bat/tat che do toan man hinh di dao va dong bo voi Fullscreen API cua trinh duyet
  const toggleFullscreenWalk = useCallback(() => {
    setIsFullscreenWalk((prev) => {
      const next = !prev;
      if (next) {
        setRoomChatOpen(false);
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {
            // Giu nguyen che do toan khung trong viewport neu trinh duyet chan Fullscreen API
          });
        }
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {
          // Bo qua loi khi thoat fullscreen
        });
      }
      return next;
    });
  }, [setRoomChatOpen]);

  // Cap nhat trang thai vao/roi phong trong store khi doi cafeId hoac roi man hinh
  useEffect(() => {
    if (!isRoomMode) return;
    enterRoom(cafeId, `Tiệm Net #${cafeId}`);
    return () => {
      // Don trang thai phong va modal de lan vao phong sau khong bi sot du lieu cu
      leaveRoom();
      closeModal();
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [cafeId, isRoomMode, enterRoom, leaveRoom, closeModal]);

  // Dong bo trang thai khi nguoi dung bam Esc thoat Fullscreen cua trinh duyet hoac phim F
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreenWalk(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      // Bo qua phim tat khi nguoi dung dang go chu (chat, o nhap) de khong bat nham phim F
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping || activeModal !== null) return;

      if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        toggleFullscreenWalk();
      } else if (event.key === 'Escape' && isFullscreenWalk) {
        setIsFullscreenWalk(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeModal, isFullscreenWalk, toggleFullscreenWalk]);

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-bg-base text-text-primary">
      {/* Thanh tien ich mep tren (an di khi bat Che do di dao toan man hinh) */}
      {!isFullscreenWalk && (
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-bg-surface px-3 md:px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => navigate(isRoomMode ? '/' : '/owner')}
            >
              {isRoomMode ? 'Thoát phòng' : 'Về quản lý'}
            </Button>

            <span className="h-4 w-px bg-border" aria-hidden="true" />

            <span className="truncate text-sm font-medium text-text-primary">
              {isRoomMode ? (currentCafeName ?? `Tiệm #${cafeId}`) : `Dựng tiệm 3D — ${cafeId}`}
            </span>

            {isRoomMode && (
              <Badge variant="success" dot className="hidden sm:inline-flex tabular-nums">
                <Users className="h-3 w-3" />
                {onlineCount}/{maxCapacity}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
              onClick={toggleGraphicsQuality}
            >
              {graphicsQuality === 'high' ? 'Cao' : 'Thấp'}
            </Button>

            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
              onClick={toggleFullscreenWalk}
              title="Bật chế độ toàn màn hình đi dạo (phím F)"
            >
              <span className="hidden md:inline">Toàn màn hình</span>
            </Button>

            {isRoomMode && (
              <Button
                size="sm"
                variant={isRoomChatOpen ? 'primary' : 'secondary'}
                leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
                onClick={toggleRoomChat}
              >
                <span className="hidden sm:inline">Trò chuyện</span>
              </Button>
            )}
          </div>
        </header>
      )}

      {/* Khung trung tam danh tron khong gian cho Canvas 3D + HUD noi khi o che do toan man hinh */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className={isFullscreenWalk ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'flex min-h-0 min-w-0 flex-1 flex-col p-2 md:p-3'}>
          <div
            className={
              isFullscreenWalk
                ? 'relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#09090C] p-4'
                : 'relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-dashed border-border-strong bg-bg-surface/40 p-3'
            }
          >
            <CafeWorld3DCanvas />

            {/* Lop tien ich noi khi di dao toan man hinh */}
            {isFullscreenWalk && (
              <FullscreenHud cafeId={cafeId} isRoomMode={isRoomMode} onExit={toggleFullscreenWalk} />
            )}
          </div>
        </div>

        {/* Khung Chat & Trang thai ghe (Mod 1): tu lg tro len la cot co dinh (lg:static), nho hon thi la drawer noi */}
        {isRoomMode && isRoomChatOpen && (
          <aside
            className={
              isFullscreenWalk
                ? 'absolute inset-y-0 right-0 z-30 flex w-[85vw] max-w-xs flex-col border-l border-border bg-bg-surface/95 shadow-2xl backdrop-blur-xs'
                : 'absolute inset-y-0 right-0 z-20 flex w-[85vw] max-w-xs flex-col border-l border-border bg-bg-surface shadow-2xl lg:static lg:w-80 lg:shadow-none'
            }
          >
            <div
              className={
                isFullscreenWalk
                  ? 'flex items-center justify-between border-b border-border px-3.5 py-2.5'
                  : 'flex items-center justify-between border-b border-border px-3.5 py-2.5 lg:hidden'
              }
            >
              <span className="text-xs font-medium text-text-secondary">Trò chuyện phòng</span>
              <button
                type="button"
                onClick={() => setRoomChatOpen(false)}
                aria-label="Đóng trò chuyện"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-text-secondary hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <RoomChatAndSyncPanel />
            </div>
          </aside>
        )}
      </div>

      {/* Thanh tuong tac gon o mep duoi (an di khi bat Che do di dao toan man hinh) */}
      {isRoomMode && !isFullscreenWalk && (
        <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t border-border bg-bg-surface px-3 md:px-4">
          <div className="flex items-center gap-3 text-xs text-text-secondary">
            <Badge variant={occupiedSeatId ? 'accent' : 'neutral'} dot>
              {occupiedSeatId ? `Đang ngồi: ${occupiedSeatId}` : 'Chưa ngồi máy'}
            </Badge>
            <span className="hidden lg:inline text-[11px] text-text-muted">
              Nhấn F để mở toàn màn hình đi dạo
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<CreditCard className="h-3.5 w-3.5" />}
              onClick={() => navigate('/payments')}
            >
              <span className="hidden sm:inline">Gói thuê</span>
            </Button>

            <Button
              size="sm"
              leftIcon={<Monitor className="h-3.5 w-3.5" />}
              onClick={() => openModal('virtual-pc')}
            >
              Mở máy tính ảo
            </Button>
          </div>
        </footer>
      )}

      {/* Cua so phu May tinh ao: ghep Mini-game 2D (Mod 3) va Tro ly AI (Mod 6) */}
      {isRoomMode && <VirtualPcModal />}
    </div>
  );
}

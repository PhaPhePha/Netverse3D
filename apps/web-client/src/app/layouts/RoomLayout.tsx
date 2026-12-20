// Khung toan man hinh 100dvh danh cho che do Phong 3D va Dung tiem 3D Builder
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Cpu,
  CreditCard,
  Gamepad2,
  MessageSquare,
  Monitor,
  Users,
  X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { RoomChatAndSyncPanel } from '@/modules/mod1-multiplayer-chat';
import { CafeWorld3DCanvas } from '@/modules/mod2-world3d-builder';
import { VietnameseAiAssistantWidget } from '@/modules/mod6-ai-assistant';
import { Badge, Button, EmptyState, Modal, Tabs } from '@/shared/components/ui';
import { useRoomStore, useUiStore } from '@/shared/stores';

export interface RoomLayoutProps {
  mode?: 'room' | 'builder';
}

export function RoomLayout({ mode = 'room' }: RoomLayoutProps) {
  const navigate = useNavigate();
  const { cafeId = 'demo' } = useParams();
  const [virtualPcTab, setVirtualPcTab] = useState<'minigame' | 'ai'>('minigame');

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

  const isRoomMode = mode === 'room';

  // Cap nhat trang thai vao/roi phong trong store khi thay doi cafeId hoac dong man hinh
  useEffect(() => {
    if (!isRoomMode) return;
    enterRoom(cafeId, `Tiệm Net #${cafeId}`);
    return () => {
      leaveRoom();
      closeModal();
    };
  }, [cafeId, isRoomMode, enterRoom, leaveRoom, closeModal]);

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-bg-base text-text-primary">
      {/* Thanh tien ich gon o mep tren */}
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
            <Badge variant="success" dot className="hidden sm:inline-flex">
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

      {/* Khung trung tam danh tron khong gian cho Canvas 3D + khung Chat an/hien ben phai */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-2 md:p-3">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-dashed border-border-strong bg-bg-surface/40 p-3">
            <CafeWorld3DCanvas />
          </div>
        </div>

        {/* Khung Chat & Trang thai ghe (Mod 1): cot ben phai tren Desktop, drawer noi tren Mobile */}
        {isRoomMode && isRoomChatOpen && (
          <aside className="absolute inset-y-0 right-0 z-20 flex w-[85vw] max-w-xs flex-col border-l border-border bg-bg-surface shadow-2xl lg:static lg:w-80 lg:shadow-none">
            <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5 lg:hidden">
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

      {/* Thanh tuong tac gon o mep duoi khi o che do choi trong phong 3D */}
      {isRoomMode && (
        <footer className="flex h-12 shrink-0 items-center justify-between gap-2 border-t border-border bg-bg-surface px-3 md:px-4">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <Badge variant={occupiedSeatId ? 'accent' : 'neutral'} dot>
              {occupiedSeatId ? `Đang ngồi: ${occupiedSeatId}` : 'Chưa ngồi máy'}
            </Badge>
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
      {isRoomMode && (
        <Modal
          open={activeModal === 'virtual-pc'}
          onClose={closeModal}
          size="xl"
          title="Máy tính ảo"
          description="Mở trực tiếp trên không gian 3D — hỗ trợ Mini-game 2D và Trợ lý AI tiếng Việt."
        >
          <div className="flex flex-col gap-4">
            <Tabs
              activeId={virtualPcTab}
              onChange={(id) => setVirtualPcTab(id as 'minigame' | 'ai')}
              items={[
                { id: 'minigame', label: 'Mini-game 2D', icon: <Gamepad2 className="h-4 w-4" /> },
                { id: 'ai', label: 'Trợ lý AI (Mod 6)', icon: <Bot className="h-4 w-4" /> },
              ]}
            />

            {virtualPcTab === 'minigame' ? (
              <EmptyState
                icon={<Gamepad2 className="h-5 w-5" />}
                title="Khung Mini-game 2D (Mod 3)"
                description="Khu vực đặt Mini-game 2048 trên máy tính ảo — sẽ hoàn thiện giao diện mẫu ở bước tiếp theo."
              />
            ) : (
              <VietnameseAiAssistantWidget />
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

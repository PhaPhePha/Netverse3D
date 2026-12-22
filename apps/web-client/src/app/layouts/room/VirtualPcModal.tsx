// Cua so May tinh ao: tab Mini-game 2D (Mod 3) va Tro ly AI (Mod 6), mo/dong qua useUiStore
import { useState } from 'react';
import { Bot, Gamepad2 } from 'lucide-react';
import { VietnameseAiAssistantWidget } from '@/modules/mod6-ai-assistant';
import { EmptyState, Modal, Tabs } from '@/shared/components/ui';
import { useUiStore } from '@/shared/stores';

export function VirtualPcModal() {
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  // Tab dang mo trong cua so May tinh ao (mini-game cua Mod 3 hoac tro ly AI cua Mod 6)
  const [virtualPcTab, setVirtualPcTab] = useState<'minigame' | 'ai'>('minigame');

  return (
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
            description="Khu vực đặt Mini-game 2048 trên máy tính ảo — sẵn sàng ghép logic game ở Sprint 3."
          />
        ) : (
          <VietnameseAiAssistantWidget />
        )}
      </div>
    </Modal>
  );
}

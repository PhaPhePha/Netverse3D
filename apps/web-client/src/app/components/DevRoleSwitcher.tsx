// Thanh cong cu doi vai tro nhanh trong moi truong dev (tu an khi build production)
import { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { useAuthStore, useUiStore } from '@/shared/stores';
import type { UserRole } from '@/shared/types/contracts';

const ROLE_OPTIONS: Array<{ value: UserRole | null; label: string }> = [
  { value: null, label: 'Khách' },
  { value: 'PLAYER', label: 'Player' },
  { value: 'OWNER', label: 'Owner' },
  { value: 'ADMIN', label: 'Admin' },
];

// Tach rieng component noi bo de khong goi hook co dieu kien
function DevRoleSwitcherBar() {
  const [expanded, setExpanded] = useState(false);
  const { user, setDevMockRole } = useAuthStore();
  const addToast = useUiStore((s) => s.addToast);

  const currentRole = user?.role ?? null;
  const currentLabel = ROLE_OPTIONS.find((item) => item.value === currentRole)?.label ?? 'Khách';

  const handleSelectRole = (role: UserRole | null, label: string) => {
    setDevMockRole(role);
    addToast({
      type: 'info',
      title: `Chế độ DEV: ${label}`,
      description: role
        ? `Đang giả lập quyền ${role} để kiểm tra phân quyền.`
        : 'Đã chuyển về trạng thái chưa đăng nhập.',
    });
    setExpanded(false);
  };

  return (
    <div className="fixed bottom-20 right-3 z-40 flex flex-col items-end md:bottom-16 md:right-4">
      {expanded && (
        <div className="mb-2 flex items-center gap-1 rounded-[12px] border border-border-strong bg-bg-surface p-1.5 shadow-xl">
          {ROLE_OPTIONS.map((option) => {
            const isActive = option.value === currentRole;
            return (
              <button
                key={option.label}
                type="button"
                onClick={() => handleSelectRole(option.value, option.label)}
                className={cn(
                  'rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'bg-accent text-text-primary'
                    : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-bg-surface/95 px-3 py-1.5 text-xs font-medium text-text-secondary shadow-lg backdrop-blur-xs transition-colors hover:text-text-primary cursor-pointer"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-accent" />
        <span>DEV: {currentLabel}</span>
        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

export function DevRoleSwitcher() {
  // Khong render thanh cong cu nay o ban build production
  if (!import.meta.env.DEV) return null;
  return <DevRoleSwitcherBar />;
}

// Component Tabs chuyen doi giua cac muc noi dung (ho tro kieu pills va underline)
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'pills' | 'underline';
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  variant = 'pills',
  className,
}: TabsProps) {
  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-1.5 overflow-x-auto',
        variant === 'underline' && 'border-b border-border gap-4',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors duration-150 cursor-pointer select-none',
              'disabled:opacity-45 disabled:pointer-events-none',
              // Kieu nut bo goc (pills)
              variant === 'pills' &&
                cn(
                  'h-9 rounded-[10px] border px-3.5',
                  isActive
                    ? 'border-accent/60 bg-accent text-text-primary'
                    : 'border-border bg-bg-surface text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                ),
              // Kieu gach chan duoi (underline)
              variant === 'underline' &&
                cn(
                  'relative pb-2.5 pt-1 text-sm',
                  isActive
                    ? 'text-text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent'
                    : 'text-text-secondary hover:text-text-primary',
                ),
            )}
          >
            {item.icon && <span className="inline-flex shrink-0">{item.icon}</span>}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[11px] leading-none',
                  isActive && variant === 'pills'
                    ? 'bg-bg-base/25 text-text-primary'
                    : 'bg-bg-elevated text-text-secondary',
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

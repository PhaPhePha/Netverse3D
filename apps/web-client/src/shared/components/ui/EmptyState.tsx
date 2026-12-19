import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Khung trạng thái trống (hoặc khung chờ đặt chỗ cho module khác) dùng chung cho 6 modules.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-[14px] border border-dashed border-border-strong bg-bg-surface/50 px-6 py-10 text-center',
        className,
      )}
    >
      {icon && (
        <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-border bg-bg-elevated text-text-secondary">
          {icon}
        </div>
      )}

      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>

      {description && (
        <p className="max-w-sm text-xs leading-relaxed text-text-secondary">{description}</p>
      )}

      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

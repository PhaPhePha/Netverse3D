// Component Badge hien thi nhan trang thai ngan gon
import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'ai';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

// Mau chu va cham tron trang thai cho tung loai nhan
const BADGE_VARIANTS: Record<BadgeVariant, { text: string; dot: string }> = {
  neutral: { text: 'text-text-secondary', dot: 'bg-text-secondary' },
  accent: { text: 'text-accent', dot: 'bg-accent' },
  success: { text: 'text-success', dot: 'bg-success' },
  warning: { text: 'text-warning', dot: 'bg-warning' },
  danger: { text: 'text-danger', dot: 'bg-danger' },
  ai: { text: 'text-mod-ai', dot: 'bg-mod-ai' },
};

export function Badge({
  className,
  variant = 'neutral',
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const styles = BADGE_VARIANTS[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-elevated px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        styles.text,
        className,
      )}
      {...props}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', styles.dot)} aria-hidden="true" />}
      {children}
    </span>
  );
}

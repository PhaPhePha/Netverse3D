// Component Card dung chung gom cac phan Header, Title, Description, Content, Footer
import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

export type CardVariant = 'default' | 'dashed' | 'elevated';

// Variant dashed dung cho the ghe trong hoac khung dat cho 3D/AI
const CARD_VARIANTS: Record<CardVariant, string> = {
  default: 'bg-bg-surface border border-border',
  dashed: 'bg-bg-base/60 border border-dashed border-border-strong',
  elevated: 'bg-bg-elevated border border-border',
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

export function Card({ className, variant = 'default', ...props }: CardProps) {
  return (
    <div
      className={cn('rounded-[14px] transition-colors duration-150', CARD_VARIANTS[variant], className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn('text-base font-semibold tracking-tight text-text-primary', className)} {...props} />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs text-text-secondary leading-relaxed', className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 pb-5 pt-1', className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-center justify-between gap-3 border-t border-border px-5 py-3.5', className)}
      {...props}
    />
  );
}

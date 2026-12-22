// Component Spinner va Skeleton hien thi trang thai dang tai du lieu
import type { HTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export type SpinnerSize = 'sm' | 'md' | 'lg';

export interface SpinnerProps {
  size?: SpinnerSize;
  label?: string;
  className?: string;
}

const SPINNER_SIZES: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

// Bieu tuong xoay dang tai, co ho tro nhan van ban di kem
export function Spinner({ size = 'md', label, className }: SpinnerProps) {
  return (
    <div
      role="status"
      className={cn('inline-flex items-center gap-2 text-text-secondary', className)}
    >
      <Loader2 className={cn('animate-spin text-accent shrink-0', SPINNER_SIZES[size])} aria-hidden="true" />
      {label ? (
        <span className="text-xs font-medium">{label}</span>
      ) : (
        <span className="sr-only">Đang tải...</span>
      )}
    </div>
  );
}

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

// Khung giu cho dang nhip tho khi du lieu danh sach chua tai xong
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-[10px] bg-bg-elevated', className)}
      {...props}
    />
  );
}

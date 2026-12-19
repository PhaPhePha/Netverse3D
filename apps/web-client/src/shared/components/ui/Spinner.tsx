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

/**
 * Biểu tượng trạng thái đang tải dùng chung cho toàn ứng dụng.
 */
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

/**
 * Khung xương giữ chỗ khi tải danh sách tiệm Net, lịch sử ngồi máy hoặc bảng hóa đơn.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-[10px] bg-bg-elevated', className)}
      {...props}
    />
  );
}

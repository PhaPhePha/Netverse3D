// Component ToastViewport hien thi danh sach thong bao noi o goc man hinh
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

export interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  className?: string;
}

// Icon va mau vien tuong ung theo tung muc do thong bao
const TOAST_META: Record<
  ToastType,
  { icon: typeof Info; iconClass: string; borderClass: string }
> = {
  info: {
    icon: Info,
    iconClass: 'text-accent',
    borderClass: 'border-border',
  },
  success: {
    icon: CheckCircle2,
    iconClass: 'text-success',
    borderClass: 'border-success/35',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-warning',
    borderClass: 'border-warning/35',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-danger',
    borderClass: 'border-danger/40',
  },
};

export function ToastViewport({ toasts, onDismiss, className }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className={cn(
        'fixed right-4 top-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none',
        className,
      )}
    >
      {toasts.map((toast) => {
        const meta = TOAST_META[toast.type];
        const Icon = meta.icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-[12px] border bg-bg-surface px-4 py-3 shadow-xl',
              meta.borderClass,
            )}
          >
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', meta.iconClass)} aria-hidden="true" />

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-text-primary">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-text-secondary leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Đóng thông báo"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-text-secondary transition-colors hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// Component Modal/Overlay dung chung cho May tinh ao, QR PayOS va hop thoai xac nhan
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  size?: ModalSize;
  footer?: ReactNode;
  closeOnBackdrop?: boolean;
  className?: string;
  children: ReactNode;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-5xl',
  full: 'max-w-[95vw] h-[90dvh]',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  closeOnBackdrop = true,
  className,
  children,
}: ModalProps) {
  // Luu ham onClose qua ref de khong phai gan lai su kien khi component cha re-render
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Khoa cuon nen trang va lang nghe phim Escape de dong hop thoai
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg-overlay/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? 'Hộp thoại'}
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      {/* Ngan su kien click lan ra backdrop lam dong modal ngoai y muon */}
      <div
        className={cn(
          'flex w-full flex-col overflow-hidden rounded-[16px] border border-border bg-bg-surface shadow-2xl max-h-[90dvh]',
          SIZE_CLASSES[size],
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 border-b border-border bg-bg-base/60 px-5 py-4">
            <div className="min-w-0">
              {title && <h2 className="text-base font-semibold text-text-primary truncate">{title}</h2>}
              {description && <p className="mt-0.5 text-xs text-text-secondary">{description}</p>}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-transparent text-text-secondary transition-colors hover:border-border hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-border bg-bg-base/40 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

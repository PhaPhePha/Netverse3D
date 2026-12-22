// Component Button dung chung ho tro nhieu kieu, kich thuoc va trang thai loading
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

// Bang anh xa class theo tung kieu nut bam
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-text-primary border border-transparent hover:bg-accent-hover active:opacity-90',
  secondary:
    'bg-bg-elevated text-text-primary border border-border hover:border-border-strong hover:bg-brand',
  outline:
    'bg-transparent text-text-primary border border-border hover:bg-bg-elevated hover:border-border-strong',
  ghost:
    'bg-transparent text-text-secondary border border-transparent hover:bg-bg-elevated hover:text-text-primary',
  danger:
    'bg-bg-elevated text-danger border border-danger/40 hover:bg-danger/10 hover:border-danger/70',
};

// Bang kich thuoc nut bam, dam bao vung cham de bam tren Mobile
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5 rounded-[8px]',
  md: 'h-10 px-4 text-sm gap-2 rounded-[10px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[10px]',
  icon: 'h-10 w-10 p-0 rounded-[10px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    // Khoa nut khi dang tai du lieu de tranh bam lap nhieu lan
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={cn(
          'inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors duration-150 select-none cursor-pointer',
          'disabled:opacity-50 disabled:pointer-events-none',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        {children}
        {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </button>
    );
  },
);

Button.displayName = 'Button';

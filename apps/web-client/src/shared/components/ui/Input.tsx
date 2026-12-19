// Component Input dung chung ho tro label, icon, ghi chu va bao loi form
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      error,
      helperText,
      leftIcon,
      rightElement,
      className,
      containerClassName,
      disabled,
      ...props
    },
    ref,
  ) => {
    // Tu tao id duy nhat de gan label voi input khi nguoi dung khong truyen id
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <div className={cn('flex flex-col gap-1.5 w-full', containerClassName)}>
        {label && (
          <label htmlFor={inputId} className="text-xs font-medium text-text-secondary">
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 inline-flex text-text-secondary">
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={Boolean(error) || undefined}
            className={cn(
              'h-10 w-full rounded-[10px] border bg-bg-elevated px-3.5 text-sm text-text-primary placeholder:text-text-muted',
              'transition-colors duration-150 focus:outline-none focus:border-accent',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              error ? 'border-danger/70 focus:border-danger' : 'border-border hover:border-border-strong',
              leftIcon && 'pl-9',
              rightElement && 'pr-10',
              className,
            )}
            {...props}
          />

          {rightElement && (
            <div className="absolute right-2.5 inline-flex items-center">{rightElement}</div>
          )}
        </div>

        {/* Uu tien hien thong bao loi neu co, nguoc lai hien dong huong dan */}
        {error ? (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        ) : (
          helperText && <p className="text-xs text-text-muted">{helperText}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';

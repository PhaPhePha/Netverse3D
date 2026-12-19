import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Tiện ích gộp class CSS chuẩn Shadcn/UI dùng chung cho 6 modules.
 * Kết hợp `clsx` (điều kiện boolean/array) và `tailwind-merge` (tránh xung đột utility class).
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

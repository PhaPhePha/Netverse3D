// Ham tien ich gop class CSS dung chung cho cac component
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Gop class co dieu kien bang clsx va xu ly trung class Tailwind bang twMerge
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

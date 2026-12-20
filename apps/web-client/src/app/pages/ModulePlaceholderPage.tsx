// Trang giu cho cac man hinh chua co UI chi tiet, hien khung rong kem ten module
import type { ReactNode } from 'react';
import { Badge, EmptyState } from '@/shared/components/ui';

export interface ModulePlaceholderPageProps {
  title: string;
  description: string;
  badgeText?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function ModulePlaceholderPage({
  title,
  description,
  badgeText,
  icon,
  action,
}: ModulePlaceholderPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-text-primary">{title}</h1>
        {badgeText && <Badge variant="accent">{badgeText}</Badge>}
      </div>

      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={action}
        className="min-h-[320px]"
      />
    </div>
  );
}

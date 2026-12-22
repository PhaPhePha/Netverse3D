// Khung Cong Quan tri danh rieng cho ADMIN (ghep Mod 4 kiem duyet va Mod 5 doi soat)
import { Activity, ShieldCheck } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { DesktopIconRail, MobileBottomNav } from '@/app/components/AppNavigation';
import { Badge } from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';

const ADMIN_MENU = [
  { to: '/admin', label: 'Kiểm duyệt & Tài khoản', icon: ShieldCheck, end: true },
  { to: '/admin/reconciliation', label: 'Đối soát PayOS', icon: Activity },
];

export function AdminLayout() {
  return (
    <div className="flex min-h-dvh w-full bg-bg-base text-text-primary">
      <DesktopIconRail />

      {/* Sidebar danh muc Admin tren Desktop */}
      <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-border bg-bg-surface px-3 py-4">
        <div className="mb-4 flex items-center justify-between px-2">
          <span className="text-sm font-semibold text-text-primary">Quản trị</span>
          <Badge variant="danger">ADMIN</Badge>
        </div>

        <nav aria-label="Quản trị hệ thống" className="flex flex-col gap-1">
          {ADMIN_MENU.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand text-accent border border-border-strong'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg-surface/95 px-4 backdrop-blur-xs md:px-6">
          <h1 className="text-sm font-semibold text-text-primary">Cổng Quản trị Hệ thống</h1>
          <Badge variant="danger">ADMIN</Badge>
        </header>

        {/* Thanh tab gon tren Mobile/Tablet */}
        <nav
          aria-label="Danh mục quản trị"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-bg-surface px-4 py-2 lg:hidden"
        >
          {ADMIN_MENU.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-text-primary'
                    : 'bg-bg-elevated text-text-secondary hover:text-text-primary',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-6 md:pb-6">
          <Outlet />
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}

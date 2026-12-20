// Khung giao dien quan ly danh rieng cho Chu tiem (OWNER, ADMIN)
import { Boxes, Clock, Cuboid, LayoutGrid, Ticket } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { DesktopIconRail, MobileBottomNav } from '@/app/components/AppNavigation';
import { Badge, Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';

const OWNER_MENU = [
  { to: '/owner', label: 'Tổng quan máy', icon: LayoutGrid, end: true },
  { to: '/owner/packages', label: 'Gói thuê máy', icon: Ticket },
  { to: '/owner/inventory', label: 'Kho đồ ăn/uống', icon: Boxes },
  { to: '/owner/history', label: 'Lịch sử phiên', icon: Clock },
];

export function OwnerLayout() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-dvh w-full bg-bg-base text-text-primary">
      <DesktopIconRail />

      {/* Sidebar danh muc Chu tiem tren Desktop */}
      <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-border bg-bg-surface px-3 py-4">
        <div className="mb-4 flex items-center justify-between px-2">
          <span className="text-sm font-semibold text-text-primary">Chủ tiệm</span>
          <Badge variant="accent">OWNER</Badge>
        </div>

        <nav aria-label="Quản lý chủ tiệm" className="flex flex-col gap-1">
          {OWNER_MENU.map((item) => {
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

        <div className="mt-auto pt-4 border-t border-border">
          <Button
            className="w-full"
            size="sm"
            leftIcon={<Cuboid className="h-4 w-4" />}
            onClick={() => navigate('/owner/builder/demo')}
          >
            Mở 3D Builder
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg-surface/95 px-4 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold text-text-primary">Quản lý Tiệm Net</h1>
          </div>

          <Button
            size="sm"
            leftIcon={<Cuboid className="h-3.5 w-3.5" />}
            onClick={() => navigate('/owner/builder/demo')}
          >
            Dựng tiệm 3D
          </Button>
        </header>

        {/* Thanh tab chuyen muc gon cho Mobile/Tablet khi an Sidebar */}
        <nav
          aria-label="Danh mục chủ tiệm"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-bg-surface px-4 py-2 lg:hidden"
        >
          {OWNER_MENU.map((item) => (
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

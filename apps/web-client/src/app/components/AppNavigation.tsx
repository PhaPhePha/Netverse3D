// Thanh dieu huong dung chung: IconRail cho Desktop va BottomNav cho Mobile
import {
  Bot,
  Compass,
  CreditCard,
  LogIn,
  LogOut,
  Monitor,
  Shield,
  Store,
  UserCircle2,
  Users,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/shared/stores';
import { cn } from '@/shared/lib/cn';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Compass;
  end?: boolean;
}

// Danh sach dieu huong chinh cua nguoi choi
const PRIMARY_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Khám phá', icon: Compass, end: true },
  { to: '/room/demo', label: 'Phòng 3D', icon: Monitor },
  { to: '/avatar', label: 'Avatar', icon: UserCircle2 },
  { to: '/social', label: 'Bạn bè', icon: Users },
  { to: '/payments', label: 'Thanh toán', icon: CreditCard },
  { to: '/ai-assistant', label: 'Trợ lý AI', icon: Bot },
];

// Danh sach gon cho thanh dieu huong day Mobile (toi da 5 muc de de cham)
const MOBILE_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Khám phá', icon: Compass, end: true },
  { to: '/room/demo', label: 'Phòng 3D', icon: Monitor },
  { to: '/avatar', label: 'Avatar', icon: UserCircle2 },
  { to: '/social', label: 'Bạn bè', icon: Users },
  { to: '/payments', label: 'Gói máy', icon: CreditCard },
];

export function DesktopIconRail() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();

  const canAccessOwner = user?.role === 'OWNER' || user?.role === 'ADMIN';
  const canAccessAdmin = user?.role === 'ADMIN';

  const handleAuthAction = () => {
    if (isAuthenticated) {
      logout();
      navigate('/');
      return;
    }
    navigate('/login');
  };

  return (
    <aside className="hidden md:flex w-[68px] shrink-0 flex-col items-center justify-between border-r border-border bg-bg-surface py-4">
      <div className="flex flex-col items-center gap-4">
        {/* Logo rut gon ve trang chu */}
        <NavLink
          to="/"
          title="Netverse3D"
          className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-border-strong bg-brand text-xs font-bold tracking-tight text-text-primary transition-colors hover:border-accent"
        >
          N3D
        </NavLink>

        {/* Cac muc dieu huong chinh */}
        <nav aria-label="Điều hướng chính" className="flex flex-col items-center gap-1.5">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) =>
                  cn(
                    'flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors',
                    isActive
                      ? 'bg-brand text-accent border border-border-strong'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                  )
                }
              >
                <Icon className="h-[18px] w-[18px]" />
              </NavLink>
            );
          })}
        </nav>

        {/* Loi vao khu vuc Chu tiem / Quan tri theo dung vai tro */}
        {(canAccessOwner || canAccessAdmin) && (
          <div className="flex flex-col items-center gap-1.5 border-t border-border pt-3">
            {canAccessOwner && (
              <NavLink
                to="/owner"
                title="Quản lý Chủ tiệm"
                aria-label="Quản lý Chủ tiệm"
                className={({ isActive }) =>
                  cn(
                    'flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors',
                    isActive
                      ? 'bg-brand text-accent border border-border-strong'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                  )
                }
              >
                <Store className="h-[18px] w-[18px]" />
              </NavLink>
            )}

            {canAccessAdmin && (
              <NavLink
                to="/admin"
                title="Quản trị Admin"
                aria-label="Quản trị Admin"
                className={({ isActive }) =>
                  cn(
                    'flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors',
                    isActive
                      ? 'bg-brand text-accent border border-border-strong'
                      : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
                  )
                }
              >
                <Shield className="h-[18px] w-[18px]" />
              </NavLink>
            )}
          </div>
        )}
      </div>

      {/* Nut dang nhap hoac dang xuat o day IconRail */}
      <button
        type="button"
        onClick={handleAuthAction}
        title={isAuthenticated ? 'Đăng xuất' : 'Đăng nhập'}
        aria-label={isAuthenticated ? 'Đăng xuất' : 'Đăng nhập'}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors cursor-pointer',
          isAuthenticated
            ? 'text-text-secondary hover:bg-danger/10 hover:text-danger'
            : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
        )}
      >
        {isAuthenticated ? <LogOut className="h-[18px] w-[18px]" /> : <LogIn className="h-[18px] w-[18px]" />}
      </button>
    </aside>
  );
}

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-bg-surface/95 px-1 backdrop-blur-xs md:hidden"
    >
      {MOBILE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-2 py-1 text-[11px] font-medium transition-colors',
                isActive ? 'text-accent' : 'text-text-secondary',
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

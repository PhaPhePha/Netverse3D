// Thanh dieu huong dung chung: IconRail cho Desktop va BottomNav cho Mobile
import {
  BarChart2,
  Bot,
  CreditCard,
  Home,
  LogIn,
  LogOut,
  Monitor,
  Settings,
  Shield,
  UserCircle2,
  Users,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore, useUiStore } from '@/shared/stores';
import { cn } from '@/shared/lib/cn';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
}

// Danh sach dieu huong chinh cua nguoi choi
const PRIMARY_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Khám phá', icon: Home, end: true },
  { to: '/room/demo', label: 'Phòng 3D', icon: Monitor },
  { to: '/avatar', label: 'Avatar', icon: UserCircle2 },
  { to: '/social', label: 'Bạn bè', icon: Users },
  { to: '/payments', label: 'Thanh toán', icon: CreditCard },
  { to: '/ai-assistant', label: 'Trợ lý AI', icon: Bot },
];

// Danh sach gon cho thanh dieu huong day Mobile (toi da 5 muc de de cham)
const MOBILE_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Khám phá', icon: Home, end: true },
  { to: '/room/demo', label: 'Phòng 3D', icon: Monitor },
  { to: '/avatar', label: 'Avatar', icon: UserCircle2 },
  { to: '/social', label: 'Bạn bè', icon: Users },
  { to: '/payments', label: 'Gói máy', icon: CreditCard },
];

export function DesktopIconRail() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const { graphicsQuality, toggleGraphicsQuality, addToast } = useUiStore();

  const canAccessOwner = user?.role === 'OWNER' || user?.role === 'ADMIN';
  const canAccessAdmin = user?.role === 'ADMIN';

  const handleToggleGraphics = () => {
    const nextLabel = graphicsQuality === 'high' ? 'Thấp' : 'Cao';
    toggleGraphicsQuality();
    addToast({
      type: 'info',
      title: 'Đồ họa 3D',
      description: `Đã chuyển mức đồ họa 3D sang ${nextLabel}.`,
    });
  };

  const handleAuthAction = () => {
    if (isAuthenticated) {
      logout();
      navigate('/');
      return;
    }
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex h-10 w-10 items-center justify-center rounded-[10px] border transition-colors',
      isActive
        ? 'border-accent bg-[#191A24] text-accent'
        : 'border-transparent text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
    );

  return (
    <aside className="hidden md:flex w-[68px] shrink-0 flex-col items-center justify-between border-r border-border bg-bg-surface py-4">
      <div className="flex flex-col items-center gap-4">
        {/* Logo N3 dong bo voi thanh IconRail tren Figma */}
        <NavLink
          to="/"
          title="Netverse3D"
          className="flex h-10 w-10 items-center justify-center rounded-[11px] border border-accent bg-bg-elevated text-sm font-bold tracking-tight text-text-primary transition-colors hover:bg-brand"
        >
          N3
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
                className={navLinkClass}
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
                className={navLinkClass}
              >
                <BarChart2 className="h-[18px] w-[18px]" />
              </NavLink>
            )}

            {canAccessAdmin && (
              <NavLink
                to="/admin"
                title="Quản trị Admin"
                aria-label="Quản trị Admin"
                className={navLinkClass}
              >
                <Shield className="h-[18px] w-[18px]" />
              </NavLink>
            )}
          </div>
        )}
      </div>

      {/* Nhom nut cai dat do hoa va dang nhap/dang xuat o day IconRail */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handleToggleGraphics}
          title={`Đồ họa 3D: ${graphicsQuality === 'high' ? 'Cao' : 'Thấp'}`}
          aria-label={`Chuyển mức đồ họa 3D (hiện tại: ${graphicsQuality === 'high' ? 'Cao' : 'Thấp'})`}
          className="flex h-10 w-10 items-center justify-center rounded-[10px] text-text-secondary transition-colors hover:bg-bg-elevated hover:text-text-primary cursor-pointer"
        >
          <Settings className="h-[18px] w-[18px]" />
        </button>

        <button
          type="button"
          onClick={handleAuthAction}
          title={isAuthenticated ? 'Đăng xuất' : 'Đăng nhập'}
          aria-label={isAuthenticated ? 'Đăng xuất' : 'Đăng nhập'}
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors cursor-pointer',
            isAuthenticated
              ? 'text-danger hover:bg-danger/10'
              : 'text-text-secondary hover:bg-bg-elevated hover:text-text-primary',
          )}
        >
          {isAuthenticated ? (
            <LogOut className="h-[18px] w-[18px]" />
          ) : (
            <LogIn className="h-[18px] w-[18px]" />
          )}
        </button>
      </div>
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

// Khung giao dien chinh cho nguoi choi: IconRail (Desktop), Topbar va BottomNav (Mobile)
import { Cpu, LogIn, Shield, Store, User } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DesktopIconRail, MobileBottomNav } from '@/app/components/AppNavigation';
import { Badge, Button } from '@/shared/components/ui';
import { useAuthStore, useUiStore } from '@/shared/stores';

// Anh xa duong dan hien tai sang ten khu vuc hien thi tren Topbar
function resolveSectionLabel(pathname: string): string {
  if (pathname === '/' || pathname === '/explore') return 'Khám phá tiệm Net';
  if (pathname.startsWith('/avatar') || pathname.startsWith('/profile')) return 'Avatar & Hồ sơ';
  if (pathname.startsWith('/social')) return 'Bạn bè & Báo cáo';
  if (pathname.startsWith('/payments')) return 'Thanh toán PayOS';
  if (pathname.startsWith('/ai-assistant')) return 'Trợ lý AI tiếng Việt';
  if (pathname.startsWith('/auth-admin')) return 'Tài khoản & Quản trị';
  return 'Netverse3D';
}

export function MainLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isAuthenticated, user } = useAuthStore();
  const { graphicsQuality, toggleGraphicsQuality } = useUiStore();

  const canAccessOwner = user?.role === 'OWNER' || user?.role === 'ADMIN';
  const canAccessAdmin = user?.role === 'ADMIN';
  const sectionLabel = resolveSectionLabel(pathname);

  return (
    <div className="flex min-h-dvh w-full bg-bg-base text-text-primary">
      {/* Thanh IconRail chi hien thi tren Desktop */}
      <DesktopIconRail />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Thanh tieu de gon tren cung theo phong cach SaaS hien dai */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg-surface/90 px-4 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link to="/" className="text-sm font-semibold tracking-tight text-text-primary">
              Netverse3D
            </Link>
            <span className="hidden sm:inline text-xs text-text-muted">/</span>
            <span className="hidden sm:inline truncate text-xs font-medium text-text-secondary">
              {sectionLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Nut chuyen muc do hoa 3D (Cao / Thap) */}
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
              onClick={toggleGraphicsQuality}
              title="Chuyển mức đồ họa 3D cho thiết bị"
            >
              <span className="hidden sm:inline">Đồ họa:</span>
              <span>{graphicsQuality === 'high' ? 'Cao' : 'Thấp'}</span>
            </Button>

            {/* Loi tat vao khu vuc quan ly tren Mobile */}
            {canAccessOwner && (
              <Button
                size="sm"
                variant="outline"
                className="md:hidden"
                leftIcon={<Store className="h-3.5 w-3.5" />}
                onClick={() => navigate('/owner')}
              >
                Tiệm
              </Button>
            )}

            {canAccessAdmin && (
              <Button
                size="sm"
                variant="outline"
                className="md:hidden"
                leftIcon={<Shield className="h-3.5 w-3.5" />}
                onClick={() => navigate('/admin')}
              >
                Admin
              </Button>
            )}

            {/* Hien thi tai khoan kem anh dai dien nho hoac nut Dang nhap */}
            {isAuthenticated && user ? (
              <Link
                to="/avatar"
                className="inline-flex items-center gap-2 rounded-[10px] border border-border bg-bg-elevated px-2.5 py-1 text-xs transition-colors hover:border-border-strong"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-brand">
                  {user.avatarPhotoUrl ? (
                    <img
                      src={user.avatarPhotoUrl}
                      alt={user.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5 text-text-secondary" />
                  )}
                </span>
                <span className="max-w-[110px] truncate font-medium text-text-primary">
                  {user.displayName || user.username}
                </span>
                <Badge variant="accent" className="hidden sm:inline-flex py-0 text-[10px]">
                  {user.role}
                </Badge>
              </Link>
            ) : (
              <Button
                size="sm"
                leftIcon={<LogIn className="h-3.5 w-3.5" />}
                onClick={() => navigate('/login')}
              >
                Đăng nhập
              </Button>
            )}
          </div>
        </header>

        {/* Vung noi dung chinh, chua khoang duoi cho BottomNav tren Mobile */}
        <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-6 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Thanh dieu huong day chi hien thi tren Mobile */}
      <MobileBottomNav />
    </div>
  );
}

// Khung Dang nhap / Dang ky: cot gioi thieu ben trai (chi hien tu man hinh lg), cot form ben phai do Mod 4 gan vao
import { ArrowLeft, Bot, CreditCard, Monitor, ShieldCheck } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { useAuthStore, useUiStore } from '@/shared/stores';
import type { UserRole } from '@/shared/types/contracts';

const HIGHLIGHTS = [
  {
    icon: Monitor,
    title: 'Không gian tiệm Net 3D thời gian thực',
    description: 'Di chuyển tự do, đồng bộ chỗ ngồi và trò chuyện cùng tối đa 100 người trong phòng.',
  },
  {
    icon: Bot,
    title: 'Máy tính ảo tích hợp AI tiếng Việt',
    description: 'Chơi mini-game 2D, hỏi đáp trợ lý AI nội bộ và nghe phản hồi giọng đọc TTS.',
  },
  {
    icon: CreditCard,
    title: 'Gói thuê linh hoạt qua PayOS',
    description: 'Xác thực thanh toán tự động trên máy chủ và cấp quyền sử dụng tức thì.',
  },
];

export function AuthLayout() {
  const navigate = useNavigate();
  const setDevMockRole = useAuthStore((s) => s.setDevMockRole);
  const addToast = useUiStore((s) => s.addToast);

  // Ho tro vao nhanh khi chay moi truong dev de test luong phan quyen
  const handleQuickDevLogin = (role: UserRole, targetPath: string) => {
    setDevMockRole(role);
    addToast({
      type: 'info',
      title: `Đăng nhập nhanh (${role})`,
      description: 'Đang dùng tài khoản giả lập trong môi trường phát triển.',
    });
    navigate(targetPath);
  };

  return (
    <div className="grid min-h-dvh w-full bg-bg-base text-text-primary lg:grid-cols-[1.05fr_1fr]">
      {/* Cot trai (Desktop): Khong gian nhan dien thuong hieu Netverse3D */}
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-[#0C0C10] p-10 lg:flex">
        {/* Nen luoi cham mo tao chieu sau tinh te */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage: 'radial-gradient(#2A2B38 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-border-strong bg-brand text-xs font-bold text-text-primary">
              N3D
            </span>
            <span className="text-sm font-semibold tracking-tight text-text-primary">
              Netverse3D
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Trang Khám phá</span>
          </Link>
        </div>

        <div className="relative z-10 my-auto max-w-md py-10">
          <p className="text-xs font-medium uppercase tracking-widest text-accent">
            Nền tảng tiệm Net 3D
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-text-primary">
            Trải nghiệm tiệm Net ảo ngay trên trình duyệt.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">
            Khám phá phòng máy 3D, xây dựng không gian riêng cho chủ tiệm và tương tác trực tiếp trên máy tính ảo.
          </p>

          <div className="mt-8 flex flex-col gap-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-border bg-bg-surface text-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-border pt-5 text-xs text-text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            <span>Hệ thống sẵn sàng · Web &amp; PWA</span>
          </span>
          <span>Netverse3D v1</span>
        </div>
      </section>

      {/* Cot phai: Khung chuyen tab Dang nhap / Dang ky va noi dung Mod 4 */}
      <section className="flex flex-col justify-between p-5 sm:p-8 lg:p-10">
        <div className="flex items-center justify-between lg:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Khám phá</span>
          </Link>
          <span className="text-sm font-semibold tracking-tight text-text-primary">Netverse3D</span>
        </div>

        <div className="mx-auto my-auto flex w-full max-w-[440px] flex-col gap-5 py-8">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              Truy cập tài khoản
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Đăng nhập để vào phòng 3D, lưu hồ sơ avatar hoặc quản lý tiệm Net của bạn.
            </p>
          </div>

          {/* Thanh chuyen nhanh giua /login va /register */}
          <div className="grid grid-cols-2 gap-1 rounded-[12px] border border-border bg-bg-surface p-1">
            <NavLink
              to="/login"
              className={({ isActive }) =>
                cn(
                  'rounded-[9px] py-2 text-center text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-text-primary'
                    : 'text-text-secondary hover:text-text-primary',
                )
              }
            >
              Đăng nhập
            </NavLink>
            <NavLink
              to="/register"
              className={({ isActive }) =>
                cn(
                  'rounded-[9px] py-2 text-center text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-text-primary'
                    : 'text-text-secondary hover:text-text-primary',
                )
              }
            >
              Đăng ký
            </NavLink>
          </div>

          {/* Khung chua component Auth tu Mod 4 */}
          <div className="rounded-[16px] border border-border bg-bg-surface p-5 shadow-xl">
            <Outlet />
          </div>

          {/* Loi tat gia lap dang nhap chi hien thi khi chay dev */}
          {import.meta.env.DEV && (
            <div className="rounded-[12px] border border-dashed border-border-strong bg-bg-surface/40 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
                <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                <span>Chế độ DEV — Vào nhanh theo vai trò</span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickDevLogin('PLAYER', '/')}
                  className="rounded-[8px] border border-border bg-bg-elevated py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-accent cursor-pointer"
                >
                  Player
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDevLogin('OWNER', '/owner')}
                  className="rounded-[8px] border border-border bg-bg-elevated py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-accent cursor-pointer"
                >
                  Owner
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickDevLogin('ADMIN', '/admin')}
                  className="rounded-[8px] border border-border bg-bg-elevated py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-accent cursor-pointer"
                >
                  Admin
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-text-muted lg:text-left">
          Bảo mật phiên bằng JWT &amp; phân quyền theo vai trò (Player / Owner / Admin).
        </p>
      </section>
    </div>
  );
}

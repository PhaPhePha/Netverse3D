// Khung giao dien can giua toi gian cho trang Dang nhap va Dang ky (Mod 4)
import { ArrowLeft } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg-base text-text-primary">
      <header className="flex h-14 items-center justify-between px-4 md:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Về trang Khám phá</span>
        </Link>

        <span className="text-sm font-semibold tracking-tight text-text-primary">Netverse3D</span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-[16px] border border-border bg-bg-surface p-6 shadow-xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

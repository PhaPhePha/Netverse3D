// Guard bao ve route theo trang thai dang nhap va vai tro nguoi dung
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/shared/stores';
import type { UserRole } from '@/shared/types/contracts';

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();

  // Guard chi an man hinh o phia client; backend van phai kiem tra role cua JWT cho moi API
  // Chua dang nhap -> chuyen sang trang dang nhap va luu duong dan goc
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // Da dang nhap nhung khong du vai tro -> chuyen sang trang bao loi 403
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/403" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

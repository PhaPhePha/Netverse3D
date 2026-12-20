// Cau hinh ban do dinh tuyen React Router v6 va phan quyen cho 6 modules
import { Boxes, Clock, LayoutGrid, Ticket, UserCircle2, Users } from 'lucide-react';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/app/guards/ProtectedRoute';
import { AdminLayout, AuthLayout, MainLayout, OwnerLayout, RoomLayout } from '@/app/layouts';
import { ErrorPage } from '@/app/pages/ErrorPage';
import { ModulePlaceholderPage } from '@/app/pages/ModulePlaceholderPage';
import { CafeDiscoveryAndVirtualPcPage } from '@/modules/mod3-cafe-social-virtualpc';
import { AuthAndAdminPortalPage } from '@/modules/mod4-auth-admin';
import { PayOsCheckoutModalDemo } from '@/modules/mod5-payment-ops';
import { VietnameseAiAssistantWidget } from '@/modules/mod6-ai-assistant';
import type { UserRole } from '@/shared/types/contracts';

const ALL_AUTHENTICATED_ROLES: UserRole[] = ['PLAYER', 'OWNER', 'ADMIN'];
const OWNER_ROLES: UserRole[] = ['OWNER', 'ADMIN'];
const ADMIN_ROLES: UserRole[] = ['ADMIN'];

export function AppRouter() {
  return (
    <Routes>
      {/* Khu vuc dang nhap va dang ky (Public - Mod 4) */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<AuthAndAdminPortalPage />} />
        <Route path="/register" element={<AuthAndAdminPortalPage />} />
      </Route>

      {/* Khu vuc toan man hinh 3D: Phong choi 3D (Mod 1+2+3+6) va 3D Builder (Mod 2) */}
      <Route element={<ProtectedRoute allowedRoles={ALL_AUTHENTICATED_ROLES} />}>
        <Route path="/room/:cafeId" element={<RoomLayout mode="room" />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={OWNER_ROLES} />}>
        <Route path="/owner/builder/:cafeId" element={<RoomLayout mode="builder" />} />
      </Route>

      {/* Khu vuc quan ly Chu tiem (OWNER, ADMIN - Mod 3) */}
      <Route element={<ProtectedRoute allowedRoles={OWNER_ROLES} />}>
        <Route element={<OwnerLayout />}>
          <Route
            path="/owner"
            element={
              <ModulePlaceholderPage
                title="Tổng quan máy & Trạng thái tiệm"
                description="Hiển thị sơ đồ máy PC, trạng thái đang ngồi và doanh thu trong ngày (hoàn thiện UI mẫu ở giai đoạn tiếp theo)."
                badgeText="MOD-3"
                icon={<LayoutGrid className="h-5 w-5" />}
              />
            }
          />
          <Route
            path="/owner/packages"
            element={
              <ModulePlaceholderPage
                title="Gói thuê máy ảo"
                description="Quản lý danh sách gói thuê, thời lượng và đơn giá VNĐ cho tiệm Net."
                badgeText="MOD-3"
                icon={<Ticket className="h-5 w-5" />}
              />
            }
          />
          <Route
            path="/owner/inventory"
            element={
              <ModulePlaceholderPage
                title="Kho đồ ăn & nước uống"
                description="Quản lý danh sách vật phẩm phục vụ tương tác trong phòng 3D."
                badgeText="MOD-3"
                icon={<Boxes className="h-5 w-5" />}
              />
            }
          />
          <Route
            path="/owner/history"
            element={
              <ModulePlaceholderPage
                title="Lịch sử phiên ngồi máy"
                description="Tra cứu lịch sử ghế ngồi và thời gian sử dụng máy của khách hàng."
                badgeText="MOD-3"
                icon={<Clock className="h-5 w-5" />}
              />
            }
          />
        </Route>
      </Route>

      {/* Cong Quan tri Admin (ADMIN only - Mod 4 + Mod 5) */}
      <Route element={<ProtectedRoute allowedRoles={ADMIN_ROLES} />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AuthAndAdminPortalPage />} />
          <Route path="/admin/reconciliation" element={<PayOsCheckoutModalDemo />} />
        </Route>
      </Route>

      {/* Khu vuc chinh cua nguoi choi (MainLayout) */}
      <Route element={<MainLayout />}>
        {/* Trang kham pha cong khai va duong dan tuong thich tu template goc */}
        <Route path="/" element={<CafeDiscoveryAndVirtualPcPage />} />
        <Route path="/explore" element={<CafeDiscoveryAndVirtualPcPage />} />
        <Route path="/auth-admin" element={<AuthAndAdminPortalPage />} />

        {/* Cac trang yeu cau dang nhap */}
        <Route element={<ProtectedRoute allowedRoles={ALL_AUTHENTICATED_ROLES} />}>
          <Route
            path="/avatar"
            element={
              <ModulePlaceholderPage
                title="Chọn Avatar & Hồ sơ"
                description="Chọn ảnh đại diện hồ sơ và xem trước nhân vật 3D (hoàn thiện UI mẫu ở giai đoạn tiếp theo)."
                badgeText="MOD-3"
                icon={<UserCircle2 className="h-5 w-5" />}
              />
            }
          />
          <Route
            path="/profile"
            element={
              <ModulePlaceholderPage
                title="Hồ sơ cá nhân"
                description="Chỉnh sửa thông tin tài khoản, ảnh đại diện và nhân vật 3D."
                badgeText="MOD-3"
                icon={<UserCircle2 className="h-5 w-5" />}
              />
            }
          />
          <Route
            path="/social"
            element={
              <ModulePlaceholderPage
                title="Bạn bè & Báo cáo"
                description="Quản lý danh sách bạn bè, lịch sử ngồi máy và gửi báo cáo vi phạm."
                badgeText="MOD-3"
                icon={<Users className="h-5 w-5" />}
              />
            }
          />
          <Route path="/payments" element={<PayOsCheckoutModalDemo />} />
          <Route path="/ai-assistant" element={<VietnameseAiAssistantWidget />} />
        </Route>

        {/* Trang bao loi 403 va 404 */}
        <Route path="/403" element={<ErrorPage code={403} />} />
        <Route path="*" element={<ErrorPage code={404} />} />
      </Route>
    </Routes>
  );
}

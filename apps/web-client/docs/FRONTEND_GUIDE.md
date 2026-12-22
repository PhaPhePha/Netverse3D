# Hướng Dẫn Phát Triển & Ghép Module Frontend — Netverse3D (`apps/web-client`)

Tài liệu dành cho 6 thành viên nhóm **Netverse3D** (khởi tạo ở thẻ `KAN-13`, Sprint 1) để gắn trực tiếp component của từng module vào **App Shell**, sử dụng chung **Design System**, **Zustand Stores**, **`apiClient`** và **PWA**.

---

## 1. Lệnh Chạy Local & Kiểm Tra Khớp CI

Chạy trong thư mục `apps/web-client/`:

```bash
# Cài đặt thư viện (khớp lệnh trong .github/workflows/ci.yml)
npm install --legacy-peer-deps

# Chạy dev server (cổng 5173, đã cấu hình proxy /api và /ws sang Nginx Gateway :8080)
npm run dev

# Kiểm tra TypeScript & build production (chạy trước khi commit/mở PR)
npx tsc --noEmit
npm run build

# Xem thử bản production + kiểm tra PWA Manifest & Service Worker
npm run preview
```

---

## 2. Cấu Trúc Thư Mục & Điểm Cắm 6 Modules

```text
apps/web-client/
├── public/icons/                   # Icon PWA (favicon.svg, 192px, 512px, apple-touch-icon)
├── docs/
│   ├── WIREFRAMES.md               # Đặc tả Wireframe Desktop & Mobile (v1.3)
│   └── FRONTEND_GUIDE.md           # Tài liệu này
└── src/
    ├── app/                        # App Shell dùng chung (MOD-3 quản lý)
    │   ├── router.tsx              # Bản đồ định tuyến React Router v6 + phân quyền
    │   ├── guards/ProtectedRoute.tsx
    │   ├── components/             # DesktopIconRail, MobileBottomNav, DevRoleSwitcher
    │   └── layouts/                # MainLayout, RoomLayout, OwnerLayout, AdminLayout, AuthLayout
    ├── shared/                     # Hạ tầng giao diện & state dùng chung
    │   ├── components/ui/          # 9 UI components chuẩn Obsidian Indigo
    │   ├── stores/                 # useAuthStore, useUiStore, useRoomStore
    │   ├── types/contracts.ts      # Kiểu dữ liệu đồng bộ KAN-11 / KAN-14 / KAN-15
    │   └── lib/                    # api-client.ts, cn.ts
    ├── styles/globals.css          # Tailwind CSS v4 + Design Tokens
    └── modules/                    # Mỗi thành viên chỉ code trong thư mục của mình
        ├── mod1-multiplayer-chat/  # Nguyễn Hoàng Pha -> export RoomChatAndSyncPanel
        ├── mod2-world3d-builder/   # Lê Hoàng Anh     -> export CafeWorld3DCanvas
        ├── mod3-cafe-social-virtualpc/ # Lê Lý Phúc An
        ├── mod4-auth-admin/        # Nguyễn Quốc Huy  -> export AuthAndAdminPortalPage
        ├── mod5-payment-ops/       # Tô Nguyễn Khải   -> export PayOsCheckoutModalDemo
        └── mod6-ai-assistant/      # Phan Gia Huy     -> export VietnameseAiAssistantWidget
```

### Quy tắc ghép module vào Shell (từ Sprint 2)
- **Mod 1 (Hoàng Pha):** `RoomChatAndSyncPanel` đã được gắn tự động ở cột phải của `RoomLayout` (`/room/:cafeId`).
- **Mod 2 (Hoàng Anh):** `CafeWorld3DCanvas` đã được gắn tự động ở vùng trung tâm của `RoomLayout` (`/room/:cafeId` và `/owner/builder/:cafeId`), đọc `useUiStore((s) => s.graphicsQuality)` để giảm tải đồ họa trên Mobile.
- **Mod 4 (Quốc Huy):** `AuthAndAdminPortalPage` được gắn sẵn trong `AuthLayout` (`/login`, `/register` dạng Split-Screen 2 cột) và `AdminLayout` (`/admin`). Sau khi đăng nhập thành công, gọi `useAuthStore.getState().setAuth({ user, accessToken, refreshToken })`.
- **Mod 5 (Nguyễn Khải):** `PayOsCheckoutModalDemo` gắn sẵn tại `/payments` và `/admin/reconciliation`. Khi xác thực thanh toán xong, cập nhật quyền sử dụng máy ảo vào `useRoomStore.getState().setEntitlement(...)`.
- **Mod 6 (Gia Huy):** `VietnameseAiAssistantWidget` gắn sẵn tại `/ai-assistant` và trong **tab Trợ lý AI của Modal Máy tính ảo** bên trong `RoomLayout`.

---

## 3. Sử Dụng Design System (`@/shared/components/ui`)

Import trực tiếp qua alias `@/`:

```tsx
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  Spinner,
  Tabs,
} from '@/shared/components/ui';
```

### Hệ màu chuẩn Tailwind v4 (`src/styles/globals.css`)
- **Nền:** `bg-bg-base` (`#0E0E11`), `bg-bg-surface` (`#15151A`), `bg-bg-elevated` (`#1D1D25`), `bg-brand` (`#191A24`).
- **Viền:** `border-border` (`#272733`), `border-border-strong` (`#353545`).
- **Màu nhấn & Trạng thái:** `bg-accent` / `text-accent` (`#7B8CFF`), `text-success` (`#34D399`), `text-warning` (`#FBBF24`), `text-danger` (`#F87171`), `text-mod-ai` (`#A78BFA`).
- **Chữ:** `text-text-primary` (`#F4F4F6`), `text-text-secondary` (`#8E92A4`), `text-text-muted` (`#5F6375`). Dùng thêm `tabular-nums` cho mọi chỉ số CCU, thời gian, giá tiền VNĐ.

---

## 4. Sử Dụng Zustand Stores & Shared `apiClient`

### 4.1. Ba Store dùng chung (`@/shared/stores`)

```tsx
import { useAuthStore, useRoomStore, useUiStore } from '@/shared/stores';

// 1. Auth & Role
const { user, isAuthenticated, setAuth, logout } = useAuthStore();

// 2. UI dùng chung (Đồ họa 3D, Toast nổi, Modal Máy tính ảo)
const graphicsQuality = useUiStore((s) => s.graphicsQuality); // 'high' | 'low'
const addToast = useUiStore((s) => s.addToast);
addToast({ type: 'success', title: 'Đã lưu', description: 'Cập nhật thành công.' });

// 3. Ngữ cảnh Phòng 3D (tách bạch occupiedSeatId và entitlement)
const { occupiedSeatId, entitlement, setOccupiedSeat, setEntitlement } = useRoomStore();
```

### 4.2. Gọi API qua `apiClient` (`@/shared/lib/api-client`)

`apiClient` tự đính kèm header `Authorization: Bearer <accessToken>`, hỗ trợ cả JSON lẫn `FormData` (upload ảnh/file), xử lý HTTP `204 No Content`, và chuẩn hóa lỗi theo `ApiErrorCode` (16 mã lỗi tiếng Việt):

```tsx
import { apiClient, ApiClientError } from '@/shared/lib/api-client';
import type { CafeSummaryDto } from '@/shared/types/contracts';

try {
  const res = await apiClient.get<CafeSummaryDto[]>(
    `${apiClient.routes.BUSINESS}/cafes`,
    { notifyOnError: true },
  );
  console.log(res.data);
} catch (err) {
  if (err instanceof ApiClientError) {
    console.error(err.code, err.message);
  }
}
```

---

## 5. Tiện Ích Test Phân Quyền & Kiểm Tra PWA

- **Chuyển vai trò nhanh khi dev (`DevRoleSwitcher`):** Ở góc dưới bên trái (chỉ hiện khi chạy `npm run dev`, tự ẩn hoàn toàn ở bản build production) có nút `DEV: Khách / Player / Owner / Admin` để cả nhóm test nhanh `ProtectedRoute`, `/owner`, `/admin` và `/room/:cafeId` trước khi ghép Auth thật.
- **Chế độ toàn màn hình Phòng 3D:** Trong `/room/:cafeId`, nhấn nút **Toàn màn hình** hoặc phím **`F`** để vào chế độ đi dạo toàn màn hình (`Esc` để thoát).
- **Kiểm tra PWA:** Chạy `npm run build` → `npm run preview` → mở DevTools → tab **Application** → kiểm tra mục **Manifest** (icon `192×192`, `512×512`) và **Service Workers** (không chặn `/api/*`, `/ws`, `/health`).

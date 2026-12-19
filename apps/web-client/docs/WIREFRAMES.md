# Đặc Tả Wireframe, Sitemap & Design System — Netverse3D (v1.2)

| Thông tin tài liệu | Chi tiết |
| :--- | :--- |
| **Mã công việc Jira** | `KAN-13` (Thuộc Epic `KAN-6` — **Module 3: Café Business, Discovery, Social & Virtual PC / PWA**) |
| **Người thực hiện** | **Lê Lý Phúc An** (`080206002048`) |
| **Mốc hoàn thành** | Milestone 1 – Sprint 1 (Tuần 1–2) |
| **Tài liệu đối chiếu** | Đề cương đề tài giảng viên, `docs/srs/SRS-v1.md` (`KAN-16`), `packages/contracts/api/rest-api-contract.ts` (`KAN-11`), `apps/web-client/src/modules/mod2-world3d-builder/` (`KAN-12`), `services/payment-nest/src/domain/payment.types.ts` (`KAN-15`), `infra/gateway/nginx.conf` |
| **Link Figma Wireframe** | [Netverse3D - Wireframe v1 (KAN-13)](https://www.figma.com/design/F2SbeOZpxlDWNlNH2VNgRf) *(Tách riêng 3 trang: `01 - Desktop (1440px)`, `02 - Mobile PWA (390px)`, `03 - Flow & Design System`)* |

---

## 1. Hệ Màu Design System & Nguyên Tắc Thiết Kế Tối Giản

Giao diện áp dụng phong cách **Obsidian Indigo** tối giản, ít chữ, hạn chế màu sắc thừa để tập trung vào trải nghiệm sử dụng thực tế và không gây rối mắt khi chuyển sang chế độ 3D.

### 1.1. Bảng màu chuẩn (`Netverse3D Tokens`)

| Token Figma | CSS Variable (Tailwind v4) | Mã màu | Vai trò sử dụng |
| :--- | :--- | :---: | :--- |
| `bg/base` | `--color-bg-base` | `#0E0E11` | Nền chính toàn ứng dụng |
| `bg/surface` | `--color-bg-surface` | `#15151A` | Thẻ nội dung, Sidebar, IconRail, Drawer, Modal |
| `bg/elevated` | `--color-bg-elevated` | `#1D1D25` | Input, nút phụ, nền thẻ trạng thái |
| `bg/header` | `--color-brand` | `#191A24` | Mục đang chọn trên thanh điều hướng, nhãn số máy |
| `border/default` | `--color-border` | `#272733` | Viền mảnh `1px` & viền đứt nét cho khung chờ/ghế trống |
| `accent/primary` | `--color-accent` | `#7B8CFF` | Màu nhấn chính duy nhất cho CTA & mục đang chọn |
| `status/success` | `--color-success` | `#34D399` | Chữ/chấm trạng thái Mở, Online, Đã thanh toán |
| `status/danger` | `--color-danger` | `#F87171` | Chữ/viền nhẹ cho Phòng đầy, Báo cáo, Ngắt kết nối |
| `text/primary` / `secondary` | `--color-text-primary` / `secondary` | `#F4F4F6` / `#8E92A4` | Chữ chính và chữ phụ (`Be Vietnam Pro`) |

### 1.2. 3 Nguyên tắc kiến trúc giao diện
1. **Tách biệt Desktop (`1440px`) và Mobile/PWA (`390px`):** Desktop dùng thanh `IconRail` trái (`68px`) + Topbar gọn + Panel phải linh hoạt; Mobile dùng thanh điều hướng đáy `Bottom Nav` (vùng chạm `>= 44×44px`) và mặc định bật chế độ đồ họa thấp (`FR-M2-05`).
2. **Dành trọn khung giữa cho không gian 3D:** Màn hình Phòng 3D (`/room/:cafeId`) và Dựng tiệm 3D (`/owner/builder/:cafeId`) giữ vùng trung tâm hoàn toàn trống cho Canvas Three.js/R3F, chỉ đặt các nút tiện ích tối giản (thoát chế độ, đồ họa, chat, tương tác máy) ở viền ngoài.
3. **Tách bạch 3 thực thể nghiệp vụ (`Order ≠ Entitlement ≠ Seat Occupancy`):** UI chỉ mở Máy tính ảo khi Backend/Game Service xác nhận có quyền còn hiệu lực và tự đóng ngay khi quyền hết hạn.

---

## 2. Sơ Đồ Luồng Màn Hình (User Flow)

```mermaid
flowchart LR
    Auth["Đăng nhập / Đăng ký"] --> Explore["Khám phá tiệm Net"]
    Explore --> Avatar["Avatar & Hồ sơ"]
    Explore --> Social["Bạn bè & Báo cáo"]
    Explore --> Pay["Thanh toán PayOS"]
    Explore --> Room3D["Chế độ Phòng 3D"]
    Room3D --> VPC["Máy tính ảo (Mini-game / Trợ lý AI)"]
    Auth --> Owner["Quản lý Chủ tiệm"]
    Owner --> Builder["Dựng tiệm 3D"]
    Auth --> Admin["Cổng Quản trị Admin"]
```

---

## 3. Sitemap & Phân Quyền Định Tuyến (Route Map)

| Đường dẫn (Route) | Layout | Quyền truy cập | Module phụ trách | Yêu cầu SRS |
| :--- | :--- | :--- | :---: | :--- |
| `/` và `/explore` | `MainLayout` | Public / All | **Mod 3** | `FR-M3-02` |
| `/avatar`, `/profile` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 3 + Mod 4** | `FR-M3-01`, `FR-M4-01` |
| `/social` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 3** | `FR-M3-05`, `FR-M3-06` |
| `/room/:cafeId` | `RoomLayout` *(100dvh)* | `PLAYER`, `OWNER`, `ADMIN` | **Mod 2 + Mod 1 + Mod 3 + Mod 5 + Mod 6** | `FR-M1-01..05`, `FR-M2-01..05`, `FR-M3-03..05`, `FR-M6-01..05` |
| `/payments` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 5** | `FR-M5-01..05` |
| `/ai-assistant` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 6** | `FR-M6-01..05` |
| `/owner`, `/owner/*` | `OwnerLayout` | `OWNER`, `ADMIN` | **Mod 3** | `FR-M3-07..09` |
| `/owner/builder/:cafeId` | `RoomLayout` *(100dvh)* | `OWNER`, `ADMIN` | **Mod 2** | `FR-M2-03..04` |
| `/admin`, `/admin/*` | `AdminLayout` | `ADMIN` | **Mod 4 + Mod 5** | `FR-M4-02..05`, `FR-M5-05` |
| `/login`, `/register` | `AuthLayout` | Public | **Mod 4** | `FR-M4-01` |
| `/403`, `*` (404) | `MainLayout` | All | **Shared UI** | `NFR-08` |

---

## 4. Danh Mục Giao Diện Tách Riêng Desktop & Mobile/PWA

### 4.1. Trang `01 - Desktop (1440px)` — 10 Màn Hình

#### Nhóm A — 6 Màn hình chi tiết thuộc MOD-3 (Lê Lý Phúc An)

| Mã Frame | Route | Mô tả bố cục & Thành phần chính |
| :--- | :--- | :--- |
| `D01_Kham_Pha_Tiem` | `/`, `/explore` | `IconRail` trái, Topbar tìm kiếm & chọn đồ họa, dải thống kê ngắn (*Đang mở / Online / Ghế trống*), lưới thẻ tiệm (Mở / Đầy / Tạm đóng), cột phải hiển thị *Gói đang dùng* & *Bạn bè online*. |
| `D02_Chon_Avatar_Ho_So` | `/avatar`, `/profile` | Chia 2 cột: **Trái là khung chọn ảnh làm Avatar hồ sơ** (ảnh đại diện hiện tại, nút *Tải ảnh lên / Xóa ảnh*, lưới 6 ảnh mẫu chọn nhanh, Tên hiển thị, Email); **Phải là khung xem trước nhân vật 3D trống** + 4 mẫu nhân vật chọn nhanh. |
| `D03_Phong_3D_Che_Do_Tuong_Tac` | `/room/:cafeId` | **Khung trống lớn ở giữa dành riêng cho không gian 3D đi quanh phòng & tương tác máy**; xung quanh chỉ đặt các tiện ích gọn: thanh trên (*Thoát phòng*, tên tiệm, số người, *Đồ họa*, *Trò chuyện*), khung Chat gọn bên phải, thanh tương tác dưới đáy (*Đồ ăn/uống*, *Mở máy tính ảo*, *Đứng dậy*, *Báo cáo*). |
| `D04_May_Tinh_Ao` | Overlay trong `/room/:cafeId` | Cửa sổ phủ trên phòng 3D: thanh tiêu đề số máy & thời gian còn lại + nút *Gia hạn* / *Đóng*, 2 tab **Mini-game 2D (2048)** và **khung trống đặt tên cho Trợ lý AI & Giọng đọc (Mod 6)**. |
| `D05_Ban_Be_Bao_Cao` | `/social` | Cột giữa gồm tab *Bạn bè / Lời mời / Lịch sử ngồi máy*; cột phải là form *Báo cáo vi phạm* tối giản. |
| `D06_Quan_Ly_Chu_Tiem` | `/owner/*` | Phong cách Gaming Café tối giản: `IconRail`, Topbar tìm máy, dải trạng thái (*Online / Trống / Đang ngồi / Ngắt kết nối*), nút *Dựng tiệm 3D +*, lưới **8 thẻ `PC 1..PC 8`** (nét liền cho máy có khách, **viền đứt nét cho máy trống**), biểu đồ sóng lượt khách & doanh thu, panel phải quản lý *Gói thuê* & *Kho đồ*. |

#### Nhóm B — 4 Khung trống đặt chỗ cho các Module khác / Giai đoạn sau

| Mã Frame | Route | Module gắn vào | Mục đích khung đặt chỗ |
| :--- | :--- | :---: | :--- |
| `D07_Dang_Nhap_Dang_Ky` | `/login`, `/register` | Mod 4 | Khung form Đăng nhập / Đăng ký tối giản. |
| `D08_Thanh_Toan_PayOS` | `/payments` | Mod 5 | Chia 2 khung trống: *Chọn gói & Mã QR PayOS* và *Lịch sử hóa đơn & Gói hiện tại*. |
| `D09_Dung_Tiem_3D_Builder` | `/owner/builder/:cafeId` | Mod 2 | Thanh công cụ gọn trên cùng (*Thoát / Đặt / Xoay 90° / Xóa / Lưu nháp / Xuất bản*) + khung trái *Kho vật phẩm* + **khung trống 3D lớn ở giữa**. |
| `D10_Quan_Tri_Admin` | `/admin/*` | Mod 4 + Mod 5 | `IconRail` + Sidebar danh mục quản trị + 2 khung trống đặt chỗ cho *Kiểm duyệt (Mod 4)* và *Đối soát PayOS & Sức khỏe dịch vụ (Mod 5)*. |

### 4.2. Trang `02 - Mobile PWA (390px)` — 6 Màn Hình Tách Riêng

| Mã Frame | Route | Mô tả tối ưu Mobile / PWA (`390×844`) |
| :--- | :--- | :--- |
| `M01_Kham_Pha_Mobile` | `/` | Header gọn có nhãn `Đồ họa: Thấp`, tìm kiếm, danh sách tiệm 1 cột và thanh điều hướng đáy `Bottom Nav` (`>= 44px`). |
| `M02_Chon_Avatar_Mobile` | `/avatar` | Xếp dọc gọn: trên là **khung chọn ảnh đại diện** (*Tải ảnh lên*, *Xóa ảnh*, 4 ảnh mẫu); dưới là khung xem trước nhân vật 3D & 4 mẫu chọn. |
| `M03_Phong_3D_Mobile` | `/room/:cafeId` | **Khung không gian 3D trống toàn màn hình**, thanh trên gọn (*Thoát / tên tiệm / 42/100 / Chat*), Joystick điều hướng góc dưới trái và nút cảm ứng *Mở máy tính ảo* / *Ngồi-Đứng* góc dưới phải. |
| `M04_May_Tinh_Ao_Mobile` | Overlay | Chuyển tab *Mini-game 2D (2048)* và *Khung trống Trợ lý AI (Mod 6)* kèm 2 nút *Gia hạn giờ* / *Đóng máy ảo*. |
| `M05_Ban_Be_Bao_Cao_Mobile` | `/social` | Chuyển tab *Bạn bè / Lịch sử / Báo cáo* gọn trên 1 cột + form gửi báo cáo nhanh. |
| `M06_Chu_Tiem_Mobile` | `/owner` | Tóm tắt số máy online, lưới 2×2 thẻ `PC 1..PC 4` (nét liền & viền đứt nét) và danh sách gói thuê máy ảo. |

---

## 5. Điểm Ghép Nối State Dùng Chung & API Gateway (6 Modules)

| Module | Thành viên | Component cắm vào Shell | Zustand Store dùng chung | Tiền tố API Gateway (`:8080`) |
| :--- | :--- | :--- | :--- | :--- |
| **Mod 1** | Nguyễn Hoàng Pha | `RoomChatAndSyncPanel` | `useAuthStore`, `useRoomStore`, `useUiStore` | `/ws`, `/api/game/*` |
| **Mod 2** | Lê Hoàng Anh | `CafeWorld3DCanvas` | `useUiStore.graphicsQuality`, `useRoomStore` | `/api/business/*` |
| **Mod 3** | Lê Lý Phúc An | App Shell, Explore, Avatar, Social, Virtual PC, Owner | `useAuthStore`, `useUiStore`, `useRoomStore` | `/api/business/*` |
| **Mod 4** | Nguyễn Quốc Huy | `AuthAndAdminPortalPage` | `useAuthStore` (`setAuth`, `logout`) | `/api/auth/*`, `/api/admin/*` |
| **Mod 5** | Tô Nguyễn Khải | `PayOsCheckoutModalDemo` | `useAuthStore`, `useRoomStore` (entitlement) | `/api/payments/*`, `/api/admin/*` |
| **Mod 6** | Phan Gia Huy | `VietnameseAiAssistantWidget` | `useAuthStore`, `useRoomStore`, `useUiStore` | `/api/ai/*` |

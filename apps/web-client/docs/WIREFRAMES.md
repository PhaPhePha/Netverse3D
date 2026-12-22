# Đặc Tả Wireframe, Sitemap & Design System — Netverse3D (v1.3)

| Thông tin tài liệu | Chi tiết |
| :--- | :--- |
| **Mã công việc Jira** | `KAN-13` (Thuộc Epic `KAN-6` — **Module 3: Café Business, Discovery, Social & Virtual PC / PWA**) |
| **Người thực hiện** | **Lê Lý Phúc An** (`080206002048`) |
| **Mốc hoàn thành** | Milestone 1 – Sprint 1 (Tuần 1–2) |
| **Tài liệu đối chiếu** | Đề cương đề tài giảng viên, `docs/srs/SRS-v1.md` (`KAN-16`), `packages/contracts/api/rest-api-contract.ts` (`KAN-11`), `apps/web-client/src/modules/mod2-world3d-builder/` (`KAN-12`), `services/payment-nest/src/domain/payment.types.ts` (`KAN-15`), `infra/gateway/nginx.conf` |
| **Link Figma Wireframe** | [Netverse3D - Wireframe v1 (KAN-13)](https://www.figma.com/design/F2SbeOZpxlDWNlNH2VNgRf) *(Tách riêng 3 trang: `01 - Desktop (1440px)`, `02 - Mobile PWA (390px)`, `03 - Flow & Design System`)* |

---

## 1. Hệ Màu Design System & Nguyên Tắc Thiết Kế Tối Giản

Giao diện áp dụng phong cách **Obsidian Indigo** tối giản, tham khảo độ gọn và phân cấp thông tin của các ứng dụng web hiện đại (*Linear / Vercel / Discord*): ít chữ, dùng `tabular-nums` cho số liệu, hạn chế màu sắc thừa để tập trung vào trải nghiệm thực tế và không gây rối mắt khi chuyển sang chế độ 3D.

### 1.1. Bảng màu chuẩn (`Netverse3D Tokens`)

| Token Figma | CSS Variable (Tailwind v4) | Mã màu | Vai trò sử dụng |
| :--- | :--- | :---: | :--- |
| `bg/base` | `--color-bg-base` | `#0E0E11` | Nền chính toàn ứng dụng |
| `bg/surface` | `--color-bg-surface` | `#15151A` | Thẻ nội dung, Sidebar, IconRail, Drawer, Modal |
| `bg/elevated` | `--color-bg-elevated` | `#1D1D25` | Input, nút phụ, nền thẻ trạng thái |
| `bg/header` | `--color-brand` | `#191A24` | Mục đang chọn trên thanh điều hướng, nhãn số máy |
| `border/default` | `--color-border` | `#272733` | Viền mảnh `1px` & viền đứt nét cho khung chờ/ghế trống |
| `accent/primary` | `--color-accent` | `#7B8CFF` | Màu nhấn Indigo duy nhất cho CTA & mục đang chọn |
| `status/success` | `--color-success` | `#34D399` | Chữ/chấm trạng thái Mở, Online, Đã thanh toán |
| `status/warning` | `--color-warning` | `#FBBF24` | Cảnh báo phòng sắp đầy, Reconnecting, Hàng đợi AI |
| `status/danger` | `--color-danger` | `#F87171` | Phòng đầy, Báo cáo vi phạm, Mất kết nối |
| `status/ai` | `--color-mod-ai` | `#A78BFA` | Nhãn khu vực Trợ lý AI & TTS (Mod 6) |
| `text/primary` / `secondary` | `--color-text-primary` / `secondary` | `#F4F4F6` / `#8E92A4` | Chữ chính và chữ phụ (`Be Vietnam Pro`) |

### 1.2. 3 Nguyên tắc kiến trúc giao diện
1. **Tách biệt Desktop (`1440px`) và Mobile/PWA (`390px`):** Desktop dùng thanh `IconRail` trái (`68px`) + Topbar gọn + Panel phải linh hoạt; Mobile dùng thanh điều hướng đáy `Bottom Nav` (vùng chạm `>= 44×44px`) và mặc định bật chế độ đồ họa thấp (`FR-M2-05`).
2. **Chế độ không gian 3D & Toàn màn hình đi dạo:** Màn hình Phòng 3D (`/room/:cafeId`) có 2 chế độ: chế độ tiêu chuẩn (kèm khung Chat phải & thanh đáy) và **Chế độ Toàn màn hình đi dạo (`D03b`, phím `F` / `Esc`)** ẩn toàn bộ thanh viền để dành >95% màn hình cho không gian 3D cùng HUD nổi mảnh ở góc.
3. **Tách bạch 3 thực thể nghiệp vụ (`Order ≠ Entitlement ≠ Seat Occupancy`):** UI chỉ mở Máy tính ảo khi Backend/Game Service xác nhận có quyền còn hiệu lực và tự đóng ngay khi quyền hết hạn.

---

## 2. Sơ Đồ Luồng Màn Hình (System User Flow)

```mermaid
flowchart TD
    Auth["D07: Đăng nhập / Đăng ký (Split-Screen)"]
    Auth -->|PLAYER| Explore["D01: Khám phá tiệm Net"]
    Auth -->|OWNER| Owner["D06: Quản lý Chủ tiệm"]
    Auth -->|ADMIN| Admin["D10: Cổng Quản trị Admin"]

    Explore --> Avatar["D02: Avatar & Hồ sơ"]
    Explore --> Social["D05: Bạn bè & Báo cáo"]
    Explore --> PayOS["D08: Thanh toán PayOS"]
    Explore -->|Vào phòng| Room["D03: Phòng 3D tiêu chuẩn"]

    Room <-->|Phím F / Esc| Walk["D03b: Phòng 3D Toàn màn hình đi dạo"]
    Room -->|Ngồi máy| VPC["D04: Máy tính ảo (Mini-game / AI)"]
    Walk -->|Ngồi máy| VPC
    VPC <-->|Gia hạn / Hết giờ| PayOS

    Owner -->|Mở 3D Builder| Builder["D09: Dựng tiệm 3D"]
    Builder -->|Xuất bản tiệm| Explore
    Admin --> AdminMod["Kiểm duyệt & Đối soát PayOS"]
```

---

## 3. Sitemap & Phân Quyền Định Tuyến (Route Map)

| Đường dẫn (Route) | Layout | Quyền truy cập | Module phụ trách | Yêu cầu SRS |
| :--- | :--- | :--- | :---: | :--- |
| `/` và `/explore` | `MainLayout` | Public / All | **Mod 3** | `FR-M3-02` |
| `/avatar`, `/profile` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 3 + Mod 4** | `FR-M3-01`, `FR-M4-01` |
| `/social` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 3** | `FR-M3-05`, `FR-M3-06` |
| `/room/:cafeId` | `RoomLayout` *(100dvh + Fullscreen)* | `PLAYER`, `OWNER`, `ADMIN` | **Mod 2 + Mod 1 + Mod 3 + Mod 5 + Mod 6** | `FR-M1-01..05`, `FR-M2-01..05`, `FR-M3-03..05`, `FR-M6-01..05` |
| `/payments` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 5** | `FR-M5-01..05` |
| `/ai-assistant` | `MainLayout` | `PLAYER`, `OWNER`, `ADMIN` | **Mod 6** | `FR-M6-01..05` |
| `/owner`, `/owner/*` | `OwnerLayout` | `OWNER`, `ADMIN` | **Mod 3** | `FR-M3-07..09` |
| `/owner/builder/:cafeId` | `RoomLayout` *(100dvh + Fullscreen)* | `OWNER`, `ADMIN` | **Mod 2** | `FR-M2-03..04` |
| `/admin`, `/admin/*` | `AdminLayout` | `ADMIN` | **Mod 4 + Mod 5** | `FR-M4-02..05`, `FR-M5-05` |
| `/login`, `/register` | `AuthLayout` *(Split-Screen)* | Public | **Mod 4** | `FR-M4-01` |
| `/403`, `*` (404) | `MainLayout` | All | **Shared UI** | `NFR-08` |

---

## 4. Danh Mục Giao Diện Tách Riêng Desktop & Mobile/PWA

### 4.1. Trang `01 - Desktop (1440px)` — 11 Màn Hình

#### Nhóm A — 7 Màn hình chi tiết thuộc MOD-3 (Lê Lý Phúc An)

| Mã Frame | Route | Mô tả bố cục & Thành phần chính |
| :--- | :--- | :--- |
| `D01_Kham_Pha_Tiem` | `/`, `/explore` | `IconRail` trái, Topbar có breadcrumb khu vực & nút đồ họa, dải thống kê `tabular-nums`, lưới thẻ tiệm có **thanh tỷ lệ lấp đầy phòng** (Mở / Đầy / Tạm đóng), cột phải hiển thị *Gói đang dùng* & *Bạn bè online*. |
| `D02_Chon_Avatar_Ho_So` | `/avatar`, `/profile` | Chia 2 cột: **Trái là khung chọn ảnh đại diện hồ sơ** (tải ảnh `<= 2MB`, xóa ảnh, lưới 6 ảnh mẫu, Tên & Email); **Phải là khung xem trước nhân vật 3D trống** + 4 mẫu nhân vật chọn nhanh. |
| `D03_Phong_3D_Che_Do_Tuong_Tac` | `/room/:cafeId` | Khung trống lớn ở giữa cho không gian 3D; thanh trên có nút **Thoát phòng**, số người online, **Đồ họa**, **Toàn màn hình** và **Trò chuyện**; cột Chat phải; thanh đáy hiển thị ghế ngồi & nút **Mở máy tính ảo**. |
| `D03b_Phong_3D_Toan_Man_Hinh` | `/room/:cafeId` *(Fullscreen)* | **Khung trống toàn màn hình (>95% viewport) dành riêng cho chế độ đi dạo trong tiệm Net**; chỉ đặt HUD nổi siêu gọn ở góc trên trái (*Thoát toàn màn hình · Tên tiệm · CCU*) và thanh phím tắt đáy (*WASD · E Ngồi máy · Esc Thoát · Chat · Máy tính ảo*). |
| `D04_May_Tinh_Ao` | Overlay trong `/room/:cafeId` | Cửa sổ phủ trên phòng 3D: thanh tiêu đề số máy & thời gian còn lại + nút *Gia hạn* / *Đóng*, 2 tab **Mini-game 2D (2048)** và **khung đặt chỗ Trợ lý AI & Giọng đọc (Mod 6)**. |
| `D05_Ban_Be_Bao_Cao` | `/social` | Cột trái gồm tab *Bạn bè / Lịch sử ngồi máy*; cột phải là form *Báo cáo vi phạm* tối giản có kiểm tra nhập liệu. |
| `D06_Quan_Ly_Chu_Tiem` | `/owner/*` | Phong cách Gaming Café tối giản: `IconRail` + Sidebar, dải trạng thái + thanh công suất máy, lưới **8 thẻ `PC 1..PC 8`** (viền liền cho máy có khách, **viền đứt nét cho máy trống**, cảnh báo mất kết nối), bảng *Gói thuê máy* và nút *Chỉnh mặt bằng 3D*. |

#### Nhóm B — 4 Màn hình / Khung đặt chỗ cho các Module khác

| Mã Frame | Route | Module gắn vào | Mục đích & Bố cục |
| :--- | :--- | :---: | :--- |
| `D07_Dang_Nhap_Dang_Ky` | `/login`, `/register` | Mod 4 | Bố cục **Split-Screen 2 cột chuyên nghiệp**: cột trái giới thiệu thương hiệu Netverse3D trên nền lưới chấm tối giản, cột phải chứa thanh chuyển *Đăng nhập / Đăng ký* và khung form xác thực. |
| `D08_Thanh_Toan_PayOS` | `/payments` | Mod 5 | Chia 2 khung đặt chỗ: *Chọn gói & Mã QR PayOS* và *Lịch sử hóa đơn & Gói hiện tại*. |
| `D09_Dung_Tiem_3D_Builder` | `/owner/builder/:cafeId` | Mod 2 | Thanh công cụ trên cùng (*Về quản lý / Đặt / Xoay 90° / Xóa / Lưu nháp / Xuất bản*) + cột trái *Kho vật phẩm* + **khung trống 3D lớn ở giữa**. |
| `D10_Quan_Tri_Admin` | `/admin/*` | Mod 4 + Mod 5 | `IconRail` + Sidebar quản trị + 2 khung đặt chỗ cho *Kiểm duyệt & Tài khoản (Mod 4)* và *Đối soát PayOS & Sức khỏe dịch vụ (Mod 5)*. |

### 4.2. Trang `02 - Mobile PWA (390px)` — 6 Màn Hình Tách Riêng

| Mã Frame | Route | Mô tả tối ưu Mobile / PWA (`390×844`) |
| :--- | :--- | :--- |
| `M01_Kham_Pha_Mobile` | `/` | Header gọn có nhãn `Đồ họa: Thấp`, tìm kiếm, thẻ tiệm 1 cột kèm thanh tỷ lệ ghế và thanh điều hướng đáy `Bottom Nav` (`>= 44px`). |
| `M02_Chon_Avatar_Mobile` | `/avatar` | Xếp dọc gọn: trên là **khung chọn ảnh đại diện** (*Tải ảnh lên*, *Xóa ảnh*, 4 ảnh mẫu); dưới là khung xem trước nhân vật 3D & 4 mẫu chọn. |
| `M03_Phong_3D_Mobile` | `/room/:cafeId` | **Khung không gian 3D trống toàn màn hình**, thanh trên gọn (*Thoát / tên tiệm / 42/100 / Chat*), Joystick điều hướng góc dưới trái và nút cảm ứng *Mở máy tính ảo* / *Ngồi-Đứng* góc dưới phải. |
| `M04_May_Tinh_Ao_Mobile` | Overlay | Chuyển tab *Mini-game 2D (2048)* và *Khung trống Trợ lý AI (Mod 6)* kèm 2 nút *Gia hạn giờ* / *Đóng máy ảo*. |
| `M05_Ban_Be_Bao_Cao_Mobile` | `/social` | Chuyển tab *Bạn bè / Lịch sử / Báo cáo* gọn trên 1 cột + form gửi báo cáo nhanh. |
| `M06_Chu_Tiem_Mobile` | `/owner` | Tóm tắt số máy online, lưới 2×2 thẻ `PC 1..PC 4` (nét liền & viền đứt nét) và danh sách gói thuê máy ảo. |

### 4.3. Trang `03 - Flow & Design System` — 2 Bảng Tổng Hợp

| Mã Frame | Nội dung |
| :--- | :--- |
| `DS_01_Tokens_va_Components` | Bảng màu Obsidian Indigo chuẩn, 6 nhóm component mẫu (`Button`, `Badge`, `KpiCard`, `PcStationCard` nét liền & đứt nét, `CafeCard`, `IconRail`, `TopBar`) sắp xếp tách bạch không chồng chữ. |
| `DS_02_So_Do_Luong_He_Thong` | Sơ đồ User Flow có nhánh rẽ rõ ràng giữa 3 vai trò (`Người chơi`, `Chủ tiệm`, `Quản trị viên`) và luồng khép kín `Phòng 3D ↔ Toàn màn hình ↔ Máy tính ảo ↔ PayOS`. |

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

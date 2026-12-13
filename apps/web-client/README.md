# Web, 3D & Mobile PWA Client (React + TypeScript + Three.js/R3F)

- **Cổng mặc định:** `:5173` (tự động proxy `/api` và `/ws` sang API Gateway `:8080`)
- **Công nghệ:** Vite, React 18, TypeScript, Three.js / React Three Fiber (`@react-three/fiber`, `@react-three/drei`), Zustand, `vite-plugin-pwa`

## 1. Ranh giới 6 Thư mục Module (Mỗi thành viên tự chủ giao diện của mình)

| Thư mục trong `src/modules/` | Chủ sở hữu | Nội dung giao diện phụ trách |
| :--- | :--- | :--- |
| `mod1-multiplayer-chat/` | **Nguyễn Hoàng Pha** | WebSocket Client SDK, đồng bộ ghế realtime, khung Chat phòng & cảnh báo phòng đầy/rớt mạng. |
| `mod2-world3d-builder/` | **Lê Hoàng Anh** | Cảnh phòng Net 3D, điều khiển Avatar PC & Mobile Touch Joystick, chế độ đồ họa Thấp/Cao & 3D Café World Builder. |
| `mod3-cafe-social-virtualpc/` | **Lê Lý Phúc An** | Khung Layout/Design System chung, Khám phá tiệm, Chọn Avatar, Bạn bè/Report, Dashboard Chủ tiệm, Máy tính ảo & 01 Mini-game 2D + PWA. |
| `mod4-auth-admin/` | **Nguyễn Quốc Huy** | Trang Đăng ký / Đăng nhập / Hồ sơ & Cổng Quản trị Admin Portal (duyệt tiệm/asset, xử lý vi phạm, Audit Logs). |
| `mod5-payment-ops/` | **Tô Nguyễn Khải** | Modal mua gói & quét mã QR PayOS realtime, Lịch sử hóa đơn/receipts & Tab Đối soát/Health trên Admin. |
| `mod6-ai-assistant/` | **Phan Gia Huy** | Cửa sổ Chat AI Tiếng Việt & Trình phát giọng đọc TTS nhúng trong Máy tính ảo (hiển thị hàng đợi, hủy, timeout). |

## 2. Chỉ tiêu Hiệu năng 3D & Tương thích Bắt buộc
- Đạt **tối thiểu `30 FPS`** trên máy Desktop tham chiếu khi trong phòng có đủ **100 người chơi** (bắt buộc dùng `InstancedMesh` cho bàn ghế/dàn máy lặp lại và giảm chi tiết animation ở xa - LOD).
- Tổng dung lượng model `.glb` + texture tải cho 1 cảnh phòng giữ ở mức **< 15MB**; tất cả asset nặng tải từ MinIO, không nhét trực tiếp vào Git.
- Hỗ trợ trình duyệt Desktop **Chrome / Edge** và trình duyệt di động qua giao diện cảm ứng + **PWA**.

## 3. Chạy Local Development
```powershell
# Từ thư mục gốc Monorepo:
npm install
npm run dev:web
```

# Shared Contracts (`packages/contracts`)

- **Người kiểm soát thay đổi (Gatekeeper):** Nguyễn Hoàng Pha (NT) – `091206012728`

Thư mục này là **"Nguồn sự thật duy nhất" (Single Source of Truth)** kết nối 6 Modules của 6 thành viên. Không ai tự ý đổi tên trường dữ liệu tại đây nếu chưa thống nhất với Nhóm trưởng và các thành viên liên quan.

## Danh mục Hợp đồng Dữ liệu

1. **`layout/layout.schema.json` & `layout/default-cafe-layout.json`:**
   - Quy định chuẩn mặt bằng lưới ô vuông `1m x 1m` của tiệm Net (`gridWidth`, `gridDepth`, `spawnPoint`, danh sách `objects` và `seatId`).
   - Dùng chung cho cả **3D World Builder + Layout Validator (Hoàng Anh)** và **Bộ nạp phòng khóa ghế của Game Service Go (Hoàng Pha)**.
2. **`ws/ws-protocol.ts`:**
   - Định nghĩa cấu trúc chuẩn `JwtClaims` (do `Business Service` của **Quốc Huy** ký phát hành) và toàn bộ gói tin WebSocket hai chiều giữa Trình duyệt và `Game Service (Go)`.
3. **`grpc/netverse_internal.proto`:**
   - Hợp đồng gRPC nội bộ `InternalRoomBridge` để `Game Service (Go)` truy vấn mặt bằng đã publish và kiểm tra nhanh quyền thuê máy ảo (`Entitlement`) còn hạn hay không.

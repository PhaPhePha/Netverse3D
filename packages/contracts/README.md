# Shared Contracts v1 (`packages/contracts`)

- **Mã công việc chốt chuẩn:** `KAN-11` (Milestone 1)
- **Người kiểm soát thay đổi (Gatekeeper):** Nguyễn Hoàng Pha (NT) – `091206012728`
- **Tài liệu Kiến trúc & Quy tắc Nghiệp vụ đi kèm:** [`docs/architecture.md`](../../docs/architecture.md)

Thư mục này là **"Nguồn sự thật duy nhất" (Single Source of Truth)** kết nối **6 Full-Stack Modules** của 6 thành viên. Không thành viên nào tự ý đổi tên trường dữ liệu, tên topic Kafka, cấu trúc JWT hay mã lỗi tại đây nếu chưa thảo luận và được Nhóm trưởng duyệt PR.

> **Lưu ý khi code trong từng Service (Docker Build Context cô lập):**
> - Trên `apps/web-client` (Vite chạy trên máy host): có thể import kiểu dữ liệu trực tiếp hoặc đồng bộ vào `src/`.
> - Trên các container Backend (`game-go`, `*-nest`, `ai-python`): mỗi service có `Dockerfile` với build context riêng (`./services/<ten-service>`), vì vậy **không import đường dẫn tương đối `../../../packages/contracts` bên trong code chạy Docker**, mà ánh xạ đúng tên trường/DTO/proto chuẩn tại đây vào thư mục `contracts/` hoặc `dto/` nội bộ của từng service (như mẫu `services/game-go/internal/contracts/`).

---

## 1. Danh Mục Hợp Đồng Dữ Liệu Đã Khóa (v1.0)

| Tệp hợp đồng | Phạm vi & Module sử dụng | Nội dung khóa chuẩn |
| :--- | :--- | :--- |
| [`layout/layout.schema.json`](./layout/layout.schema.json)<br/>[`layout/layout-types.ts`](./layout/layout-types.ts)<br/>[`layout/default-cafe-layout.json`](./layout/default-cafe-layout.json) | **Mod 1** (Go Room Loader) & **Mod 2** (3D World Builder + Server Validator) | Chuẩn mặt bằng lưới `1m x 1m` (`8x8` → `40x40`), bắt buộc `seatId` (`seat-*`) cho `PC_STATION`, hàm tính xoay `90°/270°` chống đè vật thể và phòng mẫu 12 ghế PC. |
| [`ws/ws-protocol.ts`](./ws/ws-protocol.ts) | **Mod 1** (`game-go` + Chat/Sync UI), **Mod 2** (3D Avatar Sync), **Mod 3** (Virtual PC), **Mod 4** (JWT Issuer) | Cấu trúc `JwtClaims` (`HS256`), hằng số vận hành (`100 CCU`, `20Hz tick`, `60s Redis lock TTL`, `30s reconnect`), toàn bộ gói tin WebSocket 2 chiều. |
| [`grpc/netverse_internal.proto`](./grpc/netverse_internal.proto) | **Mod 1** (`game-go` gRPC Client) ↔ **Mod 2/3/5** (`business-nest:50051` gRPC Server) | Dịch vụ `InternalRoomBridge`: `GetPublishedLayout` (nạp sơ đồ phòng) và `VerifyVirtualPcEntitlement` (xác minh quyền mở Máy tính ảo). |
| [`api/rest-api-contract.ts`](./api/rest-api-contract.ts) | Toàn bộ **6 Modules** (Frontend ↔ Nginx `:8080` ↔ NestJS / Go / FastAPI) | Bảng tiền tố `GATEWAY_ROUTES`, chuẩn `ApiResponse<T>` / `ApiErrorResponse`, DTO dùng chung cho Auth, Khám phá tiệm, Đơn QR PayOS và **4 chỉ số độ trễ AI**. |
| [`events/kafka-events.ts`](./events/kafka-events.ts) | **Mod 1, 2, 4, 5, 6** (Redpanda Event Bus & Redis `:6379`) | 4 Kafka Topics chuẩn (`payment.order.verified`, `rental.entitlement.updated`, `cafe.layout.published`, `system.audit.logged`) và bộ hàm sinh khóa `REDIS_KEYS`. |

---

## 2. Tóm Tắt 4 Quy Tắc Nghiệp Vụ Sống Còn (Bắt Buộc Tuân Thủ)

1. **Tách biệt 3 thực thể (`Order ≠ Entitlement ≠ Seat Occupancy`):**
   - Đơn thanh toán QR PayOS (`payment_orders`), quyền thuê máy ảo còn hạn (`rental_entitlements`) và trạng thái ngồi ghế 3D (`seat_lock:*`) hoàn toàn độc lập.
   - **Không bao giờ** cấp quyền từ URL redirect trình duyệt; chỉ cấp quyền khi `Payment Service` xác thực HMAC-SHA256 từ PayOS Webhook và kiểm tra Idempotency (`orderCode`).
2. **Điều kiện kiểm tra Gói thuê máy ảo (Entitlement theo từng `cafeId`):**
   - Vào phòng, đi lại, chat chữ và ngồi ghế (`OCCUPY_SEAT`): **tự do** (để khách tham quan và ngồi xem bảng giá mua gói).
   - Mở Máy tính ảo chơi Mini-game (`OPEN_VIRTUAL_PC`) và gọi Trợ lý AI/TTS (`/api/ai/*`): **bắt buộc còn hạn Entitlement** tại `cafeId` đó; mua thêm gói khi còn hạn sẽ **cộng dồn `durationMinutes`**.
3. **Khóa ghế Redis & Giữ ghế khi Reconnect:**
   - Khóa ghế bằng `SET seat_lock:{cafeId}:{seatId} {userId} NX EX 60` (gia hạn mỗi `20s`).
   - Rớt mạng đột ngột được giữ ghế trong **`30 giây`** (`RECONNECT_GRACE_SEC = 30`); quá `30 giây` tự động thu hồi khóa ghế và phát `SEAT_UPDATED (userId: null)`.
4. **Cô lập Tải 100 CCU & Hàng đợi AI:**
   - Phòng giới hạn cứng `100 CCU`, server broadcast `STATE_TICK` ở `20 Hz`.
   - Mọi tác vụ AI/TTS chạy bất đồng bộ qua hàng đợi Python (`concurrency = 2`, `timeout = 30s`, `dailyQuota = 20`), trả đủ 4 chỉ số: `queueDelayMs`, `ttftMs`, `totalAnswerMs`, `ttsGenerationMs`.

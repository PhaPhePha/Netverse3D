# Bộ Kịch Bản Kiểm Thử (Test Cases) Milestone 2 – Review 1

| Thông tin tài liệu | Chi tiết |
| :--- | :--- |
| **Mã công việc Jira** | `KAN-22` (Epic `KAN-9` – Module 6: AI/TTS & System QA) |
| **Mốc nghiệm thu** | **Milestone 2 (Sprint 2 – Tuần 3–4, Đợt Review 1)** |
| **Tiêu chí qua cổng (Gate DoD)** | Người dùng đăng ký/đăng nhập trên UI, tạo/chọn avatar, xem danh sách tiệm còn chỗ, bấm vào phòng 3D tải đúng asset từ MinIO và thấy nhiều người cùng di chuyển thời gian thực; đồng thời AI Service chạy ổn định trong Docker có hàng đợi giới hạn concurrency. |
| **Người biên soạn (QA Lead)** | Phan Gia Huy (`051206009318`) |
| **Tài liệu tham chiếu** | [SRS v1.0](../srs/SRS-v1.md), [architecture.md](../architecture.md), [rest-api-contract.ts](../../packages/contracts/api/rest-api-contract.ts), [ws-protocol.ts](../../packages/contracts/ws/ws-protocol.ts) |

---

## 1. Tổng Hợp Phạm Vi Bao Phủ (`40 Test Cases`)

| Nhóm kiểm thử | Tiền tố mã | Số lượng | Tự động hóa | Phụ trách chính |
| :--- | :--- | :---: | :---: | :--- |
| **1. Auth, JWT HS256 & RBAC** | `TC-M2-AUTH-*` | `10` | Thủ công / API (`curl`/Postman) | Mod 4 – Nguyễn Quốc Huy |
| **2. Phòng 3D Multiplayer & WebSocket Sync** | `TC-M2-ROOM-*` | `10` | `go test` + WS Client / Bot | Mod 1 – Nguyễn Hoàng Pha |
| **3. Avatar, Khám phá Tiệm & Cảnh 3D MinIO** | `TC-M2-CAFE-*` | `6` | E2E Browser + Jest | Mod 2 (Hoàng Anh) & Mod 3 (Phúc An) |
| **4. API Gateway, Redpanda/Kafka & PayOS Sandbox** | `TC-M2-GW-*` | `4` | `verify-infra.ps1` + Postman | Mod 5 – Tô Nguyễn Khải |
| **5. AI Service Docker, Hàng đợi Queue & Concurrency** | `TC-M2-AI-*` | `10` | `unittest` (`test_ai_service.py`) + Docker | Mod 6 – Phan Gia Huy |
| **Tổng cộng** | — | **`40`** | — | **Cả 6 thành viên** |

---

## 2. Điều Kiện Tiên Quyết & Môi Trường Kiểm Thử

1. Sao chép `.env.example` → `.env` tại thư mục gốc (không commit `.env` lên Git) và giữ đồng bộ `JWT_SECRET` giữa 5 services.
2. Khởi chạy hạ tầng nền:
   ```powershell
   docker compose up -d
   npm run infra:verify
   ```
3. Khởi chạy toàn bộ 5 backend services (sau khi các nhánh M2 merge vào `develop`):
   ```powershell
   docker compose --profile services up -d --build
   ```
4. Khởi chạy Frontend Dev Server (`http://localhost:5173`): `npm run dev:web`.
5. Chuẩn bị `3` tài khoản kiểm thử theo vai trò: `PLAYER` (`player_m2`), `OWNER` (`owner_m2`), `ADMIN` (`admin_m2`).
6. Mọi REST request đi qua **API Gateway** `http://localhost:8080`, WebSocket kết nối qua `ws://localhost:8080/ws?token=<JWT>`.

---

## 3. Danh Sách Kịch Bản Kiểm Thử Chi Tiết

### 3.1. Nhóm 1 – Auth, JWT HS256 & RBAC (`TC-M2-AUTH-01` .. `TC-M2-AUTH-10`)

| Mã TC | Tên kịch bản | FR / NFR | Mức độ | Tiền điều kiện & Bước thực hiện | Đầu vào / Payload mẫu | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `TC-M2-AUTH-01` | Đăng ký tài khoản `PLAYER` mới | `FR-M4-01` | `P0` | Gửi `POST /api/auth/register` với thông tin chưa tồn tại. | `{"username":"player_m2","email":"player_m2@test.local","password":"Password@123"}` | HTTP `201`, envelope `success: true`, mật khẩu được băm trong `business.users`, role mặc định `PLAYER`. | Pending M2 |
| `TC-M2-AUTH-02` | Từ chối đăng ký trùng email/username | `FR-M4-01` | `P1` | Tài khoản `player_m2` đã tồn tại; gọi lại `POST /api/auth/register`. | Trùng `email` hoặc `username` của `TC-M2-AUTH-01` | HTTP `409`, `success: false`, `error.code: "CONFLICT_DUPLICATE"`. | Pending M2 |
| `TC-M2-AUTH-03` | Từ chối đăng ký sai định dạng dữ liệu | `FR-M4-01` | `P1` | Gửi `POST /api/auth/register` với email sai hoặc mật khẩu quá ngắn. | `{"username":"a","email":"bad-email","password":"123"}` | HTTP `400`/`422`, `error.code: "VALIDATION_ERROR"`, có `error.details`. | Pending M2 |
| `TC-M2-AUTH-04` | Đăng nhập thành công trả JWT `HS256` | `FR-M4-01` | `P0` | Gửi `POST /api/auth/login` với tài khoản hợp lệ. | `{"email":"player_m2@test.local","password":"Password@123"}` | HTTP `200`, trả `AuthTokensDto` (`accessToken`, `refreshToken`, `expiresInSec`, `user.role`). Claims JWT có `sub`, `username`, `role`, `iat`, `exp`. | Pending M2 |
| `TC-M2-AUTH-05` | Đăng nhập sai mật khẩu | `FR-M4-01` | `P0` | Gửi `POST /api/auth/login` với mật khẩu sai. | `{"email":"player_m2@test.local","password":"WrongPassword"}` | HTTP `401`, `error.code: "UNAUTHORIZED"`, không rò rỉ tài khoản tồn tại hay chưa. | Pending M2 |
| `TC-M2-AUTH-06` | `GET /api/auth/me` với token hợp lệ / thiếu / sai / hết hạn | `FR-M4-01`, `NFR-07` | `P0` | Gọi `GET /api/auth/me` lần lượt với: (a) Bearer JWT hợp lệ, (b) không header, (c) sai chữ ký, (d) hết hạn. | Header `Authorization: Bearer <token>` | (a) HTTP `200` trả đúng `claims`; (b)(c)(d) HTTP `401`, `error.code: "UNAUTHORIZED"`. | Pending M2 |
| `TC-M2-AUTH-07` | Làm mới token (`Refresh`) & Đăng xuất thu hồi | `FR-M4-01` | `P1` | Gọi `POST /api/auth/refresh` bằng `refreshToken`, sau đó đăng xuất và thử refresh lại. | `{"refreshToken":"<token>"}` | Lần đầu HTTP `200` cấp cặp token mới; sau khi logout refresh lại nhận HTTP `401` (`UNAUTHORIZED`). | Pending M2 |
| `TC-M2-AUTH-08` | Chặn RBAC `PLAYER` truy cập route `OWNER`/`ADMIN` | `FR-M4-02`, `NFR-07` | `P0` | Dùng token `PLAYER` gọi `GET /api/auth/rbac-check` (và route Admin nếu có). | Header `Authorization: Bearer <player_jwt>` | HTTP `403`, `error.code: "FORBIDDEN_ROLE"`. Token `OWNER`/`ADMIN` nhận HTTP `200`. | Pending M2 |
| `TC-M2-AUTH-09` | Cập nhật thông tin hồ sơ cá nhân | `FR-M4-01` | `P2` | Đăng nhập `PLAYER`, mở trang Hồ sơ và cập nhật tên hiển thị. | Form cập nhật hồ sơ hợp lệ | Lưu thành công, tải lại trang giữ nguyên dữ liệu mới. | Pending M2 |
| `TC-M2-AUTH-10` | Nginx Rate Limit chống brute-force `/api/auth/*` | `NFR-07` | `P1` | Bắn liên tiếp `> 15` request `POST /api/auth/login` trong 1 giây qua `:8080`. | Loop curl/`k6` (`5 req/s`, `burst 10`) | Các request vượt ngưỡng bị Gateway chặn với HTTP `429`, `error.code: "RATE_LIMITED"`. | Pending M2 |

### 3.2. Nhóm 2 – Phòng 3D Multiplayer & WebSocket Sync (`TC-M2-ROOM-01` .. `TC-M2-ROOM-10`)

| Mã TC | Tên kịch bản | FR / NFR | Mức độ | Tiền điều kiện & Bước thực hiện | Đầu vào / Payload mẫu | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `TC-M2-ROOM-01` | Kiểm tra `GET /api/game/health` qua Gateway | `FR-M1-01` | `P0` | Game Service đang chạy. | `GET /api/game/health` | HTTP `200`, JSON chứa `status: "ok"`, `service: "game-service-go"`, `maxRoomCCU: 100`. | Pending M2 |
| `TC-M2-ROOM-02` | Bắt tay `/ws?token=JWT` hợp lệ | `FR-M1-01` | `P0` | Mở WebSocket tới `ws://localhost:8080/ws?token=<valid_jwt>`. | JWT HS256 hợp lệ | Nâng cấp kết nối `101 Switching Protocols` thành công. | Pending M2 |
| `TC-M2-ROOM-03` | Từ chối `/ws` khi thiếu / sai / hết hạn JWT | `FR-M1-01`, `NFR-07` | `P0` | Mở `/ws` không truyền token hoặc truyền token sai chữ ký. | `/ws` hoặc `/ws?token=invalid` | Kết nối bị từ chối HTTP `401` (`UNAUTHORIZED`), không được vào phòng. | Pending M2 |
| `TC-M2-ROOM-04` | `JOIN_ROOM` trả `ROOM_JOINED` và broadcast `PLAYER_JOINED` | `FR-M1-01` | `P0` | Client A & B cùng gửi `JOIN_ROOM` vào `cafe-demo`. | `{"type":"JOIN_ROOM","payload":{"cafeId":"cafe-demo"}}` | Cả hai nhận `ROOM_JOINED` (`maxCapacity: 100`, `players`, `seatOwners`); A nhận `PLAYER_JOINED` của B. | Pending M2 |
| `TC-M2-ROOM-05` | Từ chối gói tin WS sai định dạng | `FR-M1-01` | `P1` | Client đã kết nối gửi JSON lỗi hoặc thiếu `cafeId`. | `{"type":"JOIN_ROOM","payload":{}}` hoặc `{bad json` | Server không sập; trả `WS_ERROR` với `code: "INVALID_PAYLOAD"`. | Pending M2 |
| `TC-M2-ROOM-06` | Giới hạn phòng `100 CCU` — người thứ `101` nhận `ROOM_FULL` | `FR-M1-01`, `NFR-01` | `P0` | `100` client/bot đã `JOIN_ROOM` vào `cafe-demo`; kết nối thứ `101` gửi `JOIN_ROOM`. | `101` JWT `sub` khác nhau | Đúng `100` người ở trong phòng; người thứ `101` nhận `WS_ERROR` với `code: "ROOM_FULL"`. | Pending M2 |
| `TC-M2-ROOM-07` | Đồng bộ `MOVE` → `STATE_TICK` (`20 Hz`) giữa nhiều client | `FR-M1-02`, `NFR-01` | `P0` | Client A gửi `MOVE` (`10 Hz`); Client B quan sát gói `STATE_TICK`. | `{"type":"MOVE","payload":{"x":3.5,"y":0,"z":4.2,"rotY":1.57,"sentAt":1735000000000}}` | Client B nhận `STATE_TICK` có `tickSeq` tăng dần và tọa độ `(3.5, 0, 4.2)` mới nhất của A. | Pending M2 |
| `TC-M2-ROOM-08` | `LEAVE_ROOM` / ngắt kết nối broadcast `PLAYER_LEFT` | `FR-M1-01` | `P0` | Client B gửi `LEAVE_ROOM` hoặc đóng tab trình duyệt. | `{"type":"LEAVE_ROOM","payload":{}}` | Client A nhận `PLAYER_LEFT` (`userId` của B); tổng số online giảm đi `1`. | Pending M2 |
| `TC-M2-ROOM-09` | `PING` / `PONG` đo độ trễ RTT | `FR-M1-02` | `P2` | Client gửi `PING` kèm timestamp. | `{"type":"PING","payload":{"clientTime":1735000000100}}` | Server trả `PONG` giữ nguyên `clientTime` và kèm `serverTime`. | Pending M2 |
| `TC-M2-ROOM-10` | Nạp Layout JSON mẫu & reconnect cùng `userId` idempotent | `FR-M1-01` | `P1` | Phòng mới nạp `default-cafe-layout.json`; Client A ngắt kết nối rồi `JOIN_ROOM` lại trong thời gian chờ. | `JOIN_ROOM` cùng `sub` | `layoutVersion >= 1`; không nhân đôi avatar A trong danh sách `players`. | Pending M2 |

### 3.3. Nhóm 3 – Avatar, Khám phá Tiệm & Cảnh 3D MinIO (`TC-M2-CAFE-01` .. `TC-M2-CAFE-06`)

| Mã TC | Tên kịch bản | FR / NFR | Mức độ | Tiền điều kiện & Bước thực hiện | Đầu vào / Payload mẫu | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `TC-M2-CAFE-01` | Lấy danh sách preset avatar & cập nhật avatar người dùng | `FR-M3-01` | `P0` | Gọi `GET /api/business/avatars/presets`, chọn 1 preset rồi gọi `PATCH /api/business/avatars/me`. | `{"avatarId":"<valid_preset_id>"}` | HTTP `200`; gọi `GET /api/business/avatars/me` trả đúng `avatarId` đã lưu; mã sai trả `400 VALIDATION_ERROR`. | Pending M2 |
| `TC-M2-CAFE-02` | Chủ tiệm CRUD hồ sơ tiệm & chặn sửa tiệm người khác | `FR-M3-07`, `FR-M4-02` | `P0` | `OWNER` tạo tiệm (`POST /api/business/cafes`), cập nhật (`PATCH`); `OWNER` thứ 2 thử sửa/xóa. | `{"name":"Cyber Demo M2","description":"Phòng test M2"}` | Tạo trả HTTP `201` (`PENDING_APPROVAL`); `OWNER` khác bị chặn HTTP `403` (`NOT_OWNED_RESOURCE`). | Pending M2 |
| `TC-M2-CAFE-03` | Trang Khám phá hiển thị số người online từ Redis | `FR-M3-02` | `P0` | Có tiệm `PUBLISHED` và ít nhất 1 user đang vào phòng trên Game Service. | `GET /api/business/cafes` | Trả danh sách kèm `onlinePlayers`, `maxCapacity` (`100`) khớp trạng thái Redis. | Pending M2 |
| `TC-M2-CAFE-04` | Cảnh 3D tải mô hình `.glb` từ MinIO `netverse-assets` | `FR-M2-01` | `P0` | MinIO chạy và có asset `.glb` trong `netverse-assets`; vào phòng 3D từ trang Khám phá. | URL `/cafes/<cafeId>/room` | Hiển thị đúng sàn, tường, lối vào, bàn ghế PC theo `default-cafe-layout.json`; DevTools Network `200` khi tải `.glb`. | Pending M2 |
| `TC-M2-CAFE-05` | Điều khiển Avatar (WASD/chuột Desktop & Mobile Joystick) + Va chạm | `FR-M2-02` | `P1` | Di chuyển nhân vật hướng vào tường/trạm máy trên Desktop và viewport Mobile. | Phím `W/A/S/D`, kéo chuột, Virtual Joystick | Chuyển động mượt, không xuyên tường/vật cản, camera không xuyên tường. | Pending M2 |
| `TC-M2-CAFE-06` | Luồng E2E Gate DoD M2 trên 2 trình duyệt đồng thời | `FR-M1-01..02`, `FR-M2-01`, `FR-M3-01..02`, `FR-M4-01` | `P0` | Tab 1 (`player_a`) và Tab 2 (`player_b`) đăng ký → chọn avatar → Khám phá → vào cùng phòng 3D và di chuyển. | Hai phiên đăng nhập độc lập | Cả 2 thấy avatar nhau di chuyển theo thời gian thực không lỗi console nghiêm trọng. | Pending M2 |

### 3.4. Nhóm 4 – API Gateway, Redpanda/Kafka & PayOS Sandbox (`TC-M2-GW-01` .. `TC-M2-GW-04`)

| Mã TC | Tên kịch bản | FR / NFR | Mức độ | Tiền điều kiện & Bước thực hiện | Đầu vào / Payload mẫu | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `TC-M2-GW-01` | API Gateway `/health` & định tuyến 5 services | `NFR-03`, `NFR-07` | `P0` | Gọi `GET /health` và `/api/*/health` qua `:8080`. | `http://localhost:8080/health` | HTTP `200`, JSON `status: "ok"` liệt kê đúng routes `/ws`, `/api/game/`, `/api/auth/`, `/api/business/`, `/api/payments/`, `/api/admin/`, `/api/ai/`. | Pending M2 |
| `TC-M2-GW-02` | CORS Preflight & JSON Error Envelope thống nhất | `NFR-07` | `P1` | Gửi `OPTIONS /api/payments/health` và request tới upstream đang tắt. | Method `OPTIONS` / `GET` | Preflight trả HTTP `204` có `Access-Control-Allow-Origin`; lỗi `429`/`502`/`504` trả JSON sạch (không HTML thô). | Pending M2 |
| `TC-M2-GW-03` | Redpanda/Kafka healthy & đủ `4` topics chuẩn | `NFR-07` | `P0` | Chạy `npm run infra:verify`. | Script `infra/scripts/verify-infra.ps1` | `Healthy: true`; tồn tại đủ `payment.order.verified`, `rental.entitlement.updated`, `cafe.layout.published`, `system.audit.logged`. | Pending M2 |
| `TC-M2-GW-04` | Tạo đơn thanh toán PayOS Sandbox trả `qrCode` & `checkoutUrl` | `FR-M5-01` | `P0` | Gửi `POST /api/payments/orders` với `cafeId` và `packageId` mẫu. | `{"cafeId":"<uuid>","packageId":"<uuid>"}` | HTTP `201`, lưu `payment.payment_orders` trạng thái `PENDING` kèm `orderCode`, `qrCode`, `checkoutUrl`, `expiresAt`. | Pending M2 |

### 3.5. Nhóm 5 – AI Service Docker, Hàng đợi Queue & Concurrency (`TC-M2-AI-01` .. `TC-M2-AI-10`)

| Mã TC | Tên kịch bản | FR / NFR | Mức độ | Tiền điều kiện & Bước thực hiện | Đầu vào / Payload mẫu | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :---: |
| `TC-M2-AI-01` | Đóng gói Docker image `ai-service` & chạy container healthy (`< 512 MB`) | `NFR-07`, `NFR-08` | `P0` | Chạy `docker compose --profile services up -d --build ai-service` và `docker stats --no-stream netverse-ai-python`. | `Dockerfile` non-root + `.dockerignore` loại `.venv` | Build xanh, container đạt `healthy`, RAM `< 512 MB`. | Pass (Docker live: `healthy`, non-root `appuser`, `46.94 MiB / 512 MiB`, Redis connected) |
| `TC-M2-AI-02` | `GET /health` (flat JSON) & `GET /status` (`ApiSuccessResponse`) | `FR-M6-03` | `P0` | Gọi `GET /health` và `GET /status` trực tiếp hoặc qua `/api/ai/*`. | Không cần token | `/health` trả `status: "ok"`, `service: "ai-service-python"`; `/status` trả `success: true`, `maxConcurrentJobs`, `availableSlots`, `queueBackend`. | Automated Pass (`test_health_and_status`) |
| `TC-M2-AI-03` | Xác thực JWT `HS256` trên mọi endpoint nghiệp vụ AI | `FR-M6-01`, `NFR-07` | `P0` | Gọi `POST /chat` không token, sai chữ ký và token hết hạn. | `{"cafeId":"cafe-1","seatId":"seat-01","prompt":"Xin chào"}` | Đều trả HTTP `401`, `error.code: "UNAUTHORIZED"`. Token hợp lệ trả `200`. | Automated Pass (`test_jwt_authentication`) |
| `TC-M2-AI-04` | Validate prompt & chấp nhận cả `camelCase` và `snake_case` | `FR-M6-01` | `P1` | Gửi payload `snake_case` hợp lệ, prompt toàn khoảng trắng và prompt `1001` ký tự. | `prompt: "   "`, `prompt: "a"*1001` | Payload hợp lệ trả `200`; prompt rỗng/quá dài trả `422`, `error.code: "VALIDATION_ERROR"`. | Automated Pass (`test_input_validation_and_dual_casing`) |
| `TC-M2-AI-05` | `POST /chat` (sync) trả đủ `4` chỉ số độ trễ NFR | `FR-M6-01`, `FR-M6-05`, `NFR-06` | `P0` | Gửi `POST /chat` với JWT hợp lệ ở chế độ `mock`. | `{"cafeId":"cafe-demo","seatId":"seat-01","prompt":"Gợi ý cấu hình chơi game"}` | HTTP `200`, `status: "COMPLETED"`, có `replyText`, `remainingDailyQuota` và đủ `queueDelayMs`, `ttftMs`, `totalAnswerMs`, `ttsGenerationMs` (`>= 0`). | Automated Pass (`test_sync_chat_returns_four_metrics`) |
| `TC-M2-AI-06` | Giới hạn chặt concurrency (`AI_MAX_CONCURRENT_JOBS=2`) & xếp hàng FIFO | `FR-M6-03`, `NFR-06` | `P0` | Bắn đồng thời `5` request `POST /chat` khi `max_concurrent_jobs=2`. | `5` request async cùng lúc | `peak_active <= 2` trong suốt quá trình chạy; cả `5` hoàn tất `COMPLETED`; các request chờ có `queueDelayMs > 0`. | Automated Pass (`test_strict_concurrency_limit_and_fifo_queue`) |
| `TC-M2-AI-07` | Chặn backpressure khi đầy hàng đợi (`503 AI_QUEUE_FULL`) | `FR-M6-03`, `NFR-06` | `P0` | Đặt `max_concurrent_jobs=1`, `max_queue_size=2`; gửi 1 job active + 2 job chờ + 1 job thứ 4. | `POST /jobs` & `POST /chat` (`asyncMode: true`) | Job 2 & 3 trả `202` kèm `queuePosition` là `1` và `2`; job thứ 4 bị từ chối HTTP `503`, `error.code: "AI_QUEUE_FULL"`. | Automated Pass (`test_backpressure_queue_full`) |
| `TC-M2-AI-08` | Polling `GET /jobs/{jobId}` & kiểm tra quyền sở hữu (`NOT_OWNED_RESOURCE`) | `FR-M6-03`, `NFR-07` | `P1` | Owner tạo job; lần lượt Owner, Player khác và `ADMIN` gọi `GET /jobs/{jobId}`, thêm ID không tồn tại. | `GET /jobs/{jobId}` | Owner & `ADMIN` nhận `200`; Player khác nhận `403 NOT_OWNED_RESOURCE`; ID lạ nhận `404 RESOURCE_NOT_FOUND`. | Automated Pass (`test_job_status_and_ownership`) |
| `TC-M2-AI-09` | Hủy job đang `QUEUED` & `PROCESSING`; chặn hủy job `COMPLETED` | `FR-M6-03` | `P0` | Giữ 1 job ở worker, xếp 2 job chờ; user khác thử hủy; Owner hủy job `QUEUED`, rồi hủy job `PROCESSING`, chờ job 3 hoàn tất rồi thử hủy lại. | `POST /jobs/{jobId}/cancel` | User khác `403`; job `QUEUED`/`PROCESSING` chuyển `CANCELLED` (worker vẫn sống xử lý job 3); hủy job `COMPLETED` trả `409 CONFLICT_DUPLICATE`. | Automated Pass (`test_cancel_queued_processing_and_completed_jobs`) |
| `TC-M2-AI-10` | Timeout (`504 AI_TIMEOUT`) + Đồng bộ Redis & bộ đếm Quota | `FR-M6-03`, `FR-M6-04`, `NFR-06` | `P0` | (a) Giả lập inference vượt `request_timeout_sec`; (b) Kết nối Fake Redis kiểm tra lưu `ai:job:*`, dọn `ai:queue:*`, tăng `ai:quota:{userId}:{YYYY-MM-DD}` và `GET /quota`. | Timeout `0.08s` vs delay `0.4s`; `user_daily_quota=5` | (a) HTTP `504`, `error.code: "AI_TIMEOUT"`, job ở trạng thái `TIMEOUT`; (b) Redis ghi đúng `ai:job:*`, dọn rỗng pending/processing, `/quota` trả `usedToday: 1, remainingDailyQuota: 4`. | Automated Pass (`test_timeout_returns_504`, `test_redis_state_sync_and_quota`) |

> **Lệnh tái lập toàn bộ kiểm thử tự động nhóm AI (`TC-M2-AI-02` .. `TC-M2-AI-10`):**
> ```powershell
> cd services/ai-python
> .venv\Scripts\python -m unittest discover -s tests -v
> ```

---

## 4. Mẫu Ghi Nhận Lỗi & Ký Nghiệm Thu Review 1 (M2)

### 4.1. Bảng Theo Dõi Lỗi Phát Hiện (Defect Log)

| Mã lỗi | Mã TC liên quan | Mức độ (Blocker/Major/Minor) | Mô tả lỗi | Người phụ trách | Trạng thái |
| :--- | :--- | :---: | :--- | :--- | :---: |
| *Trống* | — | — | *Chưa ghi nhận lỗi mở từ suite tự động AI Service.* | — | — |

### 4.2. Biên Bản Ký Nghiệm Thu (Sign-off)

| Vai trò | Thành viên | Phạm vi xác nhận | Trạng thái / Ngày ký |
| :--- | :--- | :--- | :--- |
| QA Lead (Mod 6) | Phan Gia Huy | AI Docker/Queue Tests & Tổng hợp M2 Test Cases | Chờ ghép nhánh `develop` |
| Game Server Lead (Mod 1) | Nguyễn Hoàng Pha | `TC-M2-ROOM-*` (WS & 100 CCU) | Pending |
| 3D World Lead (Mod 2) | Lê Hoàng Anh | `TC-M2-CAFE-04..05` (3D Room & MinIO) | Pending |
| Café/UI Lead (Mod 3) | Lê Lý Phúc An | `TC-M2-CAFE-01..03, 06` (Avatar/Discovery/E2E) | Pending |
| Auth/Admin Lead (Mod 4) | Nguyễn Quốc Huy | `TC-M2-AUTH-*` (JWT HS256 & RBAC) | Pending |
| Payment/Infra Lead (Mod 5) | Tô Nguyễn Khải | `TC-M2-GW-*` (Gateway, Kafka, PayOS Sandbox) | Pending |

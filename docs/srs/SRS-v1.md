# Đặc Tả Yêu Cầu Phần Mềm (SRS) – Netverse3D (v1.0)

| Thông tin tài liệu | Chi tiết |
| :--- | :--- |
| **Tên hệ thống** | **Netverse3D** – Nền tảng tiệm Net 3D đa người chơi tích hợp xây dựng tiệm ảo, tương tác AI tiếng Việt và thanh toán trực tuyến (PayOS) |
| **Phiên bản** | `v1.0` (Khởi tạo Milestone 1 – Sprint 1) |
| **Mã công việc Jira** | `KAN-16` (Epic `KAN-9`) |
| **Người biên soạn & QA Lead** | Phan Gia Huy (`051206009318` – Module 6) cùng sự phối hợp của 5 Chủ sở hữu Module |
| **Kiểm soát hợp đồng kiến trúc** | Nguyễn Hoàng Pha (`091206012728` – Nhóm trưởng, `KAN-11`) |
| **Phạm vi thời gian** | 12 Tuần / 6 Milestones (`M1 → M6`), đóng băng tính năng cuối Tuần 10 |

---

## 1. Giới Thiệu

### 1.1. Mục đích tài liệu
Tài liệu Đặc tả Yêu cầu Phần mềm (`SRS v1.0`) chuẩn hóa các yêu cầu chức năng (`FR`), yêu cầu phi chức năng (`NFR`), ranh giới phạm vi đồ án, giao diện liên dịch vụ và ma trận truy xuất (`RTM`) cho toàn bộ **6 Full-Stack Modules** của nền tảng **Netverse3D**. Tài liệu là cơ sở thống nhất để 6 thành viên lập trình song song không xung đột và nghiệm thu kiểm thử tải ở Tuần 11–12.

### 1.2. Ranh giới Phạm vi Dự án (Scope Boundaries)

| Phân loại | Nội dung cam kết |
| :--- | :--- |
| **TRONG PHẠM VI (BẮT BUỘC LÀM)** | 1. Ứng dụng Web 3D chạy trên trình duyệt Desktop (Chrome/Edge) và giao diện Mobile/PWA có chế độ giảm độ phức tạp đồ họa (`Low/High Quality`).<br/>2. Trình xây dựng tiệm 3D theo ô lưới (`Grid-based World Builder` ô vuông `1m x 1m`, xoay `90°`) dùng kho vật phẩm `.glb` đã duyệt.<br/>3. Đồng bộ đa người chơi tối đa `100 CCU/phòng`, khóa ghế độc quyền Redis, chat chữ trong phòng, kết bạn cơ bản, báo cáo vi phạm, tương tác đồ ăn/uống mẫu.<br/>4. Đúng `01` mini-game 2D tích hợp sẵn trên màn hình Máy tính ảo (ví dụ Caro hoặc 2048).<br/>5. Trợ lý AI Chatbot tiếng Việt + Vietnamese TTS chạy cục bộ, có hàng đợi (Queue), giới hạn đồng thời, timeout/hủy và hạn ngạch (Quota).<br/>6. Thanh toán trực tuyến PayOS xác thực chữ ký HMAC hai chiều + Cổng quản trị Admin + Bộ kiểm thử tải (`Stress Test 100 CCU`) & Hồ sơ chuẩn. |
| **NGOÀI PHẠM VI (TUYỆT ĐỐI KHÔNG LÀM)** | 1. KHÔNG điều khiển máy tính vật lý ngoài đời (Remote Desktop) và KHÔNG stream game PC thương mại (Cloud Gaming).<br/>2. KHÔNG xây dựng sàn giao dịch rút tiền thật (cash-out marketplace) hay ví tiền ảo phức tạp.<br/>3. KHÔNG cho người dùng tải lên file 3D tự do chưa qua kiểm duyệt và KHÔNG tự sinh model 3D bằng AI.<br/>4. KHÔNG tự huấn luyện (pre-train/fine-tune nặng) mô hình ngôn ngữ lớn — chỉ tích hợp, cấu hình và đánh giá mô hình có sẵn.<br/>5. KHÔNG làm Voice Chat thời gian thực, kho nhiều game hay hệ thống điểm danh vọng. |

### 1.3. Thuật ngữ & Khái niệm Cốt lõi
- **CCU (Concurrent Users):** Số kết nối WebSocket đồng thời trong một phòng tiệm Net (`maxCapacity = 100`).
- **Order (`Payment Order`):** Giao dịch thanh toán PayOS (`PENDING`, `PAID`, `CANCELLED`, `EXPIRED`, `FAILED`).
- **Entitlement (`Rental Entitlement`):** Quyền sử dụng Máy tính ảo có thời hạn (`expiresAt`) gắn với cặp `(userId, cafeId)`.
- **Seat Occupancy (`Seat Lock`):** Trạng thái nhân vật 3D đang ngồi trên một ghế cụ thể (`seatId`) được khóa độc quyền trên Redis (`seat_lock:{cafeId}:{seatId}`).
- **NFR 4 chỉ số AI:** `queue_delay_ms`, `ttft_ms` (Time To First Token), `total_answer_ms`, `tts_generation_ms`.

### 1.4. Tài liệu Tham chiếu
1. Kiến trúc Tổng thể & Quy tắc Nghiệp vụ v1 (`docs/architecture.md` – `KAN-11`).
2. Hợp đồng dữ liệu dùng chung (`packages/contracts/` – REST, WebSocket, gRPC, Kafka, Layout JSON Schema v1).
3. Hạ tầng Docker Compose & Nginx API Gateway (`docker-compose.yml`, `infra/gateway/nginx.conf` – `KAN-15`).
4. Bộ Sơ đồ Use Case & UML v1 (`docs/uml/use-case-overview.md`, `docs/uml/mod6-ai-assistant-uml.md` – `KAN-16`).
5. Báo cáo Khả thi & Benchmark Chốt Local LLM + TTS (`docs/benchmarks/ai-tts-benchmark-v1.md` – `KAN-16`).

---

## 2. Mô Tả Tổng Quan Hệ Thống

### 2.1. Kiến trúc 5 Microservices & Phân quyền 6 Full-Stack Modules
Hệ thống triển khai theo mô hình Monorepo gồm `Web/3D Client (React 18 + Three.js/R3F)` đi qua một `API Gateway (Nginx :8080)` duy nhất tới `5 Backend Microservices`:

| Module | Thành viên đứng tên vấn đáp | Backend Service & Cổng | Frontend Module | Phạm vi dữ liệu sở hữu |
| :--- | :--- | :--- | :--- | :--- |
| **Mod 1** | Nguyễn Hoàng Pha (NT) | `services/game-go` (`:4000`) | `mod1-multiplayer-chat/` | Redis: `room:*`, `seat_lock:*`, `presence:*` |
| **Mod 2** | Lê Hoàng Anh | `services/business-nest` (`builder-asset`, `:4001/:50051`) | `mod2-world3d-builder/` | PG `business`: `assets`, `cafe_layouts`; MinIO `netverse-assets` |
| **Mod 3** | Lê Lý Phúc An | `services/business-nest` (`cafe-social-package`, `:4001`) | `mod3-cafe-social-virtualpc/` | PG `business`: `cafes`, `rental_packages`, `inventory_items`, `friendships`, `abuse_reports`, `seat_sessions` |
| **Mod 4** | Nguyễn Quốc Huy | `services/business-nest` (`auth-user`, `:4001`) & `services/admin-nest` (`:4003`) | `mod4-auth-admin/` | PG `business`: `users`, `roles`, `refresh_tokens`; PG `admin`: `moderation_reviews`, `system_configs`, `audit_logs` |
| **Mod 5** | Tô Nguyễn Khải | `services/payment-nest` (`:4002`) & `infra/` | `mod5-payment-ops/` | PG `payment`: `payment_orders`, `webhook_events`, `rental_entitlements`; Redis `entitlement:*` |
| **Mod 6** | Phan Gia Huy | `services/ai-python` (`:4004`) & `tools/stress-test/` | `mod6-ai-assistant/` | Redis `ai:queue:*`, `ai:quota:*`; MinIO `netverse-tts-audio`; log `ai_requests` |

### 2.2. Nhóm Tác nhân (Actors)
1. **Người chơi (`PLAYER`):** Đăng ký/đăng nhập, chọn avatar, khám phá tiệm còn chỗ, vào phòng 3D, di chuyển, ngồi ghế, thanh toán gói thuê PayOS, mở Máy tính ảo (chơi 1 mini-game 2D & chat AI tiếng Việt/TTS), kết bạn và báo cáo vi phạm.
2. **Chủ tiệm Net (`OWNER`):** Tạo/sửa hồ sơ tiệm, thiết kế/lưu nháp/xuất bản mặt bằng 3D theo lưới `90°`, cấu hình gói thuê máy ảo và kho đồ ăn/uống, đóng/mở cửa tiệm và xem thống kê lượt khách/doanh thu.
3. **Quản trị viên (`ADMIN`):** Quản lý tài khoản/RBAC, duyệt tiệm và thư viện asset `.glb`, xử lý báo cáo vi phạm (khóa user/tiệm), cấu hình hạn mức hệ thống, tra cứu Audit Logs, đối soát thanh toán PayOS và giám sát sức khỏe 5 services.
4. **Hệ thống ngoài (`PayOS`, `Host Ollama / Piper TTS`):** Cung cấp cổng tạo QR và Webhook HMAC; cung cấp suy luận Local LLM và tổng hợp giọng nói tiếng Việt cục bộ.

### 2.3. Bảy Nguyên Tắc Kỹ Thuật Bắt Buộc
1. **Tách tuyệt đối 3 thực thể `Order ≠ Entitlement ≠ Seat Occupancy`:** Cấm cấp quyền từ URL redirect trình duyệt (`PAYOS_RETURN_URL`); chỉ cấp khi xác thực HMAC Webhook và kiểm tra Idempotency (`orderCode`).
2. **Khóa chuẩn `Layout JSON Schema v1`:** Dùng chung schema lưới `8..40` ô, tối đa `250` vật thể giữa Builder, Business Validator và Game Service.
3. **Tối ưu đồ họa `>= 30 FPS @ 100 Avatars`:** Dùng `InstancedMesh` cho bàn ghế/dàn PC trùng lặp, Avatar LOD và giới hạn tổng asset 1 phòng `< 15 MB`.
4. **World Builder theo lưới `90°`:** Kiểm tra chống chồng lấn (AABB/grid collision), hợp lệ biên phòng và tồn tại `seatId` duy nhất cho `PC_STATION` ở phía server trước khi Publish.
5. **Cô lập Local AI & TTS:** Chạy trong service riêng (`ai-python`), giới hạn concurrency qua Queue (`1–2` job), có timeout `30s` và hạn ngạch ngày.
6. **Tự chủ Full-Stack theo Module:** Mọi Module tự hoàn thiện từ DB Migration → API → Swagger → UI → Diagram → Test trong cùng Sprint.
7. **Đóng băng tính năng cuối Tuần 10:** Từ Thứ Hai Tuần 11 không thêm tính năng mới, tập trung Stress Test, sửa lỗi và đồng bộ hồ sơ bảo vệ.

---

## 3. Yêu Cầu Chức Năng (`FR`)

### 3.1. Module 1 – Realtime Multiplayer, Seat Lock & Room Chat (`Game Service - Go`)
| Mã FR | Mô tả yêu cầu | Tác nhân | Tiêu chí chấp nhận (Acceptance Criteria) | Mốc |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M1-01` | Kết nối WebSocket `/ws?token=JWT` và vào/rời phòng (`JOIN_ROOM`, `LEAVE_ROOM`) theo `cafeId`. | `PLAYER` | Xác thực JWT `HS256` hợp lệ; nạp layout phòng từ Business gRPC; giới hạn tối đa `100` kết nối/phòng (người thứ `101` nhận `WS_ERROR: ROOM_FULL`). | M2 |
| `FR-M1-02` | Đồng bộ vị trí và góc quay (`MOVE` → `STATE_TICK`). | `PLAYER` | Client gửi `MOVE` tối đa `15 Hz`; server chạy tick loop `20 Hz` (`50 ms/tick`) gom snapshot toàn phòng trong `STATE_TICK`. | M2 |
| `FR-M1-03` | Khóa ghế độc quyền 2 lớp (`OCCUPY_SEAT`, `RELEASE_SEAT`). | `PLAYER` | Dùng `sync.RWMutex` + Redis `SET seat_lock:{cafeId}:{seatId} {userId} NX EX 60`, gia hạn mỗi `20s`; 1 user giữ tối đa 1 ghế; tranh chấp đồng thời chỉ đúng 1 người thắng, còn lại nhận `SEAT_TAKEN`. | M3 |
| `FR-M1-04` | Chat chữ trong phòng (`ROOM_CHAT` → `ROOM_CHAT_BROADCAST`). | `PLAYER` | Độ dài `1..256` ký tự sau trim; tối đa `5` tin nhắn/`10s`/user (vượt ngưỡng trả `WS_ERROR: RATE_LIMITED`). | M3 |
| `FR-M1-05` | Giữ ghế khi rớt mạng tạm thời (`Reconnect 30s`) & kiểm tra quyền mở Máy ảo (`OPEN_VIRTUAL_PC`). | `PLAYER` | Đứt kết nối đột ngột giữ vị trí + ghế trong `30s`, quá `30s` giải phóng khóa; khi mở Máy ảo phải gọi gRPC `VerifyVirtualPcEntitlement`, thiếu quyền trả `ENTITLEMENT_REQUIRED`. | M3–M4 |

### 3.2. Module 2 – 3D Café Engine & World Builder Full-Stack
| Mã FR | Mô tả yêu cầu | Tác nhân | Tiêu chí chấp nhận (Acceptance Criteria) | Mốc |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M2-01` | Dựng không gian tiệm Net 3D từ `Layout JSON v1` và tải asset `.glb` qua MinIO. | `PLAYER` | Render đúng sàn, tường, quầy, bàn PC theo tọa độ lưới và góc xoay; xử lý lỗi tải asset sạch sẽ; giữ `>= 30 FPS` ở 100 avatars nhờ `InstancedMesh` + LOD. | M1–M2 |
| `FR-M2-02` | Điều khiển Avatar 3D đa nền tảng (WASD/chuột Desktop & Virtual Joystick Mobile) kèm va chạm. | `PLAYER` | Nhân vật không đi xuyên tường/vật thể; hỗ trợ nội suy chuyển động mượt cho các avatar khác và hoạt ảnh ngồi ghế/mở máy. | M2–M3 |
| `FR-M2-03` | Công cụ `3D Café World Builder` cho Chủ tiệm. | `OWNER` | Raycasting đặt vật thể theo lưới `1m x 1m`, xoay `0/90/180/270°`, xóa, cảnh báo đè vật thể trực quan trên UI. | M4 |
| `FR-M2-04` | API danh mục Asset & Lưu nháp / Server-side Validate & Publish Layout. | `OWNER` | Server kiểm tra 100% biên lưới, va chạm footprint, `spawnPoint` hợp lệ và tính duy nhất của `seatId`; khi Publish tăng `layoutVersion` và phát Kafka `cafe.layout.published`. | M2–M4 |
| `FR-M2-05` | Chế độ giảm độ phức tạp đồ họa (`Low/High Quality`) và phát âm thanh TTS trong ngữ cảnh máy ảo. | `PLAYER` | Máy cấu hình thấp/Mobile bật `Low Quality` ổn định không crash; phát rõ giọng đọc TTS khi ngồi máy. | M5 |

### 3.3. Module 3 – Café Business, Discovery, Social & Virtual PC / PWA
| Mã FR | Mô tả yêu cầu | Tác nhân | Tiêu chí chấp nhận (Acceptance Criteria) | Mốc |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M3-01` | Tạo/chọn Avatar mẫu và quản lý thông tin hiển thị cá nhân. | `PLAYER` | Cho phép chọn `avatarId` từ danh sách hợp lệ và đồng bộ vào JWT/trạng thái phòng 3D. | M2 |
| `FR-M3-02` | Trang Khám phá danh sách tiệm Net (`PUBLISHED`). | `PLAYER` | Hiển thị tên tiệm, chủ tiệm, số người đang online (`onlinePlayers / maxCapacity`) lấy từ Redis và nút vào phòng 3D; báo lỗi rõ khi tiệm đầy hoặc đóng cửa. | M2 |
| `FR-M3-03` | Giao diện Máy tính ảo (`Virtual PC`) khi ngồi ghế có Entitlement hợp lệ. | `PLAYER` | Mở màn hình giả lập PC bên trong phòng 3D, hiển thị thời gian còn lại của gói thuê, đóng ngay khi nhận `VIRTUAL_PC_REVOKED`. | M3 |
| `FR-M3-04` | Tích hợp đúng `01` Mini-game 2D (Caro hoặc 2048) trên Máy tính ảo. | `PLAYER` | Chơi được hoàn chỉnh chu trình ván chơi, tính điểm và reset ván mới trên giao diện Máy tính ảo. | M3 |
| `FR-M3-05` | Kết bạn cơ bản & Tương tác đồ ăn/uống mẫu (`inventory_items`). | `PLAYER` | Gửi/chấp nhận lời mời kết bạn; chọn đồ ăn/uống mẫu của tiệm để tạo tương tác tại ghế. | M3 |
| `FR-M3-06` | Gửi báo cáo vi phạm (`abuse_reports`) & xem lịch sử phiên ngồi máy (`seat_sessions`). | `PLAYER` | Gửi báo cáo kèm lý do và đối tượng vi phạm tới cổng kiểm duyệt Admin; xem được lịch sử sử dụng máy của bản thân. | M3 |
| `FR-M3-07` | Quản lý hồ sơ tiệm Net & đóng/mở cửa tiệm (`OPEN`/`CLOSED`). | `OWNER` | Chủ tiệm tạo/sửa hồ sơ tiệm (trạng thái ban đầu `PENDING_APPROVAL`), chỉ chỉnh sửa được đúng tiệm mình sở hữu. | M2–M4 |
| `FR-M3-08` | Cấu hình gói thuê máy ảo (`rental_packages`) & kho đồ ăn/uống. | `OWNER` | CRUD gói thuê với tên, giá VNĐ (`> 0`), thời lượng phút (`> 0`), trạng thái `isActive`. | M4 |
| `FR-M3-09` | Dashboard Chủ tiệm: thống kê lượt khách, lịch sử thuê & doanh thu. | `OWNER` | Hiển thị biểu đồ/bảng số liệu tổng hợp theo ngày/tuần khớp dữ liệu `seat_sessions` và đơn đã thanh toán. | M4 |
| `FR-M3-10` | Hỗ trợ Responsive Touch UI & cấu hình PWA (`manifest`, Service Worker) tiếng Việt đồng bộ. | `PLAYER`, `OWNER` | Cài đặt được dạng PWA và thao tác không vỡ khung trên màn hình Mobile. | M5 |

### 3.4. Module 4 – Identity/RBAC & Admin Moderation
| Mã FR | Mô tả yêu cầu | Tác nhân | Tiêu chí chấp nhận (Acceptance Criteria) | Mốc |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M4-01` | Đăng ký, Đăng nhập, Refresh Token & Đăng xuất (`auth-user`). | `PLAYER`, `OWNER`, `ADMIN` | Mật khẩu băm an toàn (Argon2/bcrypt); phát hành Access Token JWT `HS256` (`1h`) và Refresh Token (`7d`) có thu hồi. | M2 |
| `FR-M4-02` | Phân quyền RBAC (`PLAYER`, `OWNER`, `ADMIN`) & kiểm tra quyền sở hữu tài nguyên (`Ownership`). | Hệ thống | Mọi route Admin yêu cầu `role === 'ADMIN'`; chủ tiệm chỉ sửa tiệm/layout/gói thuộc `ownerId` của mình (`FORBIDDEN_ROLE` / `NOT_OWNED_RESOURCE`). | M2–M5 |
| `FR-M4-03` | Duyệt tiệm Net mới & duyệt thư viện Asset `.glb` (`Admin Portal`). | `ADMIN` | Chuyển trạng thái tiệm từ `PENDING_APPROVAL` sang `PUBLISHED` hoặc từ chối kèm lý do; lưu bản ghi vào `moderation_reviews`. | M4 |
| `FR-M4-04` | Tiếp nhận báo cáo vi phạm & khóa/mở khóa tài khoản hoặc đình chỉ tiệm. | `ADMIN` | Tài khoản bị khóa nhận `ACCOUNT_SUSPENDED` và bị từ chối đăng nhập/vào phòng; tiệm bị khóa chuyển `SUSPENDED`. | M3–M4 |
| `FR-M4-05` | Cấu hình tham số giới hạn hệ thống (`system_configs`) & tra cứu Nhật ký kiểm toán (`audit_logs`). | `ADMIN` | Lưu và truy vấn `system.audit.logged` từ Kafka; cho phép chỉnh các tham số quota/hạn mức không cần sửa code. | M4–M5 |

### 3.5. Module 5 – Thanh toán Trực tuyến (PayOS), Entitlement & Hạ tầng Ops
| Mã FR | Mô tả yêu cầu | Tác nhân | Tiêu chí chấp nhận (Acceptance Criteria) | Mốc |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M5-01` | Tạo đơn thanh toán PayOS (`POST /api/payments/orders`) trả `qrCode` & `checkoutUrl`. | `PLAYER`, `PayOS` | Tạo `payment.payment_orders` trạng thái `PENDING` với `order_code` duy nhất và `expires_at`. | M2–M3 |
| `FR-M5-02` | Tiếp nhận Webhook PayOS (`POST /api/payments/webhooks/payos`), xác thực HMAC-SHA256 & chống cộng trùng. | `PayOS` | Từ chối chữ ký sai (`INVALID_SIGNATURE` / `401`); ghi `payment.webhook_events` với unique `event_hash`; bắn lặp `20x` cùng `orderCode` chỉ cấp đúng `1` Entitlement. | M3 |
| `FR-M5-03` | Cấp mới và cộng dồn thời lượng `Rental Entitlement` + đồng bộ Redis & Kafka. | Hệ thống | Nếu đã có Entitlement `ACTIVE` tại cùng `cafeId` thì cộng dồn `durationMinutes`; cập nhật `entitlement:{cafeId}:{userId}` trên Redis với TTL chính xác; phát `payment.order.verified` và `rental.entitlement.updated`. | M3 |
| `FR-M5-04` | Expiry Worker tự động thu hồi Entitlement hết hạn. | Hệ thống | Cron Worker quét định kỳ mỗi `30–60s`, chuyển bản ghi quá hạn sang `EXPIRED`, xóa cache Redis và phát Kafka `rental.entitlement.updated` (`EXPIRED`). | M4 |
| `FR-M5-05` | Trang Lịch sử hóa đơn, API/UI Đối soát thanh toán (`Reconciliation`) & Giám sát sức khỏe 5 Services. | `PLAYER`, `ADMIN` | Đối chiếu tổng tiền/trạng thái giữa `payment_orders`, `webhook_events` và `rental_entitlements`; hiển thị `/health` tổng hợp của 5 services + Kafka. | M3–M5 |

### 3.6. Module 6 – Trợ lý AI Tiếng Việt & TTS / Kiểm thử Tải Hệ thống
| Mã FR | Mô tả yêu cầu | Tác nhân | Tiêu chí chấp nhận (Acceptance Criteria) | Mốc |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M6-01` | Chat Trợ lý AI tiếng Việt qua Ollama Local LLM (`qwen2.5:3b` Q4). | `PLAYER` | Nhận prompt `1..1000` ký tự qua `POST /api/ai/chat`, trả câu trả lời tiếng Việt tự nhiên qua Ollama Streaming API; không có quyền gọi hành động game/thanh toán. | M3 |
| `FR-M6-02` | Chuyển văn bản trả lời thành giọng đọc tiếng Việt bằng Piper TTS (`vi_VN`) & lưu lên MinIO. | `PLAYER` | Khi `enable_tts = true`, sinh file `.wav` hợp lệ qua Piper ONNX, upload vào bucket `netverse-tts-audio` và trả `ttsAudioUrl`. | M3 |
| `FR-M6-03` | Hàng đợi suy luận bất đồng bộ, giới hạn đồng thời (`AI_MAX_CONCURRENT_JOBS`), Timeout & Hủy yêu cầu. | `PLAYER` | Giới hạn số job chạy song song (`1–2`); hiển thị vị trí chờ (`queuePosition`); hỗ trợ `POST /api/ai/jobs/{jobId}/cancel` và ngắt sau `AI_REQUEST_TIMEOUT_SEC=30s` (`AI_TIMEOUT`). | M2–M3 |
| `FR-M6-04` | Kiểm tra Entitlement & áp hạn ngạch gọi AI theo ngày (`ai:quota:{userId}:{YYYY-MM-DD}`). | Hệ thống | Từ chối khi không có Entitlement (`ENTITLEMENT_REQUIRED`) hoặc vượt `AI_USER_DAILY_QUOTA=20` (`AI_QUOTA_EXCEEDED`). | M4 |
| `FR-M6-05` | Đo tách biệt & ghi log đầy đủ 4 chỉ số độ trễ AI trong mọi phản hồi. | Hệ thống, `ADMIN` | Trả về `queue_delay_ms`, `ttft_ms`, `total_answer_ms`, `tts_generation_ms` tách biệt trong JSON response và log `ai_requests`. | M4 |

---

## 4. Yêu Cầu Phi Chức Năng (`NFR`)

| Mã NFR | Hạng mục | Ngưỡng nghiệm thu bắt buộc | Phương pháp kiểm chứng |
| :--- | :--- | :--- | :--- |
| `NFR-01` | **Tải mạng 100 CCU** | `100` kết nối WebSocket đồng thời/phòng; `p95 state-update < 200 ms`; không sập/rò rỉ RAM. | Go Bot Simulator & `k6` WebSocket gửi `MOVE` 10Hz liên tục (Bài test 1). |
| `NFR-02` | **Hiệu năng đồ họa 3D** | Tốc độ khung hình `>= 30 FPS` trên Desktop tham chiếu khi phòng có `100` avatars (`99` bots + `1` người chơi thật). | Chrome/Edge DevTools FPS meter + chế độ `Low Quality` trên Mobile (Bài test 2). |
| `NFR-03` | **Độ trễ REST API thường** | Toàn bộ Non-AI REST API đạt `p95 < 500 ms` qua API Gateway `:8080`. | `k6` HTTP load test đồng thời trong lúc AI queue đang bận (Bài test 4). |
| `NFR-04` | **Nhất quán Khóa ghế** | `0` trường hợp hai người ngồi trùng 1 ghế. | `50` request đồng thời bắn `OCCUPY_SEAT` vào cùng `seat-01` → đúng `1` thành công, `49` nhận `SEAT_TAKEN` (Bài test 3). |
| `NFR-05` | **Chống cấp trùng PayOS** | `0` trường hợp cộng trùng Entitlement. | Bắn lặp `20` PayOS Webhook hợp lệ cùng `orderCode` → chỉ cấp quyền đúng `1` lần (Bài test 3). |
| `NFR-06` | **Cô lập tải Local AI/TTS** | Bão hòa `15` yêu cầu AI+TTS không làm nghẽn Game Loop `20Hz`; xuất đủ `4` chỉ số độ trễ tách biệt. | `k6` bắn `15` request AI song song trong phòng `100` CCU (Bài test 4). |
| `NFR-07` | **Tài nguyên Hạ tầng & Bảo mật** | Hạ tầng Docker nền (PG/Redis/Redpanda/MinIO/Nginx) `< 1.5 GB` RAM; không lộ secrets trên Git/log; JWT `HS256`, DTO validation, RBAC & Ownership check đầy đủ. | `docker stats`, CI Secret Guard, OWASP checklist ở M5. |
| `NFR-08` | **Khả dụng & Cài đặt sạch** | Dựng toàn bộ hệ thống trên máy sạch bằng lệnh `docker compose up` chuẩn; hỗ trợ Desktop Chrome/Edge và Mobile/PWA tiếng Việt. | Nghiệm thu cài đặt máy sạch Tuần 12. |

---

## 5. Giao Diện Hệ Thống & Ranh Giới Dữ Liệu

### 5.1. Ma trận Định tuyến API Gateway (`http://localhost:8080`)
Tuân thủ 100% `infra/gateway/nginx.conf` và `packages/contracts/api/rest-api-contract.ts`:

| Tiền tố Gateway | Dịch vụ đích | Giao thức | Rate Limit (Nginx) |
| :--- | :--- | :---: | :--- |
| `GET /health` | Nginx Gateway | HTTP | Không giới hạn |
| `GET /ws` | `game-service:4000/ws` | WebSocket | Kết nối xác thực JWT |
| `/api/game/*` | `game-service:4000/*` | REST | `30 req/s` (`burst 40`) |
| `/api/auth/*` | `business-service:4001/auth/*` | REST | `5 req/s` (`burst 10`) |
| `/api/business/*` | `business-service:4001/*` | REST | `30 req/s` (`burst 50`) |
| `= /api/payments/webhooks/payos` | `payment-service:4002/webhooks/payos` | REST | `30 req/s` (`burst 30`) |
| `/api/payments/*` | `payment-service:4002/*` | REST | `30 req/s` (`burst 25`) |
| `/api/admin/*` | `admin-service:4003/*` | REST | `30 req/s` (`burst 30`) |
| `/api/ai/*` | `ai-service:4004/*` | REST | `2 req/s` (`burst 5`, timeout `65s`) |

### 5.2. Chuẩn Giao tiếp Nội bộ & Dữ liệu Dùng Chung
- **gRPC (`InternalRoomBridge` tại `business-service:50051`):** `GetPublishedLayout(cafe_id)`, `VerifyVirtualPcEntitlement(user_id, cafe_id)`.
- **4 Kafka Topics (`Redpanda :9092` / `:19092`):** `payment.order.verified`, `rental.entitlement.updated`, `cafe.layout.published`, `system.audit.logged`.
- **PostgreSQL 16 (3 Logical Schemas tách quyền ghi):** `business`, `payment`, `admin`.
- **Redis 7 Keys:** `room:{cafeId}:players`, `seat_lock:{cafeId}:{seatId}`, `presence:{userId}`, `entitlement:{cafeId}:{userId}`, `ai:quota:{userId}:{YYYY-MM-DD}`.
- **MinIO Buckets:** `netverse-assets` (`.glb`, textures), `netverse-tts-audio` (`.wav` TTS).

---

## 6. Ma Trận Truy Xuất Yêu Cầu (RTM v1)

| Nhóm Yêu cầu | Use Case Liên Kết | Module / Chủ sở hữu | Milestone | Hình thức Kiểm thử |
| :--- | :--- | :--- | :--- | :--- |
| `FR-M1-01..05`, `NFR-01`, `NFR-04` | `UC-04`, `UC-05`, `UC-06` | Mod 1 – Nguyễn Hoàng Pha | M2 → M6 | `go test`, Go Bot 100 CCU, `k6` Seat Contention |
| `FR-M2-01..05`, `NFR-02` | `UC-07`, `UC-10`, `UC-11` | Mod 2 – Lê Hoàng Anh | M1 → M6 | PoC 100 Avatars FPS, Server Layout Validation Test |
| `FR-M3-01..10`, `NFR-08` | `UC-02`, `UC-03`, `UC-08`, `UC-09`, `UC-12..14` | Mod 3 – Lê Lý Phúc An | M2 → M6 | E2E Browser Flow, Usability Test (5–8 users) |
| `FR-M4-01..05`, `NFR-03`, `NFR-07` | `UC-01`, `UC-17`, `UC-18`, `UC-19` | Mod 4 – Nguyễn Quốc Huy | M2 → M6 | RBAC/Auth Guard Tests, `k6` Non-AI REST `p95 < 500ms` |
| `FR-M5-01..05`, `NFR-05`, `NFR-07` | `UC-15`, `UC-16`, `UC-20` | Mod 5 – Tô Nguyễn Khải | M1 → M6 | Jest Unit/Idempotency, `20x` PayOS Webhook Replay, Clean Install |
| `FR-M6-01..05`, `NFR-06` | `UC-21`, `UC-22`, `UC-23`, `UC-24` | Mod 6 – Phan Gia Huy | M1 → M6 | Local AI/TTS Benchmark (`KAN-16`), `15x` AI Queue Saturation |

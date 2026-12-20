# Kiến Trúc Tổng Thể & Quy Tắc Nghiệp Vụ Cốt Lõi – Netverse3D (v1.0)

- **Mã công việc Jira:** `KAN-11` (Milestone 1 – Sprint 1)
- **Người biên soạn & kiểm soát hợp đồng (Gatekeeper):** Nguyễn Hoàng Pha (NT – `091206012728`)
- **Phạm vi áp dụng:** Bắt buộc cho toàn bộ **6 Full-Stack Modules** xuyên suốt M1 → M6.

---

## 1. Tổng Quan Kiến Trúc Hệ Thống (5 Deployable Services)

Netverse3D áp dụng kiến trúc **Monorepo 5 Microservices tinh gọn** đặt sau một **API Gateway (Nginx `:8080`)** duy nhất. Thiết kế này đảm bảo tách biệt hoàn toàn tải thời gian thực 100 CCU (`Game Service - Go`) khỏi tải suy luận AI nặng (`AI Service - Python`) và luồng giao dịch thanh toán (`Payment Service - NestJS`), đồng thời giữ tổng mức tiêu thụ RAM hạ tầng nền dưới **1.5 GB** trên máy cá nhân.

```mermaid
flowchart TB
    subgraph Client["Trình duyệt Desktop & Mobile PWA (:5173)"]
        UI["React 18 + TypeScript + Zustand"]
        R3F["Three.js / R3F (InstancedMesh + Avatar LOD)"]
    end

    GW["API Gateway - Nginx (:8080)<br/>Routing • Rate Limit • WS Upgrade"]

    subgraph Services["5 Backend Microservices"]
        GAME["1. Game Service (Go :4000)<br/>100-CCU Room • 20Hz Tick • Seat Lock"]
        BIZ["2. Business Service (NestJS :4001 / gRPC :50051)<br/>Auth/User • Builder/Asset • Cafe/Social/Packages"]
        PAY["3. Payment Service (NestJS :4002)<br/>PayOS QR • HMAC Webhook • Expiry Worker"]
        ADM["4. Admin Service (NestJS :4003)<br/>Moderation • Quotas • Audit • Reconciliation"]
        AI["5. AI & TTS Service (Python FastAPI :4004)<br/>Async Queue • Quota • Piper Vietnamese TTS"]
    end

    subgraph Infra["Tầng Dữ Liệu & Hạ Tầng Dùng Chung (Docker Compose)"]
        PG[("PostgreSQL 16 (:5432)<br/>Schemas: business | payment | admin")]
        REDIS[("Redis 7 (:6379)<br/>Seat Locks • Presence • Entitlement Cache • AI Queue")]
        KAFKA[["Redpanda / Kafka (:9092 / :19092)<br/>Event Bus bất đồng bộ"]]
        MINIO[("MinIO Object Storage (:9000)<br/>Buckets: netverse-assets | netverse-tts-audio")]
        OLLAMA["Host Ollama (:11434)<br/>Qwen2.5-3B-Instruct Q4"]
    end

    UI & R3F <-->|"REST /api/* & WebSocket /ws"| GW
    GW <-->|"/ws & /api/game/*"| GAME
    GW <-->|"/api/auth/* & /api/business/*"| BIZ
    GW <-->|"/api/payments/*"| PAY
    GW <-->|"/api/admin/*"| ADM
    GW <-->|"/api/ai/*"| AI

    GAME <-->|"gRPC InternalRoomBridge (:50051)"| BIZ
    GAME <-->|"SET NX EX / Presence"| REDIS

    BIZ -->|"Schema: business"| PG
    BIZ <-->|"Assets .glb"| MINIO
    BIZ <-->|"Publish / Consume"| KAFKA
    BIZ <-->|"Entitlement Cache"| REDIS

    PAY -->|"Schema: payment"| PG
    PAY -->|"Publish Events"| KAFKA
    PAY -->|"Sync Entitlement TTL"| REDIS

    ADM -->|"Schema: admin"| PG
    ADM <-->|"Consume Audit / Payment"| KAFKA

    AI <-->|"Concurrency Queue & Quota"| REDIS
    AI -->|"Upload TTS .wav"| MINIO
    AI <-->|"Local LLM Inference"| OLLAMA
```

---

## 2. Phân Quyền Sở Hữu 6 Modules & Ranh Giới Dữ Liệu

Mỗi thành viên chịu trách nhiệm End-to-End (UI/3D → API → Database/Redis → Test) trên phạm vi module của mình và không ghi trực tiếp vào bảng Database thuộc schema của service khác:

| Module & Thành viên | Frontend (`apps/web-client/src/modules/`) | Backend Service | Dữ liệu sở hữu (PostgreSQL / Redis / MinIO) |
| :--- | :--- | :--- | :--- |
| **Mod 1:** Nguyễn Hoàng Pha (NT) | `mod1-multiplayer-chat/` | `services/game-go` (`:4000`) | **Redis:** `room:{cafeId}:players`, `seat_lock:{cafeId}:{seatId}`, `presence:{userId}` |
| **Mod 2:** Lê Hoàng Anh | `mod2-world3d-builder/` | `services/business-nest` (`builder-asset`) | **PG (`business`):** `assets`, `cafe_layouts`<br/>**MinIO:** `netverse-assets` (`.glb`, textures) |
| **Mod 3:** Lê Lý Phúc An | `mod3-cafe-social-virtualpc/` | `services/business-nest` (`cafe-social-package`) | **PG (`business`):** `cafes`, `rental_packages`, `inventory_items`, `friendships`, `abuse_reports`, `seat_sessions` |
| **Mod 4:** Nguyễn Quốc Huy | `mod4-auth-admin/` | `services/business-nest` (`auth-user`) & `services/admin-nest` (`:4003`) | **PG (`business`):** `users`, `roles`, `refresh_tokens`<br/>**PG (`admin`):** `moderation_reviews`, `system_configs`, `audit_logs` |
| **Mod 5:** Tô Nguyễn Khải | `mod5-payment-ops/` | `services/payment-nest` (`:4002`) + `infra/` | **PG (`payment`):** `payment_orders`, `webhook_events`, `rental_entitlements`<br/>**Redis:** `entitlement:{cafeId}:{userId}` |
| **Mod 6:** Phan Gia Huy | `mod6-ai-assistant/` | `services/ai-python` (`:4004`) + `tools/stress-test/` | **Redis:** `ai:queue:*`, `ai:quota:{userId}:{YYYY-MM-DD}`<br/>**MinIO:** `netverse-tts-audio` (`.wav`/`.mp3`) |

---

## 3. Quy Tắc Nghiệp Vụ Cốt Lõi (Chốt Chuẩn v1)

### 3.1. Nguyên tắc bất biến: `Order ≠ Entitlement ≠ Seat Occupancy`
Ba thực thể này tách biệt hoàn toàn về vòng đời và nơi lưu trữ:
1. **`Payment Order` (`payment.payment_orders`):** Giao dịch tạo mã QR PayOS (`PENDING`, `PAID`, `CANCELLED`, `EXPIRED`).
2. **`Rental Entitlement` (`payment.rental_entitlements`):** Quyền sử dụng máy tính ảo tại một tiệm (`cafeId`) có thời hạn (`expiresAt`).
3. **`Seat Occupancy` (RAM `Game Service` + Redis `seat_lock:*`):** Trạng thái nhân vật 3D đang ngồi trên một ghế cụ thể (`seatId`) trong phòng.

### 3.2. Quy tắc Gói thuê máy ảo (Virtual PC Entitlement)
- **Phạm vi gói thuê:** Tính theo **từng tiệm Net (`cafeId`)**. Chủ tiệm cấu hình danh sách gói thuê (`rental_packages`) gồm tên gói, giá tiền (VNĐ) và thời lượng (`durationMinutes`).
- **Hành động KHÔNG yêu cầu Entitlement:**
  - Vào phòng 3D (`JOIN_ROOM`), di chuyển (`MOVE`), chat chữ trong phòng (`ROOM_CHAT`) và **ngồi vào ghế trống (`OCCUPY_SEAT`)**.
  - *Lý do thiết kế:* Cho phép khách vãng lai tham quan không gian 3D của tiệm, trò chuyện với bạn bè và ngồi vào ghế máy để mở bảng giá / quét mã QR PayOS mua gói trực tiếp tại ghế.
- **Hành động BẮT BUỘC có Entitlement còn hạn (`expiresAt > now` tại đúng `cafeId`):**
  - Mở màn hình **Máy tính ảo & Mini-game 2D** (`OPEN_VIRTUAL_PC`).
  - Gửi yêu cầu tới **Trợ lý AI tiếng Việt & TTS** (`/api/ai/*` từ bên trong Máy tính ảo).
  - Nếu chưa có hoặc đã hết hạn: `Game Service` trả gói tin `WS_ERROR` với mã `ENTITLEMENT_REQUIRED` để Frontend bật Modal thanh toán QR PayOS.
- **Quy tắc cấp quyền & cộng dồn thời gian:**
  - **Cấm tuyệt đối** cấp quyền dựa trên URL redirect (`PAYOS_RETURN_URL`) từ trình duyệt. Quyền chỉ được cấp khi `Payment Service` xác thực thành công chữ ký **HMAC-SHA256** của PayOS Webhook và ghi khóa chống trùng (`orderCode` / `webhookId`) vào `payment.webhook_events`.
  - Khi người chơi mua thêm gói tại cùng `cafeId`:
    - Nếu đang có Entitlement còn hạn (`currentExpiresAt > now`): **cộng dồn thời lượng** (`newExpiresAt = currentExpiresAt + durationMinutes`).
    - Nếu chưa có hoặc đã hết hạn: `newExpiresAt = now + durationMinutes`.
- **Thu hồi khi hết hạn (Expiry Worker):**
  - Background Worker tại `Payment Service` quét mỗi `30–60 giây`, chuyển các bản ghi quá hạn sang `EXPIRED`, xóa cache Redis `entitlement:{cafeId}:{userId}` và phát sự kiện Kafka `rental.entitlement.updated` (`status: "EXPIRED"`).
  - `Game Service` khi nhận tín hiệu hết hạn (hoặc tái kiểm tra định kỳ) sẽ gửi `VIRTUAL_PC_REVOKED` để đóng màn hình Máy tính ảo của user, nhưng **không đá user khỏi ghế/phòng** để user có thể mua gói gia hạn ngay.

### 3.3. Quy tắc Khóa ghế Độc quyền (Redis Seat Lock) & Reconnect
- **Cơ chế khóa 2 lớp:**
  1. Khóa `sync.RWMutex` trên `RoomState` trong RAM của `Game Service (Go)` để tuần tự hóa tức thì các gói tin cùng tiến trình.
  2. Khóa phân tán trên Redis bằng lệnh nguyên tử:
     `SET seat_lock:{cafeId}:{seatId} {userId} NX EX 60` (TTL mặc định **60 giây**).
- **Ràng buộc 1 người – 1 ghế:** Mỗi `userId` chỉ được giữ tối đa **01 `seatId`** trong phòng. Nếu gửi `OCCUPY_SEAT` sang ghế mới khi đang ngồi ghế cũ, server tự động nhả ghế cũ trước khi khóa ghế mới (hoặc từ chối nếu ghế mới đã có người).
- **Gia hạn khóa (Lease Heartbeat):** Khi kết nối WebSocket của người chơi còn hoạt động, `Game Service` tự động gia hạn TTL của `seat_lock:{cafeId}:{seatId}` lên `60 giây` mỗi chu kỳ `20 giây`.
- **Rớt mạng & Khôi phục ghế (`RECONNECT_GRACE_SEC = 30s`):**
  - Nếu người chơi chủ động gửi `RELEASE_SEAT` hoặc `LEAVE_ROOM`: xóa khóa ghế và broadcast `SEAT_UPDATED (userId: null)` ngay lập tức.
  - Nếu kết nối WebSocket bị đứt đột ngột (rớt mạng / F5 trình duyệt): `Game Service` giữ trạng thái nhân vật và khóa ghế trong **30 giây**.
    - Kết nối lại trong vòng `30 giây` (cùng `userId` trong JWT): khôi phục nguyên vị trí `(x, y, z, rotY)` và `occupiedSeatId` trong gói `ROOM_JOINED`.
    - Quá `30 giây` không kết nối lại: xóa khóa Redis, loại khỏi danh sách phòng và broadcast `SEAT_UPDATED (userId: null)` + `PLAYER_LEFT`.

### 3.4. Quy tắc Phòng 100 CCU, Tick Loop & Giới hạn Tải (Rate Limits)
- **Sức chứa phòng:** Tối đa **`100` kết nối đồng thời / tiệm Net (`cafeId`)**. Người chơi thứ 101 nhận `WS_ERROR` (`code: "ROOM_FULL"`).
- **Tần số đồng bộ (Tick Rate):**
  - Client gửi gói `MOVE` tối đa **15 Hz** (mặc định khuyến nghị `10–15 Hz`, chỉ gửi khi tọa độ/góc quay thay đổi).
  - `Game Service` chạy vòng lặp Authoritative Room Tick ở **20 Hz** (`50 ms/tick`), gom toàn bộ thay đổi vị trí trong phòng thành một gói `STATE_TICK` để đảm bảo độ trễ `p95 < 200 ms` ở 100 CCU.
- **Giới hạn Chat & AI:**
  - `ROOM_CHAT`: Độ dài `1..256` ký tự (đã trim), giới hạn tối đa **5 tin nhắn / 10 giây / user** (vượt ngưỡng trả `WS_ERROR` với `code: "RATE_LIMITED"`).
  - `AI & TTS`: Gọi qua REST `/api/ai/*` (Nginx giới hạn `2 req/s` burst `5`), hàng đợi Python xử lý tối đa **`2` job song song** (`AI_MAX_CONCURRENT_JOBS = 2`), timeout **`30 giây`**, hạn ngạch mặc định **`20` lượt / ngày / user**.

---

## 4. Ma Trận Định Tuyến, Xác Thực JWT & Giao Tiếp Liên Dịch Vụ

### 4.1. Bảng định tuyến API Gateway (`http://localhost:8080`)

| Đường dẫn trên Gateway | Đích chuyển tiếp (Upstream) | Giao thức | Rate Limit (Nginx) | Phụ trách chính |
| :--- | :--- | :---: | :---: | :--- |
| `GET /health` | Nginx Gateway trực tiếp | HTTP | Không giới hạn | Mod 5 (Khải) |
| `GET /ws` | `game-service:4000/ws` | WebSocket | Theo kết nối / JWT | Mod 1 (Pha) |
| `/api/game/*` | `game-service:4000/*` | HTTP REST | `30 req/s` (burst 40) | Mod 1 (Pha) |
| `/api/auth/*` | `business-service:4001/auth/*` | HTTP REST | `5 req/s` (burst 10) | Mod 4 (Quốc Huy) |
| `/api/business/*` | `business-service:4001/*` | HTTP REST | `30 req/s` (burst 50) | Mod 2, 3, 4 |
| `/api/payments/*` | `payment-service:4002/*` | HTTP REST | `30 req/s` (burst 20) | Mod 5 (Khải) |
| `/api/admin/*` | `admin-service:4003/*` | HTTP REST | `30 req/s` (burst 30) | Mod 4 & Mod 5 |
| `/api/ai/*` | `ai-service:4004/*` | HTTP REST | `2 req/s` (burst 5) | Mod 6 (Gia Huy) |

### 4.2. Cơ chế Xác thực JWT Thống nhất (`HS256`)
- **Đơn vị phát hành duy nhất (Issuer):** `Business Service` (`auth-user.module` – Quốc Huy) ký Access Token (`JWT_ACCESS_EXPIRES_IN = 1h`) và quản lý Refresh Token (`7d`).
- **Đơn vị xác minh (Verifiers):** `Game Service (Go)`, `Payment Service`, `Admin Service`, `AI Service` dùng chung biến môi trường `JWT_SECRET` để verify chữ ký cục bộ mà không cần gọi ngược về Auth DB trên mỗi request.
- **Cách truyền Token:**
  - **REST API:** Header `Authorization: Bearer <accessToken>`.
  - **WebSocket (`/ws`):** Truyền qua query parameter `ws://localhost:8080/ws?token=<accessToken>` (hoặc header `Authorization` đối với Go Bot / k6 Load Test).

### 4.3. Giao tiếp Nội bộ (gRPC & Redpanda/Kafka)
- **gRPC (`InternalRoomBridge` tại `business-service:50051`):**
  1. `GetPublishedLayout(cafe_id)`: `Game Service` gọi khi khởi tạo phòng để nạp sơ đồ lưới và danh sách `seatId` hợp lệ từ `business.cafe_layouts` (fallback về `default-cafe-layout.json` ở M2/M3).
  2. `VerifyVirtualPcEntitlement(user_id, cafe_id)`: `Game Service` gọi khi người chơi gửi `OPEN_VIRTUAL_PC`. `Business Service` tra cứu nhanh trên Redis cache `entitlement:{cafeId}:{userId}` (được đồng bộ từ `Payment Service`).
- **4 Kafka Topics chuẩn trên Redpanda (`:9092` nội bộ / `:19092` local):**
  1. `payment.order.verified`: `Payment Service` phát sau khi xác thực HMAC PayOS thành công -> `Admin Service` ghi nhận đối soát.
  2. `rental.entitlement.updated`: `Payment Service` phát khi cấp mới, cộng dồn hoặc thu hồi gói thuê -> `Business Service` & `Game Service` đồng bộ quyền mở/đóng Máy tính ảo.
  3. `cafe.layout.published`: `Business Service` (`builder-asset`) phát khi Chủ tiệm xuất bản mặt bằng mới -> `Game Service` nạp nóng sơ đồ ghế ở M4 mà không cần restart.
  4. `system.audit.logged`: Các service phát sự kiện nhạy cảm (khóa tài khoản, duyệt tiệm, thay đổi quota) -> `Admin Service` lưu vào `admin.audit_logs`.

### 4.4. Luồng Tuần Tự Điển Hình (Thanh Toán PayOS → Khóa Ghế → Mở Máy Ảo)

```mermaid
sequenceDiagram
    autonumber
    actor P as Người chơi (Web/3D)
    participant GW as API Gateway (:8080)
    participant GO as Game Service (Go :4000)
    participant RD as Redis (:6379)
    participant BIZ as Business Service (:4001/:50051)
    participant PAY as Payment Service (:4002)
    participant KF as Redpanda / Kafka

    P->>GW: WS Connect /ws?token=JWT -> JOIN_ROOM(cafeId)
    GW->>GO: Upgrade WS & Verify JWT
    GO->>BIZ: gRPC GetPublishedLayout(cafeId)
    BIZ-->>GO: Layout JSON v1 (danh sách seatId)
    GO-->>P: ROOM_JOINED (players, seatOwners)

    P->>GO: WS OCCUPY_SEAT(seat-01)
    GO->>RD: SET seat_lock:{cafeId}:seat-01 {userId} NX EX 60
    RD-->>GO: OK
    GO-->>P: Broadcast SEAT_UPDATED(seat-01, userId)

    P->>GO: WS OPEN_VIRTUAL_PC(seat-01)
    GO->>BIZ: gRPC VerifyVirtualPcEntitlement(userId, cafeId)
    BIZ->>RD: GET entitlement:{cafeId}:{userId}
    RD-->>BIZ: nil (Chưa có gói thuê)
    BIZ-->>GO: authorized = false
    GO-->>P: WS_ERROR (ENTITLEMENT_REQUIRED)

    P->>GW: POST /api/payments/orders (cafeId, packageId)
    GW->>PAY: Tạo đơn PayOS QR
    PAY-->>P: Trả qrCode / checkoutUrl

    Note over PAY,KF: Người chơi quét QR -> PayOS gọi Webhook
    PAY->>PAY: Verify HMAC-SHA256 & Check Idempotency (orderCode)
    PAY->>RD: SET entitlement:{cafeId}:{userId} (EX = remainingSec)
    PAY->>KF: Publish rental.entitlement.updated (ACTIVE)

    P->>GO: WS OPEN_VIRTUAL_PC(seat-01)
    GO->>BIZ: gRPC VerifyVirtualPcEntitlement(userId, cafeId)
    BIZ->>RD: GET entitlement:{cafeId}:{userId}
    RD-->>BIZ: ACTIVE (expiresAt)
    BIZ-->>GO: authorized = true, expiresAt
    GO-->>P: VIRTUAL_PC_AUTHORIZED (Mở Máy tính ảo & Mini-game / AI)
```

---

## 5. Chỉ Tiêu Phi Chức Năng (NFR) Nghiệm Thu Cuối Kỳ

| Hạng mục NFR | Ngưỡng cam kết | Công cụ & Phương pháp đo kiểm (M5–M6) |
| :--- | :--- | :--- |
| **Đồng bộ phòng 100 CCU** | `100` kết nối/phòng; `p95 < 200 ms` | Go Bot Simulator & `k6` WebSocket gửi `MOVE` 10Hz liên tục. |
| **Hiệu năng đồ họa 3D** | `>= 30 FPS` @ 100 Avatars | Trình duyệt Chrome/Edge thực tế (99 bots + 1 người chơi thật), dùng `InstancedMesh` + LOD. |
| **Độ trễ Non-AI REST API** | `p95 < 500 ms` | `k6` HTTP load test qua API Gateway `:8080`. |
| **Nhất quán Khóa ghế** | `0` trường hợp trùng ghế | 50 kết nối đồng thời bắn `OCCUPY_SEAT` vào cùng `seat-01` -> đúng 1 thành công, 49 nhận `SEAT_TAKEN`. |
| **Chống cấp trùng PayOS** | `0` trường hợp cộng trùng quyền | Bắn lặp `20` PayOS Webhook hợp lệ cùng `orderCode` -> chỉ cấp Entitlement đúng 1 lần. |
| **Cô lập tải Local AI/TTS** | Game tick không nghẽn; xuất đủ 4 chỉ số AI | Bão hòa hàng đợi 15 request AI trong lúc phòng 100 CCU hoạt động; đo riêng `Queue Delay`, `TTFT`, `Total Answer Time`, `TTS Time`. |

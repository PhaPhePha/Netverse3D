# Đặc Tả UML Module 1 – Realtime Multiplayer, Seat Lock & Room Chat (M2)

> **Mã công việc Jira:** `KAN-17` (Milestone 2 – Sprint 2)  
> **Phạm vi tài liệu:** Đặc tả Use Case, Sequence Diagram & State Diagram cho luồng xác thực WebSocket JWT, quản lý sức chứa `100 CCU/phòng`, nạp `Layout JSON v1` và đồng bộ tọa độ `20Hz`.

---

## 1. Thông Tin Sở Hữu Module

| Trường | Giá trị |
| :--- | :--- |
| **Tên Module** | `Module 1: Realtime Multiplayer, Seat Lock & Room Chat` |
| **Người đứng tên vấn đáp** | `Nguyễn Hoàng Pha (NT) – 091206012728` |
| **Thư mục Frontend** | `apps/web-client/src/modules/mod1-multiplayer-chat/` |
| **Thư mục Backend** | `services/game-go/` (`:4000`) |
| **Dữ liệu sở hữu (RAM / Redis)** | Authoritative `RoomState` (RAM); Redis (M3+): `room:{cafeId}:players`, `seat_lock:{cafeId}:{seatId}`, `presence:{userId}` |
| **Liên kết Yêu cầu SRS** | `FR-M1-01`, `FR-M1-02` (M2); mở rộng `FR-M1-03..05` (M3–M4) & `NFR 100 CCU p95 < 200ms` |

---

## 2. Sơ Đồ Use Case Chi Tiết Của Module 1 (Giai đoạn M2)

```mermaid
flowchart LR
    Player(["Người chơi (PLAYER / OWNER / ADMIN)"])
    Mod3(["Module 3 - Trang Khám phá tiệm"])
    AuthContract(["JWT HS256 Secret (Dùng chung Mod 4)"])

    subgraph Mod1Scope["Phạm vi Module 1 (Game Service Go & Client WS SDK)"]
        UC_M1_01["UC-M1-01: Kết nối WebSocket & Vào/Rời phòng 3D (Max 100 CCU)"]
        UC_M1_02["UC-M1-02: Đồng bộ vị trí & góc quay thời gian thực (15Hz -> 20Hz Tick)"]
        UC_M1_03["UC-M1-03: Đo độ trễ RTT (PING/PONG) & Tra cứu sĩ số phòng (/rooms/stats)"]
    end

    Player --> UC_M1_01
    Player --> UC_M1_02
    Player --> UC_M1_03
    Mod3 --> UC_M1_03
    UC_M1_01 -.-> AuthContract
```

### Bảng Đặc Tả Use Case Trọng Tâm (`UC-M1-01` & `UC-M1-02`)

| Mục | Nội dung |
| :--- | :--- |
| **Mã & Tên UC** | `UC-M1-01: Vào phòng tiệm Net 3D & Đồng bộ vị trí đa người chơi (100 CCU)` |
| **Tác nhân** | `PLAYER`, `OWNER`, `ADMIN` |
| **Tiền điều kiện (Preconditions)** | Người dùng đã có Access Token JWT `HS256` hợp lệ (hoặc token dev trong môi trường `development`); `Game Service (Go :4000)` đang chạy. |
| **Luồng sự kiện chính (Main Flow)** | 1. Web Client mở kết nối `ws://localhost:8080/ws?token=<JWT>`.<br/>2. `Game Service` kiểm tra chữ ký `HS256` và hạn `exp` của JWT, nâng cấp kết nối và khởi chạy cặp `readPump` / `writePump`.<br/>3. Client gửi `JOIN_ROOM { cafeId }`.<br/>4. `RoomManager` nạp phòng theo `default-cafe-layout.json` (`20x15`, `spawnPoint: (10, 13)`), kiểm tra sĩ số `< 100`, trả `ROOM_JOINED` cho người mới và phát `PLAYER_JOINED` cho cả phòng.<br/>5. Khi người chơi di chuyển, Client throttle gói `MOVE` ở tối đa `15Hz`; Server kẹp biên tường, đánh dấu `dirty` và phát `STATE_TICK` ở chu kỳ `20Hz (50ms)` (marshal JSON 1 lần/phòng/tick). |
| **Luồng ngoại lệ (Alternative / Error Flows)** | `A1 (Thiếu/Sai/Hết hạn JWT):` Từ chối ngay ở bước bắt tay HTTP với mã `401 UNAUTHORIZED` (không cấp tài nguyên socket).<br/>`A2 (Phòng đạt 100/100 CCU):` Người thứ `101` gửi `JOIN_ROOM` nhận gói `WS_ERROR { code: "ROOM_FULL" }`; Frontend hiện cảnh báo & nút chọn tiệm khác.<br/>`A3 (F5 trình duyệt):` Socket mới cùng `userId` tiếp quản phiên trong phòng, giữ nguyên tọa độ đang đứng và đóng êm socket cũ mà không phát nhầm `PLAYER_LEFT`.<br/>`A4 (Vượt tốc độ 15Hz hoặc tọa độ ngoài biên):` Server bỏ qua gói vượt ngưỡng `15Hz` và tự động kẹp tọa độ trong biên `[0..gridWidth, 0..gridDepth]`. |
| **Hậu điều kiện (Postconditions)** | Trạng thái người chơi trong RAM nhất quán giữa toàn bộ client trong phòng; khi thoát trang hoặc mất mạng, server phát `PLAYER_LEFT` và cập nhật lại sĩ số online. |

---

## 3. Sơ Đồ Tuần Tự (Sequence Diagram – M2 End-to-End)

```mermaid
sequenceDiagram
    autonumber
    actor P as Người chơi (Web/3D Client)
    participant SDK as Mod1 WS Client SDK
    participant GW as Nginx API Gateway (:8080)
    participant HUB as Go WS Hub (:4000)
    participant RM as RoomManager / RoomState

    P->>SDK: Mở trang phòng /rooms/:cafeId
    SDK->>GW: WS Handshake GET /ws?token=<JWT>
    GW->>HUB: Proxy Upgrade /ws?token=<JWT>

    alt JWT thiếu, sai chữ ký HS256 hoặc hết hạn
        HUB-->>P: HTTP 401 Unauthorized (code: UNAUTHORIZED)
    else JWT hợp lệ
        HUB-->>SDK: HTTP 101 Switching Protocols (start readPump/writePump)
        SDK->>HUB: ClientWsEvent JOIN_ROOM { cafeId }
        HUB->>RM: GetOrCreateRoom(cafeId) & Join(claims)

        alt Phòng đã đủ 100/100 người (ErrRoomFull)
            RM-->>HUB: ErrRoomFull
            HUB-->>SDK: WS_ERROR { code: "ROOM_FULL", refEventType: "JOIN_ROOM" }
            SDK-->>P: Hiện Toast & Banner phòng đầy (ngừng auto-reconnect)
        else Phòng còn chỗ (< 100 CCU)
            RM-->>HUB: JoinResult (spawn 10,0,13 + players snapshot)
            HUB-->>SDK: ROOM_JOINED { selfUserId, maxCapacity: 100, players }
            HUB-->>HUB: Broadcast PLAYER_JOINED tới các người chơi khác

            loop Di chuyển thời gian thực (Client <= 15Hz, Server Tick 20Hz)
                P->>SDK: Di chuyển nhân vật (x, y, z, rotY)
                SDK->>HUB: MOVE (throttled <= 15Hz)
                HUB->>RM: UpdateMove (clamp biên 20x15, đánh dấu dirty=true)
                Note over HUB,RM: Mỗi 50ms (20Hz): Marshal STATE_TICK 1 lần/phòng
                HUB->>RM: CollectTickSnapshot()
                HUB-->>SDK: Fan-out non-blocking STATE_TICK { tickSeq, players }
            end

            P->>SDK: Thoát phòng (leaveRoom)
            SDK->>HUB: LEAVE_ROOM {} & Close Socket
            HUB->>RM: Leave(userId)
            HUB-->>HUB: Broadcast PLAYER_LEFT { userId }
        end
    end
```

---

## 4. Sơ Đồ Trạng Thái Kết Nối Phòng (`Client & Hub Session Lifecycle`)

```mermaid
stateDiagram-v2
    [*] --> Disconnected
    Disconnected --> Connecting: enterRoom(cafeId) + có JWT
    Connecting --> Connected: HTTP 101 + ROOM_JOINED
    Connecting --> Disconnected: HTTP 401 / WS_ERROR(ROOM_FULL)
    Connected --> Reconnecting: Rớt mạng đột ngột
    Reconnecting --> Connected: Backoff kết nối lại thành công
    Connected --> Disconnected: leaveRoom() / Thoát trang
    Reconnecting --> Disconnected: leaveRoom() / WS_ERROR(ROOM_FULL)
```

---

## 5. Ranh Giới Giao Tiếp & Hợp Đồng Dữ Liệu

- **REST Endpoints & WS Route sở hữu (qua API Gateway `:8080`):**
  - `GET /ws?token=<JWT>` → `game-service:4000/ws`
  - `GET /api/game/health` → `game-service:4000/health`
  - `GET /api/game/rooms/stats` → `game-service:4000/rooms/stats`
  - `GET /api/game/rooms/{cafeId}/stats` → `game-service:4000/rooms/{cafeId}/stats`
- **Sự kiện WebSocket đã hoàn thiện ở M2:**
  - Client → Server: `JOIN_ROOM`, `LEAVE_ROOM`, `MOVE`, `PING`
  - Server → Client: `ROOM_JOINED`, `PLAYER_JOINED`, `PLAYER_LEFT`, `STATE_TICK`, `PONG`, `WS_ERROR`
- **Lộ trình mở rộng sang M3 (`Sprint 3`):**
  - Bổ sung khóa ghế Redis `SET seat_lock:{cafeId}:{seatId} NX EX 60`, `OCCUPY_SEAT` / `RELEASE_SEAT`, `ROOM_CHAT`, giữ ghế Reconnect `30s`, gRPC `VerifyVirtualPcEntitlement` và Go Bot `100 CCU`.

---

## 6. Checklist Tự Kiểm Tra Trước Bảo Vệ (M2 Review 1)

- [x] Ánh xạ đầy đủ tới `FR-M1-01` và `FR-M1-02` trong [SRS-v1.md](../srs/SRS-v1.md).
- [x] Tên trường JSON/WS và mã lỗi khớp 100% với `packages/contracts/ws/ws-protocol.ts` và `rest-api-contract.ts`.
- [x] Sequence Diagram thể hiện đầy đủ nhánh lỗi `401 UNAUTHORIZED`, `ROOM_FULL (101st user)` và cơ chế gom `STATE_TICK` 20Hz.
- [x] Có đầy đủ Unit Test & Integration Test tự động (`internal/auth`, `internal/config`, `internal/room`, `internal/ws`, `internal/httpapi`).

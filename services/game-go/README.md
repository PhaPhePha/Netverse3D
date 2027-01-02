# Game Service (Go) – Module 1

- **Chủ sở hữu & Đứng tên vấn đáp:** Nguyễn Hoàng Pha (NT) – `091206012728`
- **Cổng mặc định:** `:4000` (HTTP `/health`, `/rooms/stats` & WebSocket `/ws` qua API Gateway `:8080`)
- **Tài liệu UML chi tiết:** [docs/uml/mod1-multiplayer-chat-uml.md](../../docs/uml/mod1-multiplayer-chat-uml.md)

## 1. Cấu trúc Package (`services/game-go`)

| Package | Vai trò kỹ thuật |
| :--- | :--- |
| `cmd/server` | Entrypoint khởi chạy HTTP/WS server `:4000` và xử lý Graceful Shutdown (`SIGINT`/`SIGTERM`). |
| `internal/config` | Quản lý cấu hình môi trường, khóa bảo mật `JWT_SECRET` ở `production`. |
| `internal/auth` | Xác thực chữ ký JWT `HS256` từ query `?token=` hoặc header `Authorization: Bearer`. |
| `internal/contracts` | Structs giao thức WebSocket và bộ kiểm tra nghiêm ngặt `Layout JSON Schema v1`. |
| `internal/room` | Nạp mặt bằng mẫu 12 máy, quản lý đa phòng `RoomManager`, khóa trần `100 CCU` & kẹp biên di chuyển. |
| `internal/ws` | WebSocket Hub (`readPump`/`writePump`), vòng lặp `STATE_TICK` `20Hz` (marshal 1 lần/phòng/tick). |
| `internal/httpapi` | Định tuyến `/health`, `/rooms/stats`, `/rooms/{cafeId}/stats` và `/ws`. |

## 2. Chạy Local Development & Kiểm thử

```powershell
cd services/game-go

# Chạy toàn bộ Unit Test & WebSocket Integration Test
go test -v ./...

# Khởi chạy Game Service tại cổng :4000
go run ./cmd/server
```

## 3. Hướng dẫn Tích hợp nhanh cho Nhóm (M2 -> M3)

### Dành cho Module 2 (Lê Hoàng Anh – Cảnh 3D Three.js/R3F)
Import hook `useGameRoomSync` từ `@/modules/mod1-multiplayer-chat` để lấy danh sách người chơi khác và gửi tọa độ nhân vật (đã tự động throttle `<= 15Hz`):

```tsx
import { useGameRoomSync } from '@/modules/mod1-multiplayer-chat';

const { selfPlayer, remotePlayers, sendMove } = useGameRoomSync();
// Khi nhân vật di chuyển bằng WASD / Joystick:
// sendMove(nextX, 0, nextZ, nextRotY);
```

### Dành cho Module 3 (Lê Lý Phúc An – Trang Khám phá tiệm Net)
Gọi hàm lấy sĩ số người chơi online thời gian thực của các tiệm qua API Gateway (`/api/game/rooms/stats`):

```tsx
import { fetchAllGameRoomsStats } from '@/modules/mod1-multiplayer-chat';

const stats = await fetchAllGameRoomsStats();
// stats.rooms -> [{ cafeId, onlinePlayers, maxCapacity: 100, totalSeats, occupiedSeats }]
```

## 4. Trạng thái Tiến độ theo Milestone

- [x] **M1 (`KAN-11`):** Chốt kiến trúc, hợp đồng WS/REST/gRPC/Kafka & bộ kiểm tra `Layout JSON Schema v1`.
- [x] **M2 (`KAN-17`):** Xác thực JWT `HS256` trên `/ws`, nạp Layout mẫu, quản lý phòng `100 CCU` (`ROOM_FULL`), đồng bộ `STATE_TICK` `20Hz`, API `/rooms/stats` & Client WS Sync SDK + UI.
- [ ] **M3:** Khóa ghế độc quyền Redis (`SET NX EX`), Chat phòng (`ROOM_CHAT`), Reconnect giữ ghế `30s`, gRPC `VerifyVirtualPcEntitlement` & Go Bot `100 CCU`.

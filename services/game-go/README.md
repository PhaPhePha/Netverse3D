# Game Service (Go) – Module 1

- **Chủ sở hữu & Đứng tên vấn đáp:** Nguyễn Hoàng Pha (NT) – `091206012728`
- **Cổng mặc định:** `:4000` (HTTP `/health`, `/metrics` & WebSocket `/ws` qua API Gateway `:8080/ws`)
- **Dữ liệu quản lý (Redis & RAM):** `room:{cafeId}:state`, `seat_lock:{cafeId}:{seatId}` (`SET NX EX`), `presence:{userId}`

## 1. Trách nhiệm cốt lõi
1. **Authoritative Room State:** Quản lý tối đa **100 người chơi đồng thời (100 CCU) / phòng**, trả mã lỗi `ROOM_FULL` rõ ràng khi vượt ngưỡng.
2. **Realtime Synchronization:** Tick loop `15–20Hz` đồng bộ vị trí/hướng xoay nhân vật (`p95 state-update < 200ms`).
3. **Seat Contention & Reconnect:** Khóa ghế độc quyền bằng Go Mutex + Redis TTL lock (2 người bấm cùng mili-giây chỉ 1 người ngồi được); rớt mạng kết nối lại trong TTL tự khôi phục ghế; quá hạn tự giải phóng ghế treo.
4. **gRPC Internal Check:** Gọi `InternalRoomBridge` sang `Business/Payment` xác minh `Entitlement` còn hạn trước khi mở khóa Máy tính ảo.
5. **Room Text Chat:** Broadcast tin nhắn trong phạm vi phòng đang tham gia.

## 2. Chạy Local Development
```powershell
# Đảm bảo đã bật Redis qua `docker compose up -d` ở thư mục gốc
cd services/game-go
go run ./cmd/server
```

## 3. Đầu việc ưu tiên (Sprint 1 – Sprint 2)
- [ ] Cài đặt middleware xác thực chữ ký `JWT_SECRET` (HS256) khi client mở kết nối `/ws`.
- [ ] Đọc cấu trúc ghế từ `../../packages/contracts/layout/default-cafe-layout.json`.
- [ ] Cài đặt WebSocket Hub (`JOIN_ROOM`, `LEAVE_ROOM`, `MOVE`, `OCCUPY_SEAT`, `ROOM_CHAT`).

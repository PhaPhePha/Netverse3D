# Payment Service (NestJS + PayOS Sandbox + Redpanda/Kafka) – Module 5

- **Chủ sở hữu & Đứng tên vấn đáp:** Tô Nguyễn Khải – `080206006982`
- **Cổng mặc định:** `:4002` (qua API Gateway `:8080/api/payments/*`)
- **Swagger UI:** `http://localhost:4002/docs` (hoặc `http://localhost:8080/api/payments/docs`)
- **Database Schema:** PostgreSQL schema `payment` (`payment_orders`, `webhook_events`, `rental_entitlements`)
- **Kafka Topics:** `payment.order.verified`, `rental.entitlement.updated`, `cafe.layout.published`, `system.audit.logged`

## 1. Ba Nguyên tắc Thiết kế Sống còn
1. **Tách bạch 3 khái niệm (`Order != Entitlement != Seat Occupancy`):** Đơn thanh toán, quyền thuê máy ảo còn hạn và việc đang ngồi ghế là 3 thực thể hoàn toàn độc lập.
2. **Bảo mật & Chống cấp trùng (Idempotency):**
   - Chỉ cấp/gia hạn `rental_entitlements` và phát sự kiện Kafka sau khi verify chữ ký HMAC-SHA256 `PAYOS_CHECKSUM_KEY` tại `POST /webhooks/payos` (bắn lặp 20 webhook trùng nhau chỉ cấp quyền & phát event đúng **01 lần duy nhất**).
3. **Background Expiry Worker:** Cronjob (`@nestjs/schedule`) quét định kỳ các `rental_entitlements` hết hạn (`expires_at <= NOW()`) để thu hồi và phát sự kiện `rental.entitlement.updated` (`EXPIRED`).

## 2. Chế độ PayOS Sandbox (Sprint 2 – M2)
- Khi điền khóa thật `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` trong `.env`: Service dùng trực tiếp SDK `@payos/node` gọi PayOS Sandbox tạo link/QR thật (`providerMode: "payos-sandbox-live"`).
- Khi chạy dev/CI chưa điền khóa thật: Service tự động dùng **VietQR Sandbox Simulator** sinh mã QR chuẩn EMVCo/VietQR (CRC-16) (`providerMode: "sandbox-simulator"`) kèm endpoint dev `POST /orders/:orderCode/simulate-sandbox-payment` để demo luồng QR -> HMAC Webhook -> Kafka -> Entitlement.

## 3. Danh sách Endpoints chính

| Method | Path (`:4002`) | Path qua Gateway (`:8080`) | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | `/api/payments/health` | Sức khỏe service, PayOS mode & trạng thái Kafka Bus |
| `GET` | `/docs` | `/api/payments/docs` | Tài liệu Swagger / OpenAPI |
| `POST` | `/orders` | `/api/payments/orders` | Tạo đơn PayOS Sandbox (trả `checkoutUrl`, `qrCode`, `bankInfo`) |
| `GET` | `/orders` | `/api/payments/orders` | Danh sách đơn hàng (lọc `?userId=`) |
| `GET` | `/orders/:orderCode` | `/api/payments/orders/:orderCode` | Chi tiết & trạng thái đơn hàng |
| `POST` | `/orders/:orderCode/cancel` | `/api/payments/orders/:orderCode/cancel` | Hủy đơn `PENDING` (`CANCELLED`) |
| `POST` | `/orders/:orderCode/simulate-sandbox-payment` | `/api/payments/orders/:orderCode/simulate-sandbox-payment` | Giả lập callback PayOS HMAC hợp lệ (chỉ dev/sandbox) |
| `POST` | `/webhooks/payos` | `/api/payments/webhooks/payos` | Nhận PayOS Webhook, verify HMAC & chống replay |
| `GET` | `/entitlements/check` | `/api/payments/entitlements/check?userId=&cafeId=` | Kiểm tra quyền dùng máy ảo còn hiệu lực |
| `GET` | `/kafka/status` | `/api/payments/kafka/status` | Trạng thái kết nối Redpanda/Kafka & 4 topics |
| `POST` | `/kafka/ping` | `/api/payments/kafka/ping` | Gửi sự kiện kiểm chứng lên topic `system.audit.logged` |
| `GET` | `/reconciliation/summary` | `/api/payments/reconciliation/summary` | Đối soát Order ↔ Entitlement, Webhook Replay & Kafka |

## 4. Kiểm thử nhanh

```powershell
npm run lint:payment
npm run typecheck:payment
npm run build:payment
npm run test:payment
```

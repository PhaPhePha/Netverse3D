# Payment Service (NestJS + PayOS) – Module 5

- **Chủ sở hữu & Đứng tên vấn đáp:** Tô Nguyễn Khải – `080206006982`
- **Cổng mặc định:** `:4002` (qua API Gateway `:8080/api/payments/*`)
- **Database Schema:** PostgreSQL schema `payment` (`payment_orders`, `webhook_events`, `rental_entitlements`)
- **Kafka Topics:** Publish `payment.order.verified` & `rental.entitlement.updated`

## 1. Ba Nguyên tắc Thiết kế Sống còn (Hội đồng sẽ hỏi kỹ khi vấn đáp)
1. **Tách bạch 3 khái niệm (`Order != Entitlement != Seat Occupancy`):** Đơn thanh toán, quyền thuê máy ảo còn hạn và việc đang ngồi ghế là 3 thực thể hoàn toàn độc lập.
2. **Bảo mật & Chống cấp trùng (Idempotency):**
   - Tuyệt đối **KHÔNG** cấp quyền dựa trên giá tiền client gửi lên hoặc URL redirect báo thành công từ trình duyệt.
   - Chỉ cấp/gia hạn `rental_entitlements` sau khi verify chữ ký HMAC-SHA256 `PAYOS_CHECKSUM_KEY` tại `POST /webhooks/payos` (bắn lặp 20 webhook trùng nhau chỉ cấp quyền đúng **01 lần duy nhất**).
3. **Background Expiry Worker:** Cronjob (`@nestjs/schedule`) quét định kỳ các `rental_entitlements` có `expires_at <= NOW()` để thu hồi quyền hết hạn.

## 2. Endpoints Khung M1

| Method | Path (Trực tiếp `:4002`) | Path (Qua Gateway `:8080`) | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | `/api/payments/health` | Kiểm tra trạng thái service, mode PayOS & Kafka topics |
| `POST` | `/orders` | `/api/payments/orders` | Tạo đơn thanh toán PayOS (`PENDING`) |
| `GET` | `/orders` | `/api/payments/orders` | Danh sách đơn hàng (lọc theo `?userId=`) |
| `GET` | `/orders/:orderCode` | `/api/payments/orders/:orderCode` | Tra cứu trạng thái 1 đơn hàng |
| `POST` | `/webhooks/payos` | `/api/payments/webhooks/payos` | Nhận callback PayOS, verify HMAC & Idempotency Guard |
| `GET` | `/webhooks/events` | `/api/payments/webhooks/events` | Nhật ký webhook đã nhận |
| `GET` | `/entitlements/check` | `/api/payments/entitlements/check?userId=&cafeId=` | Kiểm tra quyền thuê máy ảo còn hạn |
| `GET` | `/reconciliation/summary` | `/api/payments/reconciliation/summary` | Đối soát đơn hàng, webhook replay & entitlements |

## 3. Chạy Local Development & Kiểm thử

```powershell
# Cài đặt dependencies & chạy dev server
npm run install:payment
npm run dev:payment

# Chạy lint, typecheck, build và unit test (bao gồm test 20x replay idempotency)
npm run lint:payment
npm run build:payment
npm run test:payment
```

## 4. Đầu việc (Sprint 1 – Sprint 3)
- [x] Khởi tạo SQL migration 3 bảng `payment_orders`, `webhook_events`, `rental_entitlements` (`migrations/001_init_payment_schema.sql`).
- [x] Khung NestJS Modular + PayOS HMAC-SHA256 Signature Utility + Idempotency Guard + Expiry Worker + Unit Tests.
- [ ] Sprint 2: Kết nối `@payos/node` Sandbox thật & lưu trữ PostgreSQL schema `payment`.
- [ ] Sprint 3: Kết nối Redpanda/Kafka Producer phát event `payment.order.verified` & `rental.entitlement.updated`.

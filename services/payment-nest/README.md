# Payment Service (NestJS + PayOS) – Module 5

- **Chủ sở hữu & Đứng tên vấn đáp:** Tô Nguyễn Khải – `080206006982`
- **Cổng mặc định:** `:4002` (qua API Gateway `:8080/api/payments/*`)
- **Database Schema:** PostgreSQL schema `payment` (`payment_orders`, `webhook_events`, `rental_entitlements`)
- **Kafka Topics:** Publish `payment.order.verified` & `rental.entitlement.updated`

## 1. Ba Nguyên tắc Thiết kế Sống còn (Hội đồng sẽ hỏi kỹ khi vấn đáp)
1. **Tách bạch 3 khái niệm (`Order != Entitlement != Seat Occupancy`):** Đơn thanh toán, quyền thuê máy ảo còn hạn và việc đang ngồi ghế là 3 thực thể hoàn toàn độc lập.
2. **Bảo mật & Chống cấp trùng (Idempotency):**
   - Tuyệt đối **KHÔNG** cấp quyền dựa trên giá tiền client gửi lên hoặc URL redirect báo thành công từ trình duyệt.
   - Chỉ cấp/gia hạn `rental_entitlements` sau khi verify chữ ký HMAC `PAYOS_CHECKSUM_KEY` tại endpoint `POST /webhooks/payos` trong DB Transaction (`Unique order_code`). Bắn lặp 20 webhook trùng nhau cũng chỉ cộng giờ đúng **01 lần duy nhất**.
3. **Background Expiry Worker:** Cronjob quét định kỳ các `rental_entitlements` có `expires_at <= NOW()` để chuyển trạng thái hết hạn và bắn sự kiện thu hồi quyền.

## 2. Chạy Local Development
```powershell
# Điền bộ khóa Sandbox PAYOS_* vào file `.env` gốc (TUYỆT ĐỐI không commit khóa thật lên Git)
npm run dev:payment
```

## 3. Đầu việc ưu tiên (Sprint 1 – Sprint 3)
- [ ] Khởi tạo migration 3 bảng `payment_orders`, `webhook_events`, `rental_entitlements`.
- [ ] Tích hợp `@payos/node` tạo link thanh toán & mã QR theo gói thuê.
- [ ] Cài đặt HMAC Webhook Verification + Idempotency Transaction + Kafka Producer.

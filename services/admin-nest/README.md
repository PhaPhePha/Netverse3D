# Admin Service (NestJS) – Modules 4 & 5

- **Chủ sở hữu & Đứng tên vấn đáp:**
  - **Nguyễn Quốc Huy (`089205020847` – Mod 4):** Quản lý User/Role, Duyệt Tiệm Net & Asset 3D, Xử lý Báo cáo vi phạm (khóa/mở khóa user hoặc tiệm), Cấu hình hạn mức hệ thống (Quotas/Limits) & Tra cứu Nhật ký kiểm toán (`audit_logs`).
  - **Tô Nguyễn Khải (`080206006982` – Mod 5):** API Đối soát thanh toán PayOS (Payment Reconciliation) & Giám sát sức khỏe vận hành của cả 5 Backend Services.
- **Cổng mặc định:** `:4003` (qua API Gateway `:8080/api/admin/*`)
- **Database Schema:** PostgreSQL schema `admin` (`moderation_reviews`, `system_configs`, `audit_logs`)

## 1. Quy tắc Bảo mật Bắt buộc
- **100% endpoints** (trừ `/health`) bắt buộc phải đi qua `JwtAuthGuard` và `RolesGuard('ADMIN')`.
- Mọi thao tác nhạy cảm của Admin (khóa tài khoản, đình chỉ tiệm, sửa quota, duyệt asset) đều phải ghi bản ghi bất biến vào bảng `admin.audit_logs` (ai làm, lúc nào, đối tượng nào, lý do).

## 2. Chạy Local Development
```powershell
npm run dev:admin
```

## 3. Đầu việc ưu tiên
- [ ] Khởi tạo schema `admin` & Guard kiểm tra quyền `ADMIN` từ JWT chung.
- [ ] Xây dựng Kafka Consumer lắng nghe sự kiện `system.audit.logged` từ các service khác.
- [ ] Cung cấp API tổng hợp trạng thái `/health` của `game`, `business`, `payment`, `admin`, `ai`.

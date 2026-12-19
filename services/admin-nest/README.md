# Admin Service (NestJS) – Modules 4 & 5

- **Chủ sở hữu & Đứng tên vấn đáp:**
  - **Nguyễn Quốc Huy (`089205020847` – Mod 4):** Quản lý User/Role, Duyệt Tiệm Net & Asset 3D, Xử lý Báo cáo vi phạm (khóa/mở khóa user hoặc tiệm), Cấu hình hạn mức hệ thống (`system_configs`) & Tra cứu Nhật ký kiểm toán (`audit_logs`).
  - **Tô Nguyễn Khải (`080206006982` – Mod 5):** API Đối soát thanh toán PayOS (`ops-reconciliation`) & Giám sát sức khỏe vận hành của cả 5 Backend Services.
- **Cổng mặc định:** `:4003` (qua API Gateway `:8080/api/admin/*`)
- **Swagger UI:** `http://localhost:4003/docs`
- **Database Schema:** PostgreSQL schema `admin` (`moderation_reviews`, `system_configs`, `audit_logs`) – tự kiểm tra đủ 3 schemas (`business`, `payment`, `admin`)

## 1. Quy tắc Bảo mật Bắt buộc (Đã kích hoạt Global tại `KAN-14`)
- **100% endpoints** (trừ `@Public()` `/health`) tự động đi qua `APP_GUARD`: `JwtAuthGuard` (HS256 dùng chung `JWT_SECRET`) và `AdminRolesGuard` (mặc định yêu cầu `role === 'ADMIN'`).
- Mọi lỗi đều đi qua `GlobalHttpExceptionFilter` trả về đúng chuẩn `ApiErrorResponse` (`KAN-11`), không rò rỉ stack trace hay thông tin nhạy cảm.
- Mọi thao tác nhạy cảm của Admin đều ghi bản ghi bất biến vào bảng `admin.audit_logs`.

## 2. Cấu trúc Modular & TypeORM Migrations (`KAN-14`)
- `src/database/entities/`: `ModerationReviewEntity`, `SystemConfigEntity`, `AuditLogEntity`.
- `src/database/migrations/1734600000001-InitAdminSchemaTables.ts`: Đảm bảo 3 schemas (`business`, `payment`, `admin`), tạo 3 bảng `admin.*` kèm indexes và seed sẵn 6 tham số hạn mức hệ thống mặc định (`max_room_capacity=100`, `ai_user_daily_quota=20`, ...).
- `src/modules/moderation/`, `src/modules/system-config/`, `src/modules/audit-log/` (Mod 4 – Quốc Huy) & `src/modules/ops-reconciliation/` (Mod 5 – Tô Nguyễn Khải).

## 3. Lệnh Chạy & Kiểm Thử Local

```powershell
# Khởi động hạ tầng Docker nền
docker compose up -d

# Cài đặt dependencies & chạy Migration schema admin
npm --prefix services/admin-nest install --legacy-peer-deps
npm --prefix services/admin-nest run migration:run
npm run dev:admin

# Kiểm tra TypeScript, ESLint, Build và Unit Tests
npm --prefix services/admin-nest run typecheck
npm --prefix services/admin-nest run lint
npm --prefix services/admin-nest run build
npm --prefix services/admin-nest test
```

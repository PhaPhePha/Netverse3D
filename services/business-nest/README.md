# Business Service (NestJS) – Modules 2, 3, 4

- **Cổng mặc định:** `:4001` (REST API) & `:50051` (Internal gRPC Server)
- **Swagger UI:** `http://localhost:4001/docs` (hỗ trợ nút Authorize Bearer JWT `JWT-auth`)
- **Database Schema:** PostgreSQL schema `business` (`DATABASE_URL` / `DATABASE_URL_BUSINESS`) – tự kiểm tra đủ 3 schemas (`business`, `payment`, `admin`)
- **Object Storage:** MinIO SDK (`MinioStorageModule` – global) kết nối bucket `netverse-assets`

## 1. Phân chia 3 Sub-modules độc lập (Không giẫm chân Git)

| Thư mục Sub-module | Chủ sở hữu vấn đáp | Bảng PostgreSQL (`business.*`) | Nghiệp vụ chính |
| :--- | :--- | :--- | :--- |
| `src/modules/auth-user/` | **Nguyễn Quốc Huy** (`089205020847`) | `roles`, `users`, `refresh_tokens` | Đăng ký, Đăng nhập, nơi duy nhất cấp phát **JWT/RBAC** (`PLAYER`, `OWNER`, `ADMIN`), quản lý Hồ sơ. |
| `src/modules/builder-asset/` | **Lê Hoàng Anh** (`052206016037`) | `assets`, `cafe_layouts` | Danh mục Asset `.glb` từ MinIO (`MinioStorageService`), Lưu nháp, **Server-side Validate Layout** & Publish Layout. |
| `src/modules/cafe-social-package/` | **Lê Lý Phúc An** (`080206002048`) | `cafes`, `rental_packages`, `inventory_items`, `friendships`, `abuse_reports`, `seat_sessions` | CRUD Tiệm Net, Khám phá tiệm còn chỗ, Cấu hình gói thuê & kho đồ ăn/uống, Kết bạn, Báo cáo vi phạm & Lịch sử ngồi máy. |

## 2. Khung Base NestJS dùng chung (Hoàn thiện tại `KAN-14`)

- **ORM & Migrations (`src/database/`):** TypeORM kết nối PostgreSQL, có sẵn 11 Entities thuộc schema `business` và migration `1734600000001-InitThreeSchemasAndBusinessTables.ts` (đảm bảo 3 schemas `business`/`payment`/`admin`, tạo 11 bảng gốc và seed 3 roles `PLAYER`, `OWNER`, `ADMIN`).
- **MinIO SDK (`src/storage/`):** `MinioStorageService` (`@Global()`) cung cấp `ensureBucket`, `uploadObject`, `getPresignedDownloadUrl`, `getPresignedUploadUrl`, `statObject`, `deleteObject`, `checkHealth`.
- **Auth/RBAC Guard & Exception Filter (`src/common/`):**
  - `JwtAuthGuard` (xác thực HS256 theo `JwtClaims`), `RolesGuard`, decorator `@Public()`, `@Roles(...)`, `@CurrentUser()`.
  - `GlobalHttpExceptionFilter` chuẩn hóa lỗi theo `ApiErrorResponse` (`KAN-11`).
  - `TransformResponseInterceptor` bọc dữ liệu theo `ApiSuccessResponse<T>` (giữ nguyên `/health`).

## 3. Lệnh Chạy & Kiểm Thử Local

```powershell
# Khởi động hạ tầng PostgreSQL + MinIO + Redis + Redpanda
docker compose up -d

# Cài đặt dependencies & chạy Business Service
npm --prefix services/business-nest install --legacy-peer-deps
npm --prefix services/business-nest run migration:run
npm run dev:business

# Kiểm tra TypeScript, ESLint, Build và Unit Tests
npm --prefix services/business-nest run typecheck
npm --prefix services/business-nest run lint
npm --prefix services/business-nest run build
npm --prefix services/business-nest test
```

## 4. Ràng buộc NFR bắt buộc
- Độ trễ các REST API đạt **`p95 < 500ms`**.
- Kiểm tra chặt **Ownership**: Chủ tiệm nào chỉ được chỉnh sửa layout, kho và gói thuê của đúng tiệm do mình sở hữu.

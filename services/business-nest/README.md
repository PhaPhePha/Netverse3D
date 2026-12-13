# Business Service (NestJS) – Modules 2, 3, 4

- **Cổng mặc định:** `:4001` (REST API) & `:50051` (Internal gRPC Server)
- **Database Schema:** PostgreSQL schema `business` (`DATABASE_URL_BUSINESS`)
- **Object Storage:** MinIO bucket `netverse-assets` (lưu file `.glb` và thumbnail vật phẩm)

## 1. Phân chia 3 Sub-modules độc lập (Không giẫm chân Git)

| Thư mục Sub-module | Chủ sở hữu vấn đáp | Bảng PostgreSQL (`business.*`) | Nghiệp vụ chính |
| :--- | :--- | :--- | :--- |
| `src/modules/auth-user/` | **Nguyễn Quốc Huy** (`089205020847`) | `users`, `roles`, `refresh_tokens` | Đăng ký, Đăng nhập, nơi duy nhất cấp phát **JWT/RBAC** (`PLAYER`, `OWNER`, `ADMIN`), quản lý Hồ sơ. |
| `src/modules/builder-asset/` | **Lê Hoàng Anh** (`052206016037`) | `assets`, `cafe_layouts` | Danh mục Asset `.glb` từ MinIO, Lưu nháp, **Thuật toán Server-side Validate Layout** (`layout-validator.ts`) & Publish Layout. |
| `src/modules/cafe-social-package/` | **Lê Lý Phúc An** (`080206002048`) | `cafes`, `rental_packages`, `inventory_items`, `friendships`, `abuse_reports`, `seat_sessions` | CRUD Tiệm Net, Khám phá tiệm còn chỗ, Cấu hình gói thuê & kho đồ ăn/uống, Kết bạn, Báo cáo vi phạm & Lịch sử ngồi máy. |

> **Quy tắc chung:** Nguyễn Quốc Huy phụ trách dựng cấu hình ORM (Prisma/TypeORM), Auth Guard mẫu và Swagger ở Sprint 1. Hoàng Anh và Phúc An chỉ thêm/sửa code bên trong thư mục module của mình.

## 2. Chạy Local Development
```powershell
# Từ thư mục gốc Monorepo (sau khi chạy `npm install` và `docker compose up -d`)
npm run dev:business
```

## 3. Ràng buộc NFR bắt buộc
- Độ trễ các REST API đạt **`p95 < 500ms`**.
- Kiểm tra chặt **Ownership**: Chủ tiệm nào chỉ được chỉnh sửa layout, kho và gói thuê của đúng tiệm do mình sở hữu.

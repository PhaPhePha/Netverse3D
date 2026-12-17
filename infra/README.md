# Netverse3D Infrastructure & DevOps Guide (Module 5)

- **Phụ trách:** Tô Nguyễn Khải (`080206006982`)
- **Mục tiêu M1:** Chạy toàn bộ hạ tầng nền (PostgreSQL, Redis, Redpanda/Kafka, MinIO, API Gateway) bằng **01 lệnh `docker compose up -d`**, tối ưu RAM `< 1.5GB` khi dev trên laptop cá nhân, kèm **GitHub Actions CI (lint/build/test/validate)**.

## 1. Ngân sách RAM tối ưu (RAM Budget)

| Service | Image | `mem_limit` | Cấu hình tối ưu | Cổng Local |
| :--- | :--- | :---: | :--- | :---: |
| `postgres` | `postgres:16-alpine` | `256 MB` | 1 cụm DB, 3 schemas (`business`, `payment`, `admin`), `shared_buffers=64MB` | `:5432` |
| `redis` | `redis:7-alpine` | `300 MB` | `--maxmemory 256mb --maxmemory-policy noeviction --appendonly yes` | `:6379` |
| `redpanda` | `redpanda:v24.2.8` | `512 MB` | `--smp 1 --memory 384M --reserve-memory 0M --mode dev-container` (không JVM) | `:19092` |
| `minio` | `pgsty/minio:latest` | `256 MB` | S3-compatible storage cho `.glb` assets & `.wav` TTS audio | `:9000` / UI `:9001` |
| `api-gateway` | `nginx:1.27-alpine` | `96 MB` | Reverse proxy + WebSocket `/ws` + Rate-Limit + CORS + JSON Errors | `:8080` |
| **Tổng giới hạn tối đa** | — | **~1.42 GB** | Thực tế idle/dev thường chỉ **~450–700 MB RAM** | — |

## 2. Quy trình khởi chạy bằng 1 lệnh

```powershell
# 1. Tạo file .env từ mẫu (lần đầu tiên)
Copy-Item .env.example .env

# 2. Khởi chạy toàn bộ hạ tầng nền (Postgres + Redis + Redpanda + MinIO + API Gateway)
docker compose up -d

# 3. Kiểm tra toàn bộ dịch vụ, schemas, Kafka topics, MinIO buckets & RAM thực tế
npm run infra:verify
```

Chạy đầy đủ cả 5 backend services trong Docker (chế độ tích hợp cuối tuần):
```powershell
docker compose --profile services up -d --build
```

## 3. Bản đồ định tuyến API Gateway (`:8080`)

| Đường dẫn Gateway | Upstream mặc định | Rate Limit Zone | Ghi chú |
| :--- | :--- | :--- | :--- |
| `GET /health` | Gateway nội bộ | Không giới hạn | Trả JSON trạng thái & danh sách routes |
| `WS /ws` | `game_service:4000` | WebSocket | `proxy_read_timeout 3600s`, `proxy_buffering off` |
| `/api/game/*` | `game_service:4000/*` | `general_api` (30r/s) | Trạng thái phòng 3D |
| `/api/auth/*` | `business_service:4001/auth/*` | `auth_api` (5r/s) | Chống brute-force đăng nhập |
| `/api/business/*` | `business_service:4001/*` | `general_api` (30r/s) | Business / Builder / Café / Social |
| `POST /api/payments/webhooks/payos` | `payment_service:4002/webhooks/payos` | `webhook_api` (30r/s) | Hỗ trợ retry burst & test 20x replay |
| `/api/payments/*` | `payment_service:4002/*` | `general_api` (30r/s) | Orders, Entitlements, Reconciliation |
| `/api/admin/*` | `admin_service:4003/*` | `general_api` (30r/s) | Admin Portal & Health |
| `/api/ai/*` | `ai_service:4004/*` | `ai_api` (2r/s) | Cô lập tải AI/TTS (`timeout 65s`) |

## 4. Lưu ý reset dữ liệu sạch (Clean Reset)
Nếu cần chạy lại các file SQL init trong `infra/postgres/` trên máy local:
```powershell
docker compose down -v
docker compose up -d
```

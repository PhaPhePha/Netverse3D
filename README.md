# Netverse3D

**Nền tảng tiệm Net 3D đa người chơi tích hợp xây dựng tiệm ảo, tương tác AI tiếng Việt và thanh toán trực tuyến (PayOS)**  
*A Multiplayer 3D Internet Café Platform with Virtual Café Building, Vietnamese AI Interaction and Online Payments*

---

## 1. Cấu trúc Monorepo & Phân quyền sở hữu 6 Modules Full-Stack

Mỗi thành viên sở hữu trọn vẹn **1 Module dọc (Frontend UI/3D + Backend API + Bảng Database + Test)** để làm việc song song không chờ đợi nhau và bảo vệ vấn đáp cá nhân rõ ràng:

| Thành viên | MSSV | Module đứng tên vấn đáp | Thư mục làm việc chính (Không giẫm chân Git) |
| :--- | :---: | :--- | :--- |
| **Nguyễn Hoàng Pha (NT)** | `091206012728` | **Mod 1:** Realtime Multiplayer, Seat Lock & Room Chat | `services/game-go/`<br/>`apps/web-client/src/modules/mod1-multiplayer-chat/`<br/>`packages/contracts/` |
| **Lê Hoàng Anh** | `052206016037` | **Mod 2:** 3D Café Engine & Café World Builder Full-Stack | `apps/web-client/src/modules/mod2-world3d-builder/`<br/>`services/business-nest/src/modules/builder-asset/` |
| **Lê Lý Phúc An** | `080206002048` | **Mod 3:** Café Business, Discovery, Social & Virtual PC / PWA | `apps/web-client/src/modules/mod3-cafe-social-virtualpc/`<br/>`services/business-nest/src/modules/cafe-social-package/` |
| **Nguyễn Quốc Huy** | `089205020847` | **Mod 4:** Identity/RBAC & Administration / Moderation | `services/business-nest/src/modules/auth-user/`<br/>`services/admin-nest/`<br/>`apps/web-client/src/modules/mod4-auth-admin/` |
| **Tô Nguyễn Khải** | `080206006982` | **Mod 5:** Online Payment (PayOS), Entitlement & DevOps Infra | `docker-compose.yml`, `infra/`, `.github/workflows/`<br/>`services/payment-nest/`<br/>`apps/web-client/src/modules/mod5-payment-ops/` |
| **Phan Gia Huy** | `051206009318` | **Mod 6:** Vietnamese Local AI/TTS Assistant & System QA | `services/ai-python/`<br/>`apps/web-client/src/modules/mod6-ai-assistant/`<br/>`tools/stress-test/`, `docs/` |

---

## 2. Sơ đồ Cổng dịch vụ (Unified Ports)

| Thành phần | Cổng Local | Mô tả |
| :--- | :---: | :--- |
| **Web & 3D Client (Vite/PWA)** | `:5173` | React + TypeScript + Three.js/R3F |
| **API Gateway (Nginx)** | `:8080` | Điểm vào duy nhất cho REST (`/api/*`) & WebSocket (`/ws`) |
| **1. Game Service (Go)** | `:4000` | Authoritative 100-CCU Room, Tick Loop, Redis Seat Lock |
| **2. Business Service (NestJS)** | `:4001` / `:50051` (gRPC) | Auth/User, Builder/Asset, Café/Social/Packages |
| **3. Payment Service (NestJS)** | `:4002` | PayOS QR/Link, HMAC Webhook Idempotency, Expiry Worker |
| **4. Admin Service (NestJS)** | `:4003` | Moderation, Café/Asset Approval, Quotas, Audit, Reconciliation |
| **5. AI & TTS Service (Python)** | `:4004` | FastAPI + Ollama (`qwen2.5:3b`) + Piper Vietnamese TTS |
| **PostgreSQL / Redis / Redpanda / MinIO** | `:5432` / `:6379` / `:19092` / `:9000` (UI `:9001`) | Hạ tầng Docker Compose nhẹ RAM (< 1.5GB) |

---

## 3. Hướng dẫn khởi chạy nhanh cho cả nhóm (Quickstart)

### Yêu cầu cài đặt trên máy dev
- **Docker Desktop** (bắt buộc để bật Postgres, Redis, Redpanda, MinIO, Gateway)
- **Node.js >= 20 LTS** (dùng cho `web-client` và 3 services NestJS)
- **Go >= 1.22** (dành cho Pha / chạy `game-go`: `winget install GoLang.Go`)
- **Python >= 3.11** + **Ollama** (dành cho Gia Huy / chạy `ai-python`)

### Các bước chạy lần đầu
```bash
# 1. Tạo file biến môi trường local
cp .env.example .env

# 2. Khởi chạy cụm hạ tầng nền (Postgres tự tạo sẵn 3 schemas: business, payment, admin; MinIO tự tạo buckets)
docker compose up -d

# 3. Cài đặt dependencies cô lập cho từng app/service TypeScript (tránh xung đột hoisting Vite/Three.js & NestJS)
npm run install:all-ts
# (Hoặc chỉ cài riêng phần mình làm, ví dụ Frontend: `npm run install:web`)

# 4. Chạy thử Frontend & các Services đang phát triển
npm run dev:web
npm run dev:business
npm run dev:payment
npm run dev:admin
```

Chạy riêng `Game Service (Go)` và `AI Service (Python)`:
```bash
# Terminal Game Service (Go)
cd services/game-go && go run ./cmd/server

# Terminal AI Service (Python)
cd services/ai-python
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 4004
```

---

## 4. Quy ước Nhánh Git & Pull Request

Xem quy định chi tiết bắt buộc cho cả 6 thành viên tại **[CONTRIBUTING.md](./CONTRIBUTING.md)**.

- **`main`**: Nhánh ổn định theo từng Milestone (M1 -> M6).
- **`develop`**: Nhánh tích hợp chung hàng tuần (kiểm thử `docker compose up` vào mỗi tối Thứ Bảy).
- **Nhánh tính năng**: `feat/<ten>/<jira-key>-mo-ta-ngan` (Ví dụ: `feat/hoanganh/KAN-102-poc-instanced-mesh`).
- **Bảo mật**: Không bao giờ commit file `.env` hoặc khóa thật của PayOS lên Git.

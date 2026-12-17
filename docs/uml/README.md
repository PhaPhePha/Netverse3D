# Bộ Khung Sơ Đồ UML v1 – Netverse3D (`docs/uml/`)

- **Mã công việc Jira:** `KAN-16` (Milestone 1 – Sprint 1)
- **Người khởi tạo khung chuẩn:** Phan Gia Huy (`051206009318`, Module 6 & QA Lead)
- **Phạm vi áp dụng:** Bắt buộc cho cả **6 Full-Stack Modules** xuyên suốt `M1 → M6`.

---

## 1. Cấu Trúc Tài Liệu UML Trong Thư Mục

| Tệp tài liệu | Mục đích | Người chịu trách nhiệm |
| :--- | :--- | :--- |
| [use-case-overview.md](./use-case-overview.md) | Sơ đồ Use Case tổng thể hệ thống (`UC-01` → `UC-24`) & bảng truy xuất sang `FR` | Phan Gia Huy |
| [module-uml-template.md](./module-uml-template.md) | Mẫu chuẩn bắt buộc cho từng Module (Use Case, Sequence, State/Class, Boundary Checklist) | Cả 6 thành viên sao chép |
| [mod6-ai-assistant-uml.md](./mod6-ai-assistant-uml.md) | Tài liệu UML hoàn chỉnh đầu tiên làm mẫu tham chiếu cho **Module 6 (AI/TTS)** | Phan Gia Huy |
| `mod1-multiplayer-chat-uml.md` *(M2)* | UML chi tiết cho Module 1 (Game Service Go, Seat Lock, Reconnect) | Nguyễn Hoàng Pha |
| `mod2-world3d-builder-uml.md` *(M2–M4)* | UML chi tiết cho Module 2 (3D Engine, Asset, Grid World Builder) | Lê Hoàng Anh |
| `mod3-cafe-social-virtualpc-uml.md` *(M2–M3)* | UML chi tiết cho Module 3 (Café Business, Social, Virtual PC & Mini-game) | Lê Lý Phúc An |
| `mod4-auth-admin-uml.md` *(M2–M3)* | UML chi tiết cho Module 4 (Auth/RBAC & Admin Moderation) | Nguyễn Quốc Huy |
| `mod5-payment-ops-uml.md` *(M2–M3)* | UML chi tiết cho Module 5 (PayOS QR, Webhook Idempotency, Expiry Worker) | Tô Nguyễn Khải |

---

## 2. Quy Ước Vẽ Sơ Đồ Mermaid Chuẩn GitHub

Để toàn bộ sơ đồ hiển thị sạch trên GitHub, VS Code và bộ hồ sơ bảo vệ:
1. **Chỉ dùng các loại sơ đồ được hỗ trợ chuẩn:** `flowchart LR`/`TD`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`.
2. **Bọc dấu ngoặc kép cho nhãn có ký tự đặc biệt:** Ví dụ `UC01["UC-01: Đăng ký / Đăng nhập (JWT)"]` thay vì `UC01[UC-01: Đăng ký / Đăng nhập (JWT)]`.
3. **Không dùng thẻ HTML (`<br/>`, `<b>`) bên trong nhãn node:** Viết nhãn ngắn gọn trên 1 dòng hoặc dùng ký tự `\n` trong chuỗi được trích dẫn nếu cần xuống dòng.
4. **Đặt tên định danh khớp 100% mã nguồn:**
   - Tên Service, Cổng, Endpoint REST/WS/gRPC, Kafka Topic, Redis Key và tên bảng PostgreSQL phải trùng khớp với `packages/contracts/` và `infra/gateway/nginx.conf`.
5. **Mỗi Sequence Diagram cần có đủ 2 nhánh:**
   - Luồng thành công (Happy Path).
   - Luồng lỗi / biên (như `SEAT_TAKEN`, `ENTITLEMENT_REQUIRED`, `AI_QUEUE_FULL`, `AI_TIMEOUT`, `INVALID_SIGNATURE`).

---

## 3. Lộ Trình Hoàn Thiện Theo Milestone

- **Cuối M1:** Chốt `use-case-overview.md`, `module-uml-template.md` và `mod6-ai-assistant-uml.md`.
- **Cuối M2 – M3:** Mỗi thành viên tạo/cập nhật file `mod<k>-*-uml.md` tương ứng với các API và WS/Kafka thực tế đã implement.
- **Cuối M5 (Feature Freeze):** Đối chiếu 100% giữa sơ đồ UML, `SRS-v1.md` và code đã chạy trong `docker compose up` để chuẩn bị bảo vệ Tuần 12.

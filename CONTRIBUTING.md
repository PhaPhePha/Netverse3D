# Quy Tắc Đóng Góp Mã Nguồn & Quản Lý Jira – Netverse3D

Tài liệu này áp dụng bắt buộc cho cả **6 thành viên** trong suốt **12 tuần (6 Sprints)** để đảm bảo Monorepo luôn build xanh, tự động liên kết với bảng **Jira** và không xảy ra xung đột code (merge conflict) trước các đợt Review.

---

## 1. Quy trình làm việc chuẩn cho mỗi Task trên Jira

1. **Nhận Task trên Jira:** Chuyển trạng thái thẻ Jira của mình sang **`In Progress`** và ghi nhớ mã thẻ (ví dụ: `KAN-102`).
2. **Tạo nhánh từ `develop` mới nhất:**
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feat/<ten>/<MA-JIRA>-mo-ta-ngan
   ```
3. **Code trong đúng phạm vi Module của mình** -> Chạy kiểm tra build/test ở máy local -> Mở **Pull Request (PR)** hướng vào nhánh **`develop`** (TUYỆT ĐỐI không mở PR thẳng vào `main`, trừ đợt chốt Release Milestone của Nhóm trưởng).
4. **Đợi GitHub Actions CI báo Xanh** + có ít nhất **01 thành viên khác Approve** -> Merge (ưu tiên **Squash and merge** để lịch sử Git gọn sạch) -> Kéo thẻ Jira sang **`Done`**.

---

## 2. Quy chuẩn Đặt tên Nhánh, Commit & PR (Tự động nối Jira)

> **Lưu ý quan trọng:** Luôn đặt **Mã thẻ Jira viết hoa** (`KAN-xxx`) ở cả **Tên nhánh**, **Commit message** và **Tiêu đề PR** để Jira tự động gắn link code vào từng ticket khi giảng viên kiểm tra!

### Đặt tên nhánh (Branch Naming)
Cấu trúc: `<loai>/<ten-khong-dau>/<MA-JIRA>-<mo-ta-kebab-case>`

- `feat/hoanganh/KAN-102-poc-instanced-mesh` *(Tính năng mới)*
- `fix/khai/KAN-305-payos-webhook-signature` *(Sửa lỗi)*
- `docs/giahuy/KAN-106-srs-usecase-ai` *(Cập nhật tài liệu / sơ đồ UML)*
- `chore/pha/KAN-101-update-ws-contract` *(Cấu hình, hạ tầng, hợp đồng chung)*
- `test/giahuy/KAN-506-k6-payos-replay` *(Kịch bản kiểm thử / Stress Test)*

### Quy chuẩn Commit Message (Conventional Commits)
Cấu trúc: `<loai>(<MA-JIRA>): <mô tả ngắn gọn bằng tiếng Việt hoặc tiếng Anh>`

Ví dụ đúng:
- `feat(KAN-12): cài đặt đăng nhập JWT và phân quyền RBAC cho auth-user`
- `feat(KAN-24): bổ sung kiểm tra va chạm lưới mặt bằng tiệm Net phía server`
- `fix(KAN-18): tự động nhả khóa ghế Redis khi ngắt kết nối WebSocket`

### Tiêu đề Pull Request
Cấu trúc: `[<MA-JIRA>] <Tên Module viết tắt>: <Mô tả rõ kết quả của PR>`
- Ví dụ: `[KAN-305] Mod5-Payment: Xác thực HMAC PayOS Webhook & chống cộng trùng Entitlement`

---

## 3. Ranh giới Thư mục Monorepo (Chống giẫm chân nhau)

Mỗi thành viên tự chủ trên thư mục Module đứng tên vấn đáp của mình. **Nếu cần sửa file nằm ngoài phạm vi của mình, bắt buộc phải nhắn báo và tag chủ sở hữu thư mục đó vào review PR:**

| Khu vực nhạy cảm / Thư mục | Chủ sở hữu duyệt thay đổi | Quy tắc bắt buộc |
| :--- | :--- | :--- |
| `packages/contracts/**` | **Nguyễn Hoàng Pha (NT)** | Không tự ý đổi tên trường JSON/WS/JWT làm gãy code người khác. |
| `docker-compose.yml`, `infra/**`, `.github/**` | **Tô Nguyễn Khải & Hoàng Pha** | Nếu thêm biến môi trường mới, **bắt buộc** cập nhật `.env.example`. |
| `apps/web-client/src/App.tsx` & `package.json` | **Lê Lý Phúc An & Hoàng Pha** | Cài thêm thư viện npm mới phải thảo luận trước để tránh phình bundle. |
| `services/business-nest/src/app.module.ts` & DB Schema gốc | **Nguyễn Quốc Huy** | Mỗi lần sửa bảng DB phải đi kèm file Migration hợp lệ. |
| `services/game-go/**` & `mod1-multiplayer-chat/` | **Nguyễn Hoàng Pha** | Giữ chuẩn room capacity = 100 & không nhét tác vụ blocking vào game loop. |
| `mod2-world3d-builder/` & `builder-asset/` | **Lê Hoàng Anh** | Không commit file `.glb` nặng (> 3MB/file) trực tiếp vào Git; lưu qua MinIO. |
| `mod3-cafe-social-virtualpc/` & `cafe-social-package/` | **Lê Lý Phúc An** | Giữ giao diện thống nhất tiếng Việt và tương thích màn hình Mobile/PWA. |
| `services/admin-nest/**` & `mod4-auth-admin/` | **Nguyễn Quốc Huy** | Mọi API Admin bắt buộc gắn Guard kiểm tra đúng `role === 'ADMIN'`. |
| `services/payment-nest/**` & `mod5-payment-ops/` | **Tô Nguyễn Khải** | Mọi thay đổi PayOS phải giữ tính Idempotent (`Order != Entitlement`). |
| `services/ai-python/**`, `mod6-ai-assistant/` & `tools/stress-test/` | **Phan Gia Huy** | Luôn duy trì giới hạn Queue Concurrency và trả về đủ 4 chỉ số độ trễ AI. |

---

## 4. Năm Điều Cấm Kỵ Tuyệt Đối (Zero-Tolerance Rules)

1. **CẤM commit file `.env` hoặc khóa bí mật thật** (`PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `JWT_SECRET`, mật khẩu cá nhân) lên Git dưới mọi hình thức.
2. **CẤM push hoặc force-push (`git push -f`) trực tiếp lên `main` hoặc `develop`.**
3. **CẤM đẩy file nhị phân rác lên Git:** thư mục `node_modules/`, `.venv/`, model LLM `.gguf`/`.onnx`, hoặc kho model 3D `.glb`/âm thanh `.wav` dung lượng lớn (tất cả asset 3D và audio TTS phải đặt trên **MinIO**).
4. **CẤM merge PR khi GitHub Actions CI đang báo Đỏ.**
5. **CẤM để dồn code trên máy cá nhân quá 3–4 ngày không mở PR:** Mọi tính năng hoàn thành trong tuần phải được merge vào `develop` trước **19h00 Thứ Bảy hàng tuần** để cả nhóm chạy buổi ghép `docker compose up` định kỳ 30 phút.

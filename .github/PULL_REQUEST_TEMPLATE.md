## 1. Liên kết Jira & Tóm tắt thay đổi
- **Mã Ticket Jira:** `KAN-___`
- **Thuộc Module vấn đáp:** <!-- Đánh dấu [x] vào 1 ô -->
  - [ ] Mod 1 – Realtime Multiplayer, Seat Lock & Chat (Hoàng Pha)
  - [ ] Mod 2 – 3D Café Engine & World Builder (Hoàng Anh)
  - [ ] Mod 3 – Café Business, Social & Virtual PC / PWA (Phúc An)
  - [ ] Mod 4 – Auth/RBAC & Admin Moderation (Quốc Huy)
  - [ ] Mod 5 – PayOS Payment, Entitlement & Infra (Nguyễn Khải)
  - [ ] Mod 6 – Vietnamese AI/TTS & Stress Test / Docs (Gia Huy)

### Nội dung chính đã làm trong PR này:
- 
- 

---

## 2. Ảnh chụp màn hình / Kết quả test API (Nếu có thay đổi UI hoặc API)
<!-- Dán ảnh chụp giao diện, Swagger, Postman hoặc log terminal chứng minh code chạy tốt -->


---

## 3. Checklist tự kiểm tra bắt buộc trước khi xin Review
- [ ] Tên nhánh và tiêu đề PR đã gắn đúng mã thẻ Jira (`KAN-xxx`).
- [ ] Đã kéo code mới nhất từ `develop` về giải quyết hết xung đột (nếu có) và chạy build thành công ở máy local.
- [ ] **Bảo mật:** Không chứa file `.env`, khóa bí mật PayOS/JWT hay thông tin nhạy cảm trong code/log.
- [ ] **Dung lượng Git:** Không commit nhầm `node_modules`, `.venv`, model AI hay file `.glb`/audio nặng lên Git.
- [ ] *(Nếu có thêm biến môi trường)* Đã cập nhật đầy đủ vào file `.env.example`.
- [ ] *(Nếu có sửa bảng Database hoặc API Contract)* Đã đính kèm Migration script / cập nhật Swagger và thông báo cho thành viên liên quan.

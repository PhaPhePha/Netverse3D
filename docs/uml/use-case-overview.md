# Sơ Đồ Use Case Tổng Thể Hệ Thống – Netverse3D (v1.0)

- **Mã công việc Jira:** `KAN-16` (Milestone 1 – Sprint 1)
- **Liên kết đặc tả:** [SRS-v1.md](../srs/SRS-v1.md)

---

## 1. Sơ Đồ Use Case Tổng Thể (3 Nhóm Tác Nhân Chính & 2 Hệ Thống Ngoài)

```mermaid
flowchart LR
    Player(["Người chơi - PLAYER"])
    Owner(["Chủ tiệm Net - OWNER"])
    Admin(["Quản trị viên - ADMIN"])
    PayOS(["Hệ thống PayOS"])
    Ollama(["Local Ollama & Piper TTS"])

    subgraph Netverse3D["Hệ thống Netverse3D"]
        direction TB

        subgraph Mod4Auth["Mod 4: Identity, RBAC & Admin"]
            UC01["UC-01: Đăng ký, Đăng nhập & Refresh JWT"]
            UC02["UC-02: Quản lý hồ sơ & Chọn Avatar"]
            UC17["UC-17: Duyệt tiệm Net & Thư viện Asset"]
            UC18["UC-18: Xử lý báo cáo vi phạm & Khóa tài khoản/tiệm"]
            UC19["UC-19: Cấu hình Quota/Hạn mức & Tra cứu Audit Logs"]
        end

        subgraph Mod3Biz["Mod 3: Café Discovery, Social & Virtual PC"]
            UC03["UC-03: Khám phá danh sách tiệm Net & Chỗ trống"]
            UC08["UC-08: Mở Máy tính ảo & Chơi 1 Mini-game 2D"]
            UC09["UC-09: Kết bạn, Tương tác đồ ăn/uống & Báo cáo vi phạm"]
            UC12["UC-12: Tạo/Sửa hồ sơ tiệm & Đóng/Mở cửa"]
            UC13["UC-13: Cấu hình gói thuê máy ảo & Kho vật phẩm"]
            UC14["UC-14: Xem thống kê lượt khách & Doanh thu"]
        end

        subgraph Mod1RT["Mod 1: Realtime Multiplayer & Seat Lock"]
            UC04["UC-04: Vào/Rời phòng 3D & Đồng bộ di chuyển 100 CCU"]
            UC05["UC-05: Chiếm/Nhả khóa ghế độc quyền Redis"]
            UC06["UC-06: Chat chữ trong phòng & Khôi phục kết nối 30s"]
        end

        subgraph Mod23D["Mod 2: 3D Engine & World Builder"]
            UC07["UC-07: Điều khiển Avatar 3D PC/Mobile & Xem đồ họa LOD"]
            UC10["UC-10: Thiết kế mặt bằng tiệm 3D trên lưới 90 độ"]
            UC11["UC-11: Lưu nháp & Xuất bản Layout kiểm tra hợp lệ"]
        end

        subgraph Mod5Pay["Mod 5: Thanh toán PayOS & Entitlement"]
            UC15["UC-15: Tạo đơn QR PayOS & Mua gói thuê máy ảo"]
            UC16["UC-16: Xác thực Webhook HMAC & Cấp/Gia hạn/Thu hồi quyền"]
            UC20["UC-20: Đối soát giao dịch & Giám sát sức khỏe dịch vụ"]
        end

        subgraph Mod6AI["Mod 6: Trợ lý AI Tiếng Việt & TTS"]
            UC21["UC-21: Chat Trợ lý AI tiếng Việt & Nghe giọng đọc TTS"]
            UC22["UC-22: Theo dõi hàng đợi & Hủy/Timeout yêu cầu AI"]
            UC23["UC-23: Kiểm soát hạn ngạch AI & Ghi 4 chỉ số độ trễ"]
        end
    end

    Player --> UC01
    Player --> UC02
    Player --> UC03
    Player --> UC04
    Player --> UC05
    Player --> UC06
    Player --> UC07
    Player --> UC08
    Player --> UC09
    Player --> UC15
    Player --> UC21
    Player --> UC22

    Owner --> UC01
    Owner --> UC10
    Owner --> UC11
    Owner --> UC12
    Owner --> UC13
    Owner --> UC14

    Admin --> UC01
    Admin --> UC17
    Admin --> UC18
    Admin --> UC19
    Admin --> UC20

    UC15 -.-> PayOS
    PayOS -.-> UC16
    UC21 -.-> Ollama
    UC21 -.-> UC23
```

---

## 2. Danh Mục Use Case Tổng Thể (`UC-01` → `UC-23`)

| Mã UC | Tên Use Case | Tác nhân chính | Module | Ánh xạ `FR` trong SRS | Mốc hoàn thành |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-01` | Đăng ký, Đăng nhập & Refresh JWT | Player, Owner, Admin | Mod 4 | `FR-M4-01`, `FR-M4-02` | M2 |
| `UC-02` | Quản lý hồ sơ & Chọn Avatar mẫu | Player, Owner | Mod 3 / Mod 4 | `FR-M3-01`, `FR-M4-02` | M2 |
| `UC-03` | Khám phá danh sách tiệm Net & số người online | Player | Mod 3 | `FR-M3-02` | M2 |
| `UC-04` | Vào/Rời phòng 3D & đồng bộ vị trí 100 CCU | Player | Mod 1 | `FR-M1-01`, `FR-M1-02` | M2 |
| `UC-05` | Chiếm/Nhả khóa ghế độc quyền trên Redis | Player | Mod 1 | `FR-M1-03` | M3 |
| `UC-06` | Chat chữ trong phòng & khôi phục phiên 30s | Player | Mod 1 | `FR-M1-04`, `FR-M1-05` | M3 |
| `UC-07` | Điều khiển Avatar 3D PC/Mobile & chế độ đồ họa | Player | Mod 2 | `FR-M2-01`, `FR-M2-02`, `FR-M2-05` | M2 → M5 |
| `UC-08` | Mở Máy tính ảo (khi có Entitlement) & chơi 1 Mini-game 2D | Player | Mod 3 + Mod 1 | `FR-M3-03`, `FR-M3-04` | M3 |
| `UC-09` | Kết bạn, tương tác đồ ăn/uống & báo cáo vi phạm | Player | Mod 3 | `FR-M3-05`, `FR-M3-06` | M3 |
| `UC-10` | Thiết kế mặt bằng 3D theo lưới 90 độ | Owner | Mod 2 | `FR-M2-03` | M4 |
| `UC-11` | Lưu nháp & xuất bản Layout qua kiểm tra server | Owner | Mod 2 | `FR-M2-04` | M4 |
| `UC-12` | Tạo/Sửa thông tin tiệm Net & mở/đóng cửa tiệm | Owner | Mod 3 | `FR-M3-07` | M2 → M4 |
| `UC-13` | Cấu hình gói thuê máy ảo & kho đồ ăn/uống | Owner | Mod 3 | `FR-M3-08` | M4 |
| `UC-14` | Xem lịch sử thuê máy, lượt khách & doanh thu | Owner | Mod 3 | `FR-M3-09` | M4 |
| `UC-15` | Tạo đơn thanh toán QR PayOS cho gói thuê | Player, PayOS | Mod 5 | `FR-M5-01` | M2 → M3 |
| `UC-16` | Xác thực HMAC Webhook, cấp/cộng dồn & thu hồi Entitlement | PayOS, System | Mod 5 | `FR-M5-02`, `FR-M5-03`, `FR-M5-04` | M3 → M4 |
| `UC-17` | Duyệt tiệm Net mới & thư viện Asset 3D | Admin | Mod 4 | `FR-M4-03` | M4 |
| `UC-18` | Tiếp nhận báo cáo vi phạm & khóa/mở khóa user/tiệm | Admin | Mod 4 | `FR-M4-04` | M3 → M4 |
| `UC-19` | Cấu hình hạn mức hệ thống & tra cứu Audit Logs | Admin | Mod 4 | `FR-M4-05` | M4 → M5 |
| `UC-20` | Đối soát thanh toán PayOS & theo dõi sức khỏe 5 Services | Admin | Mod 5 | `FR-M5-05` | M4 → M5 |
| `UC-21` | Gửi câu hỏi AI tiếng Việt & phát âm thanh Piper TTS | Player, Ollama/Piper | Mod 6 | `FR-M6-01`, `FR-M6-02` | M3 |
| `UC-22` | Theo dõi vị trí hàng đợi, timeout & hủy job AI | Player | Mod 6 | `FR-M6-03` | M2 → M3 |
| `UC-23` | Kiểm tra Entitlement/Quota AI & đo 4 chỉ số độ trễ | System, Admin | Mod 6 | `FR-M6-04`, `FR-M6-05` | M4 |

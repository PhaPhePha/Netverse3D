# Tài Liệu Kỹ Thuật Netverse3D (`docs/`)

Thư mục lưu trữ tài liệu kỹ thuật đồng bộ trực tiếp với mã nguồn qua từng Milestone (M1 → M6):

1. **[Kiến trúc Tổng thể & Quy tắc Nghiệp vụ v1 (`architecture.md`)](./architecture.md)** *(M1 – `KAN-11` – Nguyễn Hoàng Pha)*
   - Sơ đồ 5 Microservices, API Gateway, 3 Logical Schemas PostgreSQL, Redis, Redpanda/Kafka và MinIO.
   - Quy tắc nghiệp vụ cốt lõi: `Order ≠ Entitlement ≠ Seat Occupancy`, khóa ghế Redis & Reconnect 30s, phòng 100 CCU @ 20Hz.
   - Ma trận định tuyến REST/WS/gRPC/Kafka và ngưỡng nghiệm thu NFR.
2. **Đặc tả Yêu cầu Phần mềm (`SRS`) & Sơ đồ UML 6 Modules** *(M1 → M6 – Phan Gia Huy chủ trì cùng 5 thành viên)*
3. **Báo cáo Đánh giá Hiệu năng & Kết quả 4 Bài Stress Test** *(M5 → M6 – Phan Gia Huy, Hoàng Pha, Hoàng Anh, Nguyễn Khải)*

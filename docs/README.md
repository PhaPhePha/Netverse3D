# Thư Mục Tài Liệu Kỹ Thuật Netverse3D (`docs/`)

Thư mục này lưu trữ toàn bộ hồ sơ phân tích, thiết kế, đặc tả yêu cầu, sơ đồ UML và báo cáo kiểm thử đồng bộ trực tiếp với mã nguồn Monorepo qua 6 Milestones (`M1 → M6`).

| Tài liệu | Đường dẫn | Phụ trách chính | Trạng thái |
| :--- | :--- | :--- | :--- |
| **1. Kiến trúc Tổng thể & Quy tắc Nghiệp vụ v1** | [architecture.md](./architecture.md) | Nguyễn Hoàng Pha (`091206012728` – NT) | Hoàn tất M1 (`KAN-11`) |
| **2. Đặc tả Yêu cầu Phần mềm (SRS v1.0)** | [srs/SRS-v1.md](./srs/SRS-v1.md) | Phan Gia Huy (QA Lead) + 5 TV | Khởi tạo M1 (`KAN-16`) |
| **3. Bộ Khung & Sơ đồ UML v1 (6 Modules)** | [uml/README.md](./uml/README.md) | Phan Gia Huy + 5 Chủ sở hữu Module | Khởi tạo M1 (`KAN-16`) |
| **4. Sơ đồ Use Case Tổng thể Hệ thống** | [uml/use-case-overview.md](./uml/use-case-overview.md) | Phan Gia Huy | Khởi tạo M1 (`KAN-16`) |
| **5. Template UML Chuẩn cho Từng Module** | [uml/module-uml-template.md](./uml/module-uml-template.md) | Phan Gia Huy | Khởi tạo M1 (`KAN-16`) |
| **6. Tài liệu UML Mẫu – Module 6 (AI/TTS)** | [uml/mod6-ai-assistant-uml.md](./uml/mod6-ai-assistant-uml.md) | Phan Gia Huy (`051206009318`) | Khởi tạo M1 (`KAN-16`) |
| **7. Báo cáo Benchmark Chốt Local LLM + TTS** | [benchmarks/ai-tts-benchmark-v1.md](./benchmarks/ai-tts-benchmark-v1.md) | Phan Gia Huy (`051206009318`) | Hoàn tất M1 (`KAN-16`) |
| **8. Dữ liệu Đo kiểm Thô (JSON)** | [benchmarks/ai-tts-benchmark-raw.json](./benchmarks/ai-tts-benchmark-raw.json) | Phan Gia Huy (`051206009318`) | Hoàn tất M1 (`KAN-16`) |
| **9. Bộ Kịch Bản Kiểm Thử M2 (Review 1)** | [testing/M2-test-cases.md](./testing/M2-test-cases.md) | Phan Gia Huy (`051206009318`) | Hoàn tất M2 (`KAN-22`) |

## Quy Ước Cập Nhật Tài Liệu (M1 → M6)

1. **M1 (Sprint 1):** Khóa kiến trúc tổng thể `architecture.md` (`KAN-11`), khung `SRS v1.0`, Use Case tổng thể, Template UML cho 6 Modules và Báo cáo chốt mô hình AI/TTS (`KAN-16`).
2. **M2 – M4 (Sprint 2 – 4):** Chủ sở hữu từng Module bổ sung/cập nhật sơ đồ Sequence, State và Class/ERD chi tiết theo đúng code thực tế vào `docs/uml/mod<1..6>-*.md`.
3. **M5 – M6 (Sprint 5 – 6):** Đóng băng tính năng cuối Tuần 10, cập nhật số liệu 4 bài Stress Test vào báo cáo đánh giá hiệu năng và đối chiếu 100% ma trận truy xuất (RTM) trước khi bảo vệ.

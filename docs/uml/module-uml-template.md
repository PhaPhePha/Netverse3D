# Template UML Chuẩn Cho Từng Module (`Module k`)

> **Hướng dẫn sử dụng:** Chủ sở hữu từng Module (`Mod 1` → `Mod 6`) sao chép file này thành `docs/uml/mod<k>-<ten-module>-uml.md` và điền đầy đủ trước các mốc Review (M2, M4, M5). Xem tài liệu mẫu hoàn chỉnh tại [mod6-ai-assistant-uml.md](./mod6-ai-assistant-uml.md).

---

## 1. Thông Tin Sở Hữu Module

| Trường | Giá trị cần điền |
| :--- | :--- |
| **Tên Module** | `Module <k>: <Tên Module>` |
| **Người đứng tên vấn đáp** | `<Họ tên – MSSV>` |
| **Thư mục Frontend** | `apps/web-client/src/modules/mod<k>-.../` |
| **Thư mục Backend** | `services/<service-name>/...` |
| **Dữ liệu sở hữu (PG / Redis / MinIO)** | `<Liệt kê đúng bảng/key/bucket theo architecture.md>` |
| **Liên kết Yêu cầu SRS** | `<Danh sách FR-Mk-xx và NFR liên quan>` |

---

## 2. Sơ Đồ Use Case Chi Tiết Của Module

```mermaid
flowchart LR
    Actor1(["Tác nhân chính"])
    Ext(["Hệ thống / Service liên quan"])

    subgraph ModuleScope["Phạm vi Module k"]
        UC_A["UC-xx: Tên Use Case A"]
        UC_B["UC-yy: Tên Use Case B"]
    end

    Actor1 --> UC_A
    Actor1 --> UC_B
    UC_A -.-> Ext
```

### Bảng Đặc Tả Use Case Trọng Tâm

| Mục | Nội dung |
| :--- | :--- |
| **Mã & Tên UC** | `UC-xx: <Tên Use Case>` |
| **Tác nhân** | `<PLAYER / OWNER / ADMIN / SYSTEM>` |
| **Tiền điều kiện (Preconditions)** | `<Ví dụ: Đã đăng nhập JWT; Đã có Entitlement ACTIVE; Đang ngồi ghế hợp lệ>` |
| **Luồng sự kiện chính (Main Flow)** | 1. `<Bước 1>` 2. `<Bước 2>` 3. `<Bước 3>` |
| **Luồng ngoại lệ (Alternative / Error Flows)** | `A1: <Lỗi xác thực / Tranh chấp / Timeout -> Trả mã lỗi ApiErrorCode hoặc WS_ERROR>` |
| **Hậu điều kiện (Postconditions)** | `<Trạng thái DB, Redis, Kafka hoặc MinIO sau khi kết thúc>` |

---

## 3. Sơ Đồ Tuần Tự (Sequence Diagram)

> Bắt buộc thể hiện rõ luồng End-to-End: `UI -> API Gateway (:8080) -> Service -> DB/Redis/Kafka/gRPC` và có ít nhất 1 khối `alt` xử lý lỗi biên.

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng (Web Client)
    participant GW as API Gateway (:8080)
    participant SVC as Service Phụ trách
    participant STORE as PostgreSQL / Redis

    U->>GW: Request (REST hoặc WS + JWT)
    GW->>SVC: Forward Request
    SVC->>STORE: Kiểm tra trạng thái & Thực thi nghiệp vụ
    alt Hợp lệ
        STORE-->>SVC: Kết quả thành công
        SVC-->>U: ApiSuccessResponse (200/201)
    else Vi phạm điều kiện / Lỗi nghiệp vụ
        STORE-->>SVC: Từ chối / Conflict
        SVC-->>U: ApiErrorResponse (4xx với mã lỗi chuẩn)
    end
```

---

## 4. Sơ Đồ Trạng Thái Hoặc Lớp Nghiệp Vụ (State / Class Diagram)

```mermaid
stateDiagram-v2
    [*] --> INITIAL
    INITIAL --> ACTIVE: Sự kiện kích hoạt
    ACTIVE --> COMPLETED: Hoàn tất hợp lệ
    ACTIVE --> FAILED: Lỗi hoặc quá hạn
    COMPLETED --> [*]
    FAILED --> [*]
```

---

## 5. Ranh Giới Giao Tiếp & Hợp Đồng Dữ Liệu

- **REST Endpoints / WS Events sở hữu:**
  - `<Liệt kê prefix route qua Gateway :8080 hoặc tên gói tin ClientWsEvent/ServerWsEvent>`
- **Kafka Events (Publish / Consume):**
  - `<Liệt kê topic trong packages/contracts/events/kafka-events.ts hoặc ghi Không áp dụng>`
- **gRPC / Redis Keys sử dụng:**
  - `<Liệt kê key theo REDIS_KEYS>`

---

## 6. Checklist Tự Kiểm Tra Trước Bảo Vệ

- [ ] Toàn bộ Use Case trong module ánh xạ được tới mã `FR` trong [SRS-v1.md](../srs/SRS-v1.md).
- [ ] Tên bảng DB, tên trường JSON/WS, mã lỗi khớp 100% với `packages/contracts/`.
- [ ] Sơ đồ Sequence có thể hiện xử lý lỗi/cạnh tranh (conflict, timeout, unauthorized, idempotency).
- [ ] Đã có test tự động (Unit/Integration/Stress Test) chứng minh luồng chính và luồng lỗi hoạt động đúng.

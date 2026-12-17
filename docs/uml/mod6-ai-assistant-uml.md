# Tài Liệu UML Chi Tiết – Module 6: Trợ Lý AI Tiếng Việt & TTS (`mod6-ai-assistant`)

- **Mã công việc Jira:** `KAN-16` (Tài liệu mẫu tham chiếu cho toàn nhóm từ M1)
- **Người sở hữu & đứng tên vấn đáp:** Phan Gia Huy (`051206009318`)
- **Phạm vi mã nguồn:**
  - Frontend: `apps/web-client/src/modules/mod6-ai-assistant/`
  - Backend: `services/ai-python/` (`:4004`, qua Gateway `:8080/api/ai/*`)
  - Stress Test & Docs: `tools/stress-test/`, `docs/`
- **Dữ liệu sở hữu:**
  - Redis: `ai:queue:*`, `ai:quota:{userId}:{YYYY-MM-DD}`
  - MinIO Bucket: `netverse-tts-audio` (file âm thanh `.wav` sinh bởi Piper TTS)
  - DB / Log: `ai_requests` (telemetry 4 chỉ số trễ AI)
- **Liên kết SRS:** `FR-M6-01` → `FR-M6-05`, `NFR-06`, `NFR-07` trong [SRS-v1.md](../srs/SRS-v1.md)

---

## 1. Sơ Đồ Use Case Chi Tiết (Module 6)

```mermaid
flowchart LR
    Player(["Người chơi - PLAYER"])
    Admin(["Quản trị viên - ADMIN"])
    Ollama(["Host Ollama: Qwen2.5-3B"])
    MinIO(["MinIO: netverse-tts-audio"])
    Redis(["Redis: Quota & Entitlement"])

    subgraph Mod6["Module 6: Vietnamese AI & TTS Service (:4004)"]
        UC21["UC-21: Chat AI tiếng Việt & Phát giọng đọc Piper TTS"]
        UC22["UC-22: Theo dõi hàng đợi, Timeout & Hủy yêu cầu AI"]
        UC23["UC-23: Kiểm tra Entitlement, Quota ngày & Đo 4 chỉ số trễ"]
        UC24["UC-24: Kiểm tra trạng thái hàng đợi /health"]
    end

    Player --> UC21
    Player --> UC22
    Admin --> UC24
    UC21 --> UC23
    UC21 -.-> Ollama
    UC21 -.-> MinIO
    UC23 -.-> Redis
```

### Đặc Tả Use Case Trọng Tâm

| Mục | `UC-21`: Chat Trợ lý AI tiếng Việt & Phát giọng đọc TTS | `UC-22`: Theo dõi hàng đợi & Hủy yêu cầu AI |
| :--- | :--- | :--- |
| **Tác nhân** | `PLAYER` (đang ngồi ghế có Entitlement còn hạn) | `PLAYER` |
| **Tiền điều kiện** | JWT hợp lệ; đang ngồi ghế tại `cafeId`; `entitlement:{cafeId}:{userId}` còn hiệu lực; chưa vượt `AI_USER_DAILY_QUOTA`. | Có `jobId` đang ở trạng thái `QUEUED` hoặc `PROCESSING` thuộc sở hữu user. |
| **Luồng chính** | 1. Client gửi `POST /api/ai/chat` (`cafeId`, `seatId`, `prompt`, `enableTts`).<br/>2. AI Service xác thực JWT, kiểm tra Entitlement trên Redis và tăng bộ đếm `ai:quota:{userId}:{YYYY-MM-DD}`.<br/>3. Đưa job vào hàng đợi `asyncio.Semaphore(AI_MAX_CONCURRENT_JOBS)`.<br/>4. Khi có slot, gọi Ollama streaming (`qwen2.5:3b`), ghi nhận `queue_delay_ms`, `ttft_ms`, `total_answer_ms`.<br/>5. Nếu `enableTts = true`, gọi Piper (`vi_VN-vais1000-medium`) sinh `.wav`, upload lên `netverse-tts-audio`, ghi nhận `tts_generation_ms`.<br/>6. Trả về `replyText`, `ttsAudioUrl` và đủ 4 chỉ số `metrics`. | 1. UI hiển thị vị trí chờ hàng đợi (`queuePosition`).<br/>2. Nếu người chơi bấm Hủy hoặc đóng Máy ảo, Client gửi `POST /api/ai/jobs/{jobId}/cancel`.<br/>3. Server đánh dấu job là `CANCELLED`, ngắt stream Ollama (nếu đang chạy) và giải phóng slot hàng đợi. |
| **Luồng lỗi** | `ENTITLEMENT_REQUIRED` (403), `AI_QUOTA_EXCEEDED` (429), `AI_QUEUE_FULL` (429), `AI_TIMEOUT` (504 khi quá `AI_REQUEST_TIMEOUT_SEC=30s`). | Job đã `COMPLETED` hoặc không thuộc `userId` -> trả `RESOURCE_NOT_FOUND` hoặc `FORBIDDEN_ROLE`. |
| **Hậu điều kiện** | Ghi log 4 chỉ số trễ AI; lưu file `.wav` trên MinIO (nếu bật TTS); giữ nguyên Game Loop 20Hz không bị nghẽn. | Job chuyển sang `CANCELLED`; không đẩy audio rác lên MinIO. |

---

## 2. Sơ Đồ Tuần Tự End-to-End (`POST /api/ai/chat` & Cancel/Timeout)

```mermaid
sequenceDiagram
    autonumber
    actor P as Người chơi (Virtual PC UI)
    participant GW as Nginx Gateway (:8080)
    participant AI as AI Service (FastAPI :4004)
    participant RD as Redis (:6379)
    participant OL as Ollama (:11434 / Qwen2.5-3B)
    participant TTS as Piper TTS (vi_VN ONNX)
    participant S3 as MinIO (netverse-tts-audio)

    P->>GW: POST /api/ai/chat (Bearer JWT, cafeId, seatId, prompt, enableTts)
    GW->>AI: Proxy /chat (rate limit 2 req/s, burst 5)
    AI->>AI: Verify JWT HS256 & Validate Prompt (1..1000 chars)
    AI->>RD: GET entitlement:{cafeId}:{userId} & INCR ai:quota:{userId}:{date}

    alt Chưa có Entitlement hoặc Hết Quota ngày
        RD-->>AI: Nil hoặc vượt AI_USER_DAILY_QUOTA
        AI-->>P: 403/429 ApiErrorResponse (ENTITLEMENT_REQUIRED / AI_QUOTA_EXCEEDED)
    else Đủ điều kiện thực thi
        AI->>AI: Enqueue vào Semaphore(AI_MAX_CONCURRENT_JOBS) & bắt đầu t_enqueue
        Note over AI: Chờ slot rảnh (giới hạn hàng đợi tránh treo máy)

        alt Quá thời gian chờ/xử lý (30s) hoặc User gọi Cancel
            AI-->>P: 504 AI_TIMEOUT hoặc status CANCELLED
        else Nhận được slot Worker
            AI->>OL: POST /api/chat (stream=true, model=qwen2.5:3b)
            Note over AI,OL: Ghi queue_delay_ms = t_start - t_enqueue
            OL-->>AI: First Token Chunk
            Note over AI: Ghi ttft_ms = t_first_token - t_start
            OL-->>AI: Remaining Tokens (done=true)
            Note over AI: Ghi total_answer_ms = t_llm_done - t_start

            opt enableTts == true
                AI->>TTS: Synthesize Vietnamese WAV (vi_VN-vais1000-medium)
                AI->>S3: PutObject audio/{jobId}.wav & tạo URL tải
                Note over AI,S3: Ghi tts_generation_ms = t_tts_done - t_llm_done
            end

            AI-->>P: 200 ApiSuccessResponse (replyText, ttsAudioUrl, 4 metrics)
        end
    end
```

---

## 3. Sơ Đồ Trạng Thái Vòng Đời AI Job (`stateDiagram-v2`)

Khớp 100% với enum `AiAssistantJobResponseDto.status` trong `packages/contracts/api/rest-api-contract.ts`:

```mermaid
stateDiagram-v2
    [*] --> QUEUED: Nhận request hợp lệ & vào hàng đợi
    QUEUED --> PROCESSING: Semaphore cấp slot suy luận
    QUEUED --> CANCELLED: Người chơi hủy khi đang chờ
    QUEUED --> TIMEOUT: Quá AI_REQUEST_TIMEOUT_SEC khi chờ
    PROCESSING --> COMPLETED: Ollama + Piper TTS + MinIO thành công
    PROCESSING --> CANCELLED: Người chơi ngắt/hủy giữa chừng
    PROCESSING --> TIMEOUT: Ollama/TTS vượt 30s
    PROCESSING --> FAILED: Lỗi kết nối Ollama hoặc MinIO
    COMPLETED --> [*]
    CANCELLED --> [*]
    TIMEOUT --> [*]
    FAILED --> [*]
```

---

## 4. Sơ Đồ Lớp / Thành Phần Nội Bộ (`services/ai-python`)

```mermaid
classDiagram
    class AiController {
        +health() dict
        +chat(req: ChatPromptRequest, user: JwtClaims) AiAssistantJobResponseDto
        +getJobStatus(jobId: str, user: JwtClaims) AiAssistantJobResponseDto
        +cancelJob(jobId: str, user: JwtClaims) dict
        +getQuota(user: JwtClaims) dict
    }

    class QuotaAndEntitlementGuard {
        -redis: RedisClient
        -dailyQuota: int
        +verifyEntitlement(userId: str, cafeId: str) bool
        +consumeDailyQuota(userId: str) int
    }

    class InferenceQueueManager {
        -semaphore: asyncio.Semaphore
        -maxConcurrent: int
        -timeoutSec: int
        -activeJobs: dict
        +submitAndWait(jobId: str, coro) tuple
        +cancel(jobId: str, userId: str) bool
    }

    class OllamaStreamClient {
        -baseUrl: str
        -modelName: str
        +streamChat(prompt: str, cancelEvent: Event) OllamaResult
    }

    class PiperTtsEngine {
        -voiceModel: str
        -voiceInstance: PiperVoice
        +synthesizeWav(text: str) bytes
    }

    class MinioAudioStorage {
        -bucketName: str
        +uploadWav(jobId: str, data: bytes) str
    }

    class AiLatencyMetrics {
        +float queue_delay_ms
        +float ttft_ms
        +float total_answer_ms
        +float tts_generation_ms
    }

    AiController --> QuotaAndEntitlementGuard
    AiController --> InferenceQueueManager
    InferenceQueueManager --> OllamaStreamClient
    InferenceQueueManager --> PiperTtsEngine
    InferenceQueueManager --> MinioAudioStorage
    AiController ..> AiLatencyMetrics
```

---

## 5. Ghi Chú Bảo Mật & Cô Lập Tải

1. **Tách biệt hoàn toàn khỏi Game Loop:** `Game Service (Go :4000)` không bao giờ gọi đồng bộ vào `AI Service (:4004)`. Toàn bộ luồng chat AI đi riêng qua REST `/api/ai/*` sau Nginx rate limit (`2 req/s`, `burst 5`).
2. **Không đặc quyền thực thi (Zero Tool Execution):** Output từ LLM chỉ là văn bản hội thoại (`replyText`) và âm thanh (`ttsAudioUrl`), không có quyền ghi vào DB, cấp Entitlement hay thay đổi trạng thái phòng 3D.
3. **Chính sách mở rộng M2–M6:** Theo kết quả đo thực tế tại [ai-tts-benchmark-v1.md](../benchmarks/ai-tts-benchmark-v1.md), trên máy chỉ dùng CPU cần cấu hình `AI_MAX_CONCURRENT_JOBS=1` (hoặc `2` khi có GPU rời) để đảm bảo không vượt ngưỡng `30s` timeout.

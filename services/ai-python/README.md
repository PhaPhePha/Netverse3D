# AI & Vietnamese TTS Service (Python FastAPI) – Module 6

- **Chủ sở hữu & Đứng tên vấn đáp:** Phan Gia Huy – `051206009318`
- **Cổng mặc định:** `:4004` (qua API Gateway `:8080/api/ai/*`)
- **Hạ tầng sử dụng:** Ollama Local LLM (`qwen2.5:3b` quantized), Piper Vietnamese TTS (`vi_VN-vais1000-medium`, tích hợp ở M3), Redis (Quota/Queue state + tự động fallback memory ở dev), MinIO bucket `netverse-tts-audio`

## 1. Yêu cầu Kỹ thuật & NFR Bắt buộc trong Đề cương
1. **Cô lập khỏi Game Loop:** Quá trình suy luận LLM và sinh giọng nói TTS chạy độc lập hoàn toàn; 100 người trong phòng **không** đồng nghĩa 100 job AI chạy cùng lúc.
2. **Hàng đợi FIFO & Giới hạn tải:** Worker pool giới hạn số job chạy song song (`AI_MAX_CONCURRENT_JOBS`), chặn backpressure khi đầy hàng đợi (`AI_MAX_QUEUE_SIZE` → `503 AI_QUEUE_FULL`), áp timeout (`AI_REQUEST_TIMEOUT_SEC` → `504 AI_TIMEOUT`) và hủy yêu cầu (khi `QUEUED` hoặc `PROCESSING`).
3. **An toàn bảo mật:** Mọi endpoint nghiệp vụ xác thực Bearer JWT `HS256` (`JWT_SECRET`). Output của AI chỉ là văn bản/âm thanh hội thoại, **tuyệt đối không** có quyền gọi hay thực thi bất kỳ hành động đặc quyền nào của game, tài khoản hay thanh toán.
4. **Đo tách biệt 4 chỉ số độ trễ trong mọi phản hồi job hoàn tất:**
   - `queueDelayMs`: Thời gian nằm chờ trong hàng đợi
   - `ttftMs`: Thời gian sinh ra token chữ đầu tiên (Time To First Token)
   - `totalAnswerMs`: Tổng thời gian hoàn thành câu trả lời văn bản
   - `ttsGenerationMs`: Thời gian chuyển văn bản thành file âm thanh tiếng Việt và đẩy lên MinIO (`0.0` ở M2 `mock`, kích hoạt ở M3)

## 2. Danh sách API Endpoints (M2)

| Method & Path | Xác thực | Mô tả |
| :--- | :---: | :--- |
| `GET /health` | Public | Flat JSON sức khỏe dịch vụ (khớp Docker healthcheck & 4 services khác) |
| `GET /status` | Public | Telemetry hàng đợi FIFO, số worker rảnh, backend (`redis`/`memory`) và bộ đếm |
| `POST /chat` | Bearer JWT | Gửi câu hỏi tiếng Việt (`asyncMode=false` chờ trả `200`; `asyncMode=true` trả `202` kèm `queuePosition`). Chấp nhận cả `camelCase` và `snake_case`. |
| `POST /jobs` | Bearer JWT | Đưa yêu cầu vào hàng đợi và trả `202 Accepted` ngay lập tức |
| `GET /jobs/{jobId}` | Bearer JWT (Owner / `ADMIN`) | Tra cứu trạng thái, vị trí chờ (`queuePosition`), kết quả và 4 chỉ số độ trễ |
| `POST /jobs/{jobId}/cancel` | Bearer JWT (Owner / `ADMIN`) | Hủy yêu cầu đang `QUEUED` hoặc `PROCESSING` |
| `GET /quota` | Bearer JWT | Xem hạn ngạch câu hỏi trong ngày (`ai:quota:{userId}:{YYYY-MM-DD}`) |

> Lưu ý M2: `ttsAudioUrl` tạm trả về trống (`None`) và chưa chặn cứng `ENTITLEMENT_REQUIRED` / `AI_QUOTA_EXCEEDED` cho tới khi PayOS Webhook (M3) và Enforcement Quota (M4) hoàn tất.

## 3. Biến Môi Trường Chính

| Biến | Mặc định | Ý nghĩa |
| :--- | :--- | :--- |
| `PORT` | `4004` | Cổng lắng nghe HTTP |
| `JWT_SECRET` | `change-me-in-local-env-...` | Khóa HS256 dùng chung với Business/Game/Payment/Admin |
| `REDIS_URL` | `redis://localhost:6379/0` | Redis lưu `ai:queue:*`, `ai:job:*`, `ai:quota:*` |
| `OLLAMA_BASE_URL` | `http://host.docker.internal:11434` | Địa chỉ Host Ollama |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Model Local LLM chốt từ benchmark `KAN-16` |
| `PIPER_VOICE_MODEL` | `vi_VN-vais1000-medium` | Voice Piper TTS chốt từ benchmark `KAN-16` |
| `AI_MAX_CONCURRENT_JOBS` | `2` | Số worker chạy song song tối đa (CPU-only nên đặt `1`) |
| `AI_MAX_QUEUE_SIZE` | `20` | Số job chờ tối đa trước khi trả `503 AI_QUEUE_FULL` |
| `AI_REQUEST_TIMEOUT_SEC` | `30` | Thời gian chờ + xử lý tối đa cho 1 job |
| `AI_USER_DAILY_QUOTA` | `20` | Hạn ngạch ngày hiển thị ở `/quota` |
| `AI_QUEUE_BACKEND` | `auto` | `auto` (ưu tiên Redis, fallback memory), `redis` hoặc `memory` |
| `AI_INFERENCE_MODE` | `mock` | `mock` (mặc định M2 ổn định trong Docker) hoặc `ollama` (streaming thật) |

## 4. Chạy với Docker Compose & Kiểm thử Local

```powershell
# 1. Chạy riêng Redis + AI Service bằng Docker Compose
docker compose up -d redis
docker compose --profile services up -d --build ai-service

# 2. Kiểm tra sức khỏe container
Invoke-RestMethod http://localhost:4004/health
Invoke-RestMethod http://localhost:4004/status

# 3. Chạy Local Development (không Docker)
cd services/ai-python
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 4004

# 4. Chạy Unit/Concurrency Tests & Ruff Lint
.venv\Scripts\python -m unittest discover -s tests -v
.venv\Scripts\ruff check --select E,F --ignore E501 app tests
```

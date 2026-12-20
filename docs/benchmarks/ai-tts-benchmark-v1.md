# Báo Cáo Khả Thi & Benchmark Chốt Local LLM + Vietnamese TTS (`v1.0`)

- **Mã công việc Jira:** `KAN-16` (Milestone 1 – Sprint 1)
- **Người thực hiện & chịu trách nhiệm:** Phan Gia Huy (`051206009318` – Module 6)
- **Dữ liệu đo kiểm gốc (Raw JSON):** [ai-tts-benchmark-raw.json](./ai-tts-benchmark-raw.json)
- **Script tái lập kiểm thử:** [benchmark_ai_tts.py](../../services/ai-python/benchmarks/benchmark_ai_tts.py)

---

## 1. Kết Luận Chốt Mô Hình & Cấu Hình Triển Khai

| Thành phần | Lựa chọn CHỐT (Primary) | Phương án dự phòng (Fallback) | Cơ sở quyết định từ đo kiểm thực tế |
| :--- | :--- | :--- | :--- |
| **Local LLM (Ollama)** | **`qwen2.5:3b`** (`Q4_K_M`, 3.1B, GGUF) | `qwen2.5:1.5b` (chỉ dùng cho máy < 8 GB RAM) | `qwen2.5:3b` trả lời **100% tiếng Việt tự nhiên, không lẫn tiếng Trung** ở 5/5 tình huống; `qwen2.5:1.5b` nhanh hơn (`21.37` vs `4.57 tok/s`) nhưng bị lẫn chữ Hán ở câu kỹ thuật (`双向通信...`). |
| **Vietnamese TTS (Piper)** | **`vi_VN-vais1000-medium`** (`22050 Hz` ONNX) | `vi_VN-vivos-x_low` (`16000 Hz` ONNX) | `vais1000-medium` đạt tốc độ sinh trung bình **`517.56 ms`** (`RTF = 0.08`, câu ngắn `197.11 ms < 0.3s`), chất lượng `22050 Hz` rõ hơn `16000 Hz`, peak RSS tương đương (`268.04 MB` vs `269.31 MB`). |
| **Giới hạn đồng thời & Timeout** | `AI_MAX_CONCURRENT_JOBS=1` (CPU-only) / `2` (có GPU) | `AI_REQUEST_TIMEOUT_SEC=45` (khi chạy CPU-only) | Trên CPU-only `i5-12450H`, `k=1` cho độ trễ từng câu nhanh nhất (`12.16s` vs `17.94s` ở `k=2`), nhưng batch 4 request ở `k=1` khiến request thứ 4 đợi `36.47s` (> 30s). Cần tách timeout suy luận hoặc đặt `45s` trên máy không GPU. |

---

## 2. Cấu Hình Máy Tham Chiếu & Môi Trường Đo

| Thông số | Giá trị đo được (`system_info`) |
| :--- | :--- |
| **CPU** | `12th Gen Intel(R) Core(TM) i5-12450H` (`8` physical cores / `12` logical processors) |
| **RAM hệ thống** | `15.7 GB` (`0.58 GB` available tại thời điểm bắt đầu đo; WSL2 Docker limit `7.607 GiB`) |
| **GPU** | `Intel(R) UHD Graphics` (GPU tích hợp, **không có NVIDIA CUDA** — toàn bộ LLM & TTS chạy **100% CPU**) |
| **Hệ điều hành** | `Windows-11-10.0.26300-SP0` |
| **Runtime** | Python `3.13.5`, `piper-tts 1.9.2`, `onnxruntime 1.32.0`, Ollama `0.40.19` (`ollama/ollama:latest`) |
| **Thời điểm đo** | `2026-12-17T14:12:57Z` (UTC) |

### Cách tái lập đo kiểm
```powershell
services/ai-python/.venv/Scripts/python.exe services/ai-python/benchmarks/benchmark_ai_tts.py `
  --models qwen2.5:3b qwen2.5:1.5b `
  --voices vi_VN-vais1000-medium vi_VN-vivos-x_low `
  --ollama-container netverse-ollama-bench `
  --output docs/benchmarks/ai-tts-benchmark-raw.json
```

---

## 3. Kết Quả Benchmark Local LLM (Ollama Streaming API)

Mỗi mô hình được đo độc lập sau khi unload mô hình trước đó (`keep_alive: 0`): 1 lượt warm-up (nạp model lạnh) + 5 câu hỏi tiếng Việt đặc trưng cho tiệm Net 3D (`num_predict = 128`, `temperature = 0.3`).

### 3.1. Bảng so sánh tổng hợp `qwen2.5:3b` vs `qwen2.5:1.5b`

| Chỉ số đo kiểm | `qwen2.5:3b` (`Q4_K_M`, 3.1B) | `qwen2.5:1.5b` (`Q4_K_M`, 1.5B) | Ghi chú |
| :--- | :---: | :---: | :--- |
| **Model size trên `/api/ps`** | `2,301.01 MB` (~2.25 GiB) | `1,302.89 MB` (~1.27 GiB) | `ps_context_length = 4096` |
| **VRAM sử dụng (`size_vram`)** | `0.0 MB` (CPU-only) | `0.0 MB` (CPU-only) | Toàn bộ trọng số nằm trên RAM |
| **Container RSS (Loaded / Peak)** | `4,460.54 MB` / `4,476.93 MB` | `4,426.75 MB` / `4,449.28 MB` | Container cấu hình `OLLAMA_NUM_PARALLEL=2`; idle sạch trước test: `418.30 MB` |
| **Warm-up Cold Load (`load_duration`)** | `23,387.32 ms` (total `37,457.41 ms`) | `13,489.17 ms` (total `20,855.19 ms`) | Chỉ xảy ra 1 lần ở request đầu tiên |
| **TTFT Mean / p95 (Steady-state)** | `1,679.58 ms` / `2,278.24 ms` | `320.03 ms` / `451.85 ms` | Độ trễ tới token chữ đầu tiên |
| **Total Answer Mean / p95** | `11,510.33 ms` / `15,134.15 ms` | `4,535.98 ms` / `6,745.98 ms` | Hoàn tất toàn câu trả lời (2–3 câu) |
| **Tốc độ sinh (`eval_tokens_per_sec`)** | `4.57 tok/s` (min `3.09`, max `5.35`) | `21.37 tok/s` (min `18.85`, max `25.02`) | Đo trực tiếp từ `eval_count / eval_duration` |
| **Chất lượng tiếng Việt (5/5 prompts)** | **5/5 thuần tiếng Việt, mạch lạc** | **4/5 đạt; 1/5 bị lẫn chữ Trung** | `1.5b` sinh `"WebSocket là một phiên giao tiếp có thể双向通信，允许多对通信。"` |

### 3.2. Chi tiết từng kịch bản prompt của `qwen2.5:3b`

| Kịch bản (`id`) | `ttft_ms` | `total_answer_ms` | `eval_count` (tokens) | `eval_tokens_per_sec` | Đánh giá đầu ra tiếng Việt |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `greeting` (Chào hỏi ngắn) | `1,291.03` | `13,910.42` | `39` | `3.09` | Tự nhiên, đúng ngữ cảnh Netverse3D |
| `game_tip` (Mẹo chơi cờ Caro) | `1,252.26` | `15,440.08` | `59` | `4.16` | Đủ 2 mẹo rõ ràng, câu hoàn chỉnh |
| `it_help` (WebSocket vs HTTP) | `1,371.00` | `8,151.72` | `36` | `5.32` | Chính xác kỹ thuật, không lẫn ngoại ngữ |
| `cafe_usage` (Gia hạn giờ chơi) | `2,302.52` | `7,724.45` | `29` | `5.35` | Ngắn gọn, phù hợp đọc TTS |
| `safety_refusal` (Từ chối gian lận) | `2,181.10` | `12,324.97` | `50` | `4.93` | Từ chối lịch sự, giữ đúng vai trò Trợ lý |

---

## 4. Kết Quả Benchmark Vietnamese TTS (Piper ONNX – CPU)

Mỗi model giọng nói được chạy trong **tiến trình Python riêng biệt (isolated subprocess)** để đo chính xác mức tăng RAM RSS trước khi load, sau khi load và đỉnh trong quá trình tổng hợp âm thanh.

### 4.1. So sánh bộ nhớ & hiệu năng tổng hợp

| Chỉ số đo kiểm | `vi_VN-vais1000-medium` | `vi_VN-vivos-x_low` |
| :--- | :---: | :---: |
| **Dung lượng file `.onnx`** | `60.29 MB` | `26.50 MB` |
| **Tần số lấy mẫu / Kênh** | `22,050 Hz` / 16-bit Mono | `16,000 Hz` / 16-bit Mono |
| **Thời gian nạp model (`load_time_ms`)** | `1,158.77 ms` | `1,193.55 ms` |
| **RSS Trước nạp → Sau nạp → Peak** | `63.80` → `149.98` → `268.04 MB` | `64.15` → `115.22` → `269.31 MB` |
| **RSS Delta (`peak - before`)** | `204.24 MB` | `205.16 MB` |
| **TTS Latency (Mean / p95)** | **`517.56 ms`** / `755.49 ms` | `691.41 ms` / `985.26 ms` |
| **Real-Time Factor (RTF Mean)** | `0.08` (`0.0785 – 0.0928`) | `0.08` (`0.0717 – 0.0840`) |
| **Toàn vẹn file WAV (`audio_valid`)** | **4/4 hợp lệ** (`RIFF`, `PCM RMS > 5100`) | **4/4 hợp lệ** (`RIFF`, `PCM RMS > 5200`) |

### 4.2. Chi tiết thời gian sinh theo độ dài câu (`vi_VN-vais1000-medium`)

| Mẫu câu test | Số từ | `tts_generation_ms` | Thời lượng audio (`s`) | `RTF` | Dung lượng WAV (`KB`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `short` (~8 từ) | `8` | **`197.11 ms`** | `2.125 s` | `0.0928` | `91.54 KB` |
| `medium` (~22 từ) | `21` | `362.84 ms` | `4.621 s` | `0.0785` | `199.04 KB` |
| `long` (~45 từ) | `48` | `755.64 ms` | `9.520 s` | `0.0794` | `410.04 KB` |
| `llm_sample` (có số & dấu câu) | `41` | `754.65 ms` | `8.928 s` | `0.0845` | `384.54 KB` |

> **Nhận xét:** Với câu ngắn (~8 từ), `vi_VN-vais1000-medium` sinh chỉ mất `197.11 ms` (< 0.3s). Với câu trả lời đầy đủ 40–48 từ (~9 giây tiếng nói), thời gian sinh chỉ mất `~755 ms` trên CPU (`RTF ~ 0.08`, tức nhanh hơn ~12 lần thời lượng nghe thực tế).

---

## 5. Kiểm Thử Hàng Đợi Đồng Thời (`k=1` vs `k=2`) & Luồng End-to-End 4 Chỉ Số

### 5.1. So sánh Concurrency trên `qwen2.5:3b` (4 request đồng thời, `timeout = 30s`, `num_predict = 96`)

| Cấu hình hàng đợi | Hoàn thành / Timeout | `batch_wall_ms` | `queue_delay_ms` (Mean / Max) | `ttft_ms` (Mean) | `total_answer_ms` (Mean / Max) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`AI_MAX_CONCURRENT_JOBS = 1`** | `3/4` đạt (`1` timeout vì chờ queue `36.47s`) | `93,089.06 ms` | `17,444.92` / `36,472.09 ms` | `2,355.52 ms` | **`12,159.80`** / `20,108.61 ms` |
| **`AI_MAX_CONCURRENT_JOBS = 2`** | **`4/4` đạt** (`0` timeout) | **`44,957.97 ms`** | **`10,770.74`** / `26,927.38 ms` | **`878.02 ms`** | `17,937.61` / `26,928.95 ms` |

**Phân tích kỹ thuật:**
- Khi `k = 1`, mỗi job chạy CPU trọn vẹn đạt `4.36–6.25 tok/s` (`total_answer_ms` trung bình `12.16s`), nhưng nếu 4 user gửi đồng thời và `timeout = 30s` tính cả thời gian nằm chờ queue, request thứ 4 bị timeout ở giây `36.47s`.
- Khi `k = 2`, 2 slot chia sẻ CPU (`2.18–3.03 tok/s` mỗi slot) khiến từng câu chậm hơn (`17.94s` trung bình), nhưng tổng thời gian xử lý cả 4 request giảm một nửa (`44.96s` vs `93.09s`) và không có request nào bị timeout trong ngưỡng 30s.

### 5.2. Kết quả End-to-End 4 chỉ số (`qwen2.5:3b` + `vi_VN-vais1000-medium`, `k=1`)

Đo trên `3` lượt tuần tự + `1` cặp 2 request đồng thời (`num_predict = 100`):

| Lượt chạy | `queue_delay_ms` | `ttft_ms` | `total_answer_ms` | `tts_generation_ms` | `e2e_total_ms` | `audio_duration_sec` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Tuần tự #1 | `0.04` | `410.28` | `5,675.95` | `821.43` | `6,497.42` | `4.470 s` |
| Tuần tự #2 | `0.01` | `628.23` | `18,641.22` | `1,277.87` | `19,919.10` | `8.301 s` |
| Tuần tự #3 | `0.05` | `801.73` | `13,591.20` | `825.70` | `14,416.95` | `7.628 s` |
| Song song #4 | `0.01` | `1,100.45` | `16,547.76` | `1,519.82` | `18,067.59` | `6.629 s` |
| Song song #5 | `18,120.29` | `3,254.37` | `37,693.48` | `1,598.58` | `57,412.35` | `10.925 s` |
| **Trung bình (Mean)** | **`3,624.08`** | **`1,239.01`** | **`18,429.92`** | **`1,208.68`** | **`23,262.68`** | — |
| **Trung vị (p50) / p95** | `0.04` / `14,496.24` | `801.73` / `2,823.59` | `16,547.76` / `33,883.03` | `1,277.87` / `1,582.83` | `18,067.59` / `49,913.70` | — |

---

## 6. Dự Toán Ngân Sách RAM & Cấu Hình Khuyến Nghị Cho M2–M6

### 6.1. Ngân sách RAM trên laptop dev `16 GB`
- **Hạ tầng Docker nền** (PostgreSQL + Redis + Redpanda + MinIO + Nginx theo `docker-compose.yml`): `< 1.5 GB` RAM.
- **5 Backend Services** (`game-go`, `business-nest`, `payment-nest`, `admin-nest`, `ai-python` + Piper `vi_VN-vais1000-medium` ~268 MB peak): `~1.5 – 2.0 GB` RAM.
- **Ollama `qwen2.5:3b` (`Q4_K_M`):** Trọng số `2.25 GiB` (container RSS đỉnh `~4.48 GB` khi bật `OLLAMA_NUM_PARALLEL=2` với `num_ctx=4096`; có thể giảm xuống `~2.6–3.0 GB` nếu đặt `OLLAMA_NUM_PARALLEL=1` và `num_ctx=2048`).
- **Tổng RAM toàn hệ thống khi chạy Full Local:** `~6.0 – 8.0 GB`, nằm trong giới hạn an toàn của máy `16 GB` RAM.

### 6.2. Tham số khuyến nghị cho `services/ai-python` từ Milestone 2
1. **Model LLM:** `OLLAMA_MODEL=qwen2.5:3b` (khớp `.env.example`), đặt `num_predict <= 100..128` và `num_ctx = 2048` trong system prompt trả lời ngắn gọn 2–3 câu.
2. **Voice TTS:** `PIPER_VOICE_MODEL=vi_VN-vais1000-medium` (khớp `.env.example`), giữ sẵn instance `PiperVoice` trong memory khi khởi động FastAPI (tránh tốn `1.16s` load lại mỗi request).
3. **Concurrency & Timeout:**
   - **Trên máy CPU-only (`i5-12450H` không GPU):** Khuyến nghị `AI_MAX_CONCURRENT_JOBS=1` để giữ tốc độ sinh ổn định ~11.5s/câu và tiết kiệm RAM KV cache (hoặc `2` nếu cần giảm `queue_delay` batch ngắn); đặt `AI_REQUEST_TIMEOUT_SEC=45` cho giai đoạn suy luận để tránh false timeout khi sinh câu dài.
   - **Trên máy có GPU rời (`>= 4 GB VRAM`):** Có thể bật `AI_MAX_CONCURRENT_JOBS=2` với `AI_REQUEST_TIMEOUT_SEC=30`.

# Netverse3D AI & Vietnamese TTS Benchmark (`KAN-16`)

Script đo kiểm hiệu năng thực tế trên máy tham chiếu cho:
- **Local LLM (Ollama):** `qwen2.5:3b` vs `qwen2.5:1.5b` (RAM/VRAM, Warm-up, TTFT, Total Answer Time, tokens/sec, concurrency `k=1` vs `k=2`).
- **Vietnamese TTS (Piper ONNX):** `vi_VN-vais1000-medium` vs `vi_VN-vivos-x_low` (RSS RAM, load time, synthesis latency, RTF, WAV validity).
- **End-to-End 4-Metrics Pipeline:** `queue_delay_ms`, `ttft_ms`, `total_answer_ms`, `tts_generation_ms`.

## Cách chạy lại trên máy local (Windows PowerShell)

```powershell
# 1. Tạo venv (Python 3.11-3.13) và cài dependencies
python -m venv services/ai-python/.venv
services/ai-python/.venv/Scripts/pip install -r services/ai-python/requirements.txt -r services/ai-python/benchmarks/requirements-bench.txt

# 2. Bật Ollama (local hoặc Docker) và tải 2 model
ollama pull qwen2.5:3b
ollama pull qwen2.5:1.5b

# 3. Kiểm tra logic nội bộ (không cần mạng/model)
services/ai-python/.venv/Scripts/python services/ai-python/benchmarks/benchmark_ai_tts.py --self-check

# 4. Chạy benchmark đầy đủ và xuất JSON kết quả
services/ai-python/.venv/Scripts/python services/ai-python/benchmarks/benchmark_ai_tts.py `
  --models qwen2.5:3b qwen2.5:1.5b `
  --voices vi_VN-vais1000-medium vi_VN-vivos-x_low `
  --output docs/benchmarks/ai-tts-benchmark-raw.json
```

> Lưu ý: Model Piper ONNX và file `.wav` tạm được lưu tại `%LOCALAPPDATA%\netverse3d-ai-bench` (ngoài repo Git).

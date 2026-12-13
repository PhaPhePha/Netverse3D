# AI & Vietnamese TTS Service (Python FastAPI) – Module 6

- **Chủ sở hữu & Đứng tên vấn đáp:** Phan Gia Huy – `051206009318`
- **Cổng mặc định:** `:4004` (qua API Gateway `:8080/api/ai/*`)
- **Hạ tầng sử dụng:** Ollama Local LLM (`qwen2.5:3b` quantized), Piper Vietnamese TTS (`vi_VN`), Redis (Quota/Queue state), MinIO bucket `netverse-tts-audio`

## 1. Yêu cầu Kỹ thuật & NFR Bắt buộc trong Đề cương
1. **Cô lập khỏi Game Loop:** Quá trình suy luận LLM và sinh giọng nói TTS chạy độc lập hoàn toàn; 100 người trong phòng **không** đồng nghĩa 100 job AI chạy cùng lúc.
2. **Hàng đợi & Giới hạn tải:** Giới hạn số job chạy song song (`AI_MAX_CONCURRENT_JOBS=2`), áp hạn ngạch theo người dùng (`AI_USER_DAILY_QUOTA`), hỗ trợ **Timeout** và **Hủy yêu cầu (Cancel)** khi đang chờ.
3. **An toàn bảo mật:** Output của AI chỉ là văn bản/âm thanh hội thoại, **tuyệt đối không** có quyền gọi hay thực thi bất kỳ hành động đặc quyền nào của game, tài khoản hay thanh toán.
4. **Đo tách biệt 4 chỉ số độ trễ trong mọi response/log:**
   - `queue_delay_ms`: Thời gian nằm chờ trong hàng đợi
   - `ttft_ms`: Thời gian sinh ra token chữ đầu tiên (Time To First Token)
   - `total_answer_ms`: Tổng thời gian hoàn thành câu trả lời văn bản
   - `tts_generation_ms`: Thời gian chuyển văn bản thành file âm thanh tiếng Việt và đẩy lên MinIO

## 2. Chạy Local Development
```powershell
# 1. Cài và kéo model nhẹ trên Ollama (chỉ làm 1 lần, tốn ~2GB)
ollama pull qwen2.5:3b

# 2. Khởi chạy FastAPI service
cd services/ai-python
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 4004
```

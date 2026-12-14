"""
AI & Vietnamese TTS Service (Python FastAPI)
Phụ trách: Phan Gia Huy (Module 6)
Nhiệm vụ:
  - Tách biệt hoàn toàn suy luận LLM (Ollama) & Vietnamese TTS (Piper) khỏi vòng lặp Game.
  - Giới hạn số job đồng thời (AI_MAX_CONCURRENT_JOBS) qua Queue, hỗ trợ hủy/timeout.
  - Ghi nhận tách biệt 4 chỉ số NFR: queue_delay_ms, ttft_ms, total_answer_ms, tts_generation_ms.
"""

import asyncio
import os
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MAX_CONCURRENT = int(os.getenv("AI_MAX_CONCURRENT_JOBS", "2"))
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

app = FastAPI(title="Netverse3D AI & Vietnamese TTS Service", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
inference_semaphore = asyncio.Semaphore(MAX_CONCURRENT)
waiting_jobs = 0


class ChatPromptRequest(BaseModel):
    cafe_id: str
    seat_id: str
    prompt: str = Field(..., min_length=1, max_length=1000)
    enable_tts: bool = True


class AiLatencyMetrics(BaseModel):
    queue_delay_ms: float
    ttft_ms: float
    total_answer_ms: float
    tts_generation_ms: float


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "ai-service-python",
        "owner": "Phan Gia Huy",
        "model": OLLAMA_MODEL,
        "max_concurrent_jobs": MAX_CONCURRENT,
        "waiting_in_queue": waiting_jobs,
    }


@app.post("/chat")
async def chat_with_vietnamese_ai(req: ChatPromptRequest):
    global waiting_jobs
    enqueued_at = time.perf_counter()
    waiting_jobs += 1
    dequeued = False
    try:
        async with inference_semaphore:
            waiting_jobs -= 1
            dequeued = True
            started_at = time.perf_counter()
            queue_delay_ms = round((started_at - enqueued_at) * 1000, 2)

            # Sprint 2-3: Kết nối Ollama Streaming API & Piper TTS đẩy file .wav lên MinIO
            reply_text = f"[Prototype AI Tiếng Việt - {OLLAMA_MODEL}] Đã nhận câu hỏi tại ghế {req.seat_id}: {req.prompt}"
            total_answer_ms = round((time.perf_counter() - started_at) * 1000, 2)

            return {
                "reply": reply_text,
                "tts_audio_url": None,
                "metrics": AiLatencyMetrics(
                    queue_delay_ms=queue_delay_ms,
                    ttft_ms=total_answer_ms,
                    total_answer_ms=total_answer_ms,
                    tts_generation_ms=0.0,
                ),
            }
    except BaseException:
        if not dequeued:
            waiting_jobs = max(0, waiting_jobs - 1)
        raise

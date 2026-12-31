"""Inference wrapper cô lập cho Ollama Local LLM (chế độ `mock` mặc định ở M2 và `ollama` streaming sẵn sàng cho M3)."""

import asyncio
from dataclasses import dataclass
import json
import time
from typing import Optional
import httpx

from app.config import AiServiceConfig
from app.schemas import ChatPromptRequest

VIETNAMESE_SYSTEM_PROMPT = (
    "Bạn là trợ lý AI tiếng Việt thân thiện trong tiệm Net ảo Netverse3D. "
    "Luôn trả lời ngắn gọn, tự nhiên bằng tiếng Việt thuần. "
    "Bạn chỉ hội thoại văn bản và không có quyền thực thi hành động game, tài khoản hay thanh toán."
)


@dataclass
class InferenceResult:
    reply_text: str
    ttft_ms: float
    total_answer_ms: float
    tts_audio_url: Optional[str] = None
    tts_generation_ms: float = 0.0


class InferenceWrapper:
    """Lớp bao suy luận tách biệt để dễ kiểm thử hàng đợi và chuyển đổi mock/ollama."""

    def __init__(
        self,
        config: AiServiceConfig,
        http_client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        self.config = config
        self._http_client = http_client
        self._owns_client = False

    def _get_client(self) -> httpx.AsyncClient:
        if self._http_client is None:
            self._http_client = httpx.AsyncClient(
                timeout=httpx.Timeout(
                    connect=5.0,
                    read=max(self.config.request_timeout_sec, 5.0),
                    write=10.0,
                    pool=5.0,
                )
            )
            self._owns_client = True
        return self._http_client

    async def generate(self, req: ChatPromptRequest) -> InferenceResult:
        if self.config.inference_mode == "ollama":
            return await self._generate_ollama(req)
        return await self._generate_mock(req)

    async def _generate_mock(self, req: ChatPromptRequest) -> InferenceResult:
        started_at = time.perf_counter()
        if self.config.mock_inference_delay_ms > 0:
            await asyncio.sleep(self.config.mock_inference_delay_ms / 1000.0)
        elapsed_ms = round((time.perf_counter() - started_at) * 1000.0, 2)
        reply_text = (
            f"[AI Tiếng Việt - {self.config.ollama_model}] "
            f"Đã nhận câu hỏi tại ghế {req.seat_id} (tiệm {req.cafe_id}): {req.prompt}"
        )
        # M2 chưa tích hợp Piper TTS & upload MinIO (dành cho M3)
        return InferenceResult(
            reply_text=reply_text,
            ttft_ms=elapsed_ms,
            total_answer_ms=elapsed_ms,
            tts_audio_url=None,
            tts_generation_ms=0.0,
        )

    async def _generate_ollama(self, req: ChatPromptRequest) -> InferenceResult:
        client = self._get_client()
        url = f"{self.config.ollama_base_url}/api/chat"
        payload = {
            "model": self.config.ollama_model,
            "stream": True,
            "messages": [
                {"role": "system", "content": VIETNAMESE_SYSTEM_PROMPT},
                {"role": "user", "content": req.prompt},
            ],
        }

        started_at = time.perf_counter()
        ttft_ms: Optional[float] = None
        chunks: list[str] = []

        try:
            async with client.stream("POST", url, json=payload) as response:
                if response.status_code >= 400:
                    raise RuntimeError(
                        f"Ollama API trả về lỗi HTTP {response.status_code}."
                    )
                async for line in response.aiter_lines():
                    if not line:
                        continue
                    try:
                        data = json.loads(line)
                    except json.JSONDecodeError as exc:
                        raise RuntimeError("Phản hồi streaming từ Ollama không phải JSON hợp lệ.") from exc

                    if data.get("error"):
                        raise RuntimeError(f"Ollama báo lỗi suy luận: {data['error']}")

                    token = (data.get("message") or {}).get("content") or ""
                    if token:
                        if ttft_ms is None:
                            ttft_ms = round((time.perf_counter() - started_at) * 1000.0, 2)
                        chunks.append(token)

                    if data.get("done") is True:
                        break
        except asyncio.CancelledError:
            raise
        except httpx.HTTPError as exc:
            raise RuntimeError(f"Không thể kết nối tới Ollama tại {self.config.ollama_base_url}.") from exc

        total_answer_ms = round((time.perf_counter() - started_at) * 1000.0, 2)
        reply_text = "".join(chunks).strip()
        if not reply_text:
            raise RuntimeError("Ollama không sinh ra nội dung phản hồi.")

        return InferenceResult(
            reply_text=reply_text,
            ttft_ms=ttft_ms if ttft_ms is not None else total_answer_ms,
            total_answer_ms=total_answer_ms,
            tts_audio_url=None,
            tts_generation_ms=0.0,
        )

    async def close(self) -> None:
        if self._owns_client and self._http_client is not None:
            await self._http_client.aclose()
            self._http_client = None
            self._owns_client = False

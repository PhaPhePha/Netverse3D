"""Cấu hình tập trung từ biến môi trường cho AI & Vietnamese TTS Service (Module 6)."""

from dataclasses import dataclass
import os
from typing import Literal

DEFAULT_JWT_SECRET = "change-me-in-local-env-netverse3d-hs256-secret-key"

QueueBackend = Literal["auto", "redis", "memory"]
InferenceMode = Literal["mock", "ollama"]


def _parse_int(name: str, default: int, minimum: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return max(minimum, int(raw))
    except ValueError:
        return default


def _parse_float(name: str, default: float, minimum: float) -> float:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return max(minimum, float(raw))
    except ValueError:
        return default


def _parse_queue_backend(raw: str | None) -> QueueBackend:
    value = (raw or "auto").strip().lower()
    if value in ("auto", "redis", "memory"):
        return value
    return "auto"


def _parse_inference_mode(raw: str | None) -> InferenceMode:
    value = (raw or "mock").strip().lower()
    if value in ("mock", "ollama"):
        return value
    return "mock"


@dataclass(frozen=True)
class AiServiceConfig:
    port: int = 4004
    jwt_secret: str = DEFAULT_JWT_SECRET
    redis_url: str = "redis://localhost:6379/0"
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "netverse_minio"
    minio_secret_key: str = "netverse_minio_pass"
    minio_bucket_tts: str = "netverse-tts-audio"
    ollama_base_url: str = "http://host.docker.internal:11434"
    ollama_model: str = "qwen2.5:3b"
    piper_voice_model: str = "vi_VN-vais1000-medium"
    max_concurrent_jobs: int = 2
    max_queue_size: int = 20
    request_timeout_sec: float = 30.0
    user_daily_quota: int = 20
    queue_backend: QueueBackend = "auto"
    inference_mode: InferenceMode = "mock"
    mock_inference_delay_ms: int = 50
    job_ttl_sec: int = 3600


def load_config() -> AiServiceConfig:
    """Nạp cấu hình từ biến môi trường và áp ngưỡng an toàn cho hàng đợi AI."""
    return AiServiceConfig(
        port=_parse_int("PORT", 4004, 1),
        jwt_secret=os.getenv("JWT_SECRET", DEFAULT_JWT_SECRET),
        redis_url=os.getenv("REDIS_URL", "redis://localhost:6379/0"),
        minio_endpoint=os.getenv("MINIO_ENDPOINT", "localhost:9000"),
        minio_access_key=os.getenv("MINIO_ACCESS_KEY", "netverse_minio"),
        minio_secret_key=os.getenv("MINIO_SECRET_KEY", "netverse_minio_pass"),
        minio_bucket_tts=os.getenv("MINIO_BUCKET_TTS", "netverse-tts-audio"),
        ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://host.docker.internal:11434").rstrip("/"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen2.5:3b"),
        piper_voice_model=os.getenv("PIPER_VOICE_MODEL", "vi_VN-vais1000-medium"),
        max_concurrent_jobs=_parse_int("AI_MAX_CONCURRENT_JOBS", 2, 1),
        max_queue_size=_parse_int("AI_MAX_QUEUE_SIZE", 20, 1),
        request_timeout_sec=_parse_float("AI_REQUEST_TIMEOUT_SEC", 30.0, 0.05),
        user_daily_quota=_parse_int("AI_USER_DAILY_QUOTA", 20, 1),
        queue_backend=_parse_queue_backend(os.getenv("AI_QUEUE_BACKEND")),
        inference_mode=_parse_inference_mode(os.getenv("AI_INFERENCE_MODE")),
        mock_inference_delay_ms=_parse_int("AI_MOCK_DELAY_MS", 50, 0),
        job_ttl_sec=_parse_int("AI_JOB_TTL_SEC", 3600, 60),
    )

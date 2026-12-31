"""
AI & Vietnamese TTS Service (Python FastAPI) - Module 6
Phụ trách: Phan Gia Huy (051206009318)
Nhiệm vụ M2:
  - FastAPI inference wrapper (mặc định mock, sẵn sàng bật ollama streaming).
  - Hàng đợi FIFO giới hạn AI_MAX_CONCURRENT_JOBS đồng bộ Redis/Memory fallback.
  - Hỗ trợ hủy/timeout, xác thực JWT HS256 và đo đủ 4 chỉ số độ trễ NFR.
"""

from contextlib import asynccontextmanager
import logging
import time
from typing import Any, Optional

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.auth import JwtClaims, get_current_user
from app.config import AiServiceConfig, load_config
from app.inference import InferenceWrapper
from app.queue_manager import InferenceQueueManager
from app.schemas import (
    AiApiException,
    ApiErrorCode,
    ChatPromptRequest,
    error_envelope,
    success_envelope,
    utc_now_iso,
)

logger = logging.getLogger("netverse.ai.main")


def _map_http_status_code(status_code: int) -> ApiErrorCode:
    if status_code == 400 or status_code == 422:
        return "VALIDATION_ERROR"
    if status_code == 401:
        return "UNAUTHORIZED"
    if status_code == 403:
        return "FORBIDDEN_ROLE"
    if status_code == 404:
        return "RESOURCE_NOT_FOUND"
    if status_code == 409:
        return "CONFLICT_DUPLICATE"
    if status_code == 429:
        return "RATE_LIMITED"
    if status_code == 504:
        return "AI_TIMEOUT"
    return "INTERNAL_ERROR"


def create_app(
    config: Optional[AiServiceConfig] = None,
    inference: Optional[InferenceWrapper] = None,
    redis_client: Any = None,
) -> FastAPI:
    resolved_config = config or load_config()
    resolved_inference = inference or InferenceWrapper(resolved_config)
    queue_manager = InferenceQueueManager(
        config=resolved_config,
        inference=resolved_inference,
        redis_client=redis_client,
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        application.state.started_at_iso = utc_now_iso()
        application.state.started_at_mono = time.perf_counter()
        await queue_manager.start()
        try:
            yield
        finally:
            await queue_manager.stop()

    application = FastAPI(
        title="Netverse3D AI & Vietnamese TTS Service",
        version="0.2.0",
        lifespan=lifespan,
    )
    application.state.config = resolved_config
    application.state.queue_manager = queue_manager
    application.state.started_at_iso = utc_now_iso()
    application.state.started_at_mono = time.perf_counter()

    application.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.exception_handler(AiApiException)
    async def handle_ai_api_exception(_request: Request, exc: AiApiException):
        return JSONResponse(
            status_code=exc.status_code,
            content=error_envelope(exc.code, exc.message, exc.details),
        )

    @application.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError):
        details = [
            f"{'.'.join(str(part) for part in err.get('loc', []))}: {err.get('msg', 'invalid')}"
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content=error_envelope(
                "VALIDATION_ERROR",
                "Dữ liệu gửi lên không hợp lệ, vui lòng kiểm tra lại.",
                details,
            ),
        )

    @application.exception_handler(StarletteHTTPException)
    async def handle_http_exception(_request: Request, exc: StarletteHTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content=error_envelope(
                _map_http_status_code(exc.status_code),
                str(exc.detail) if exc.detail else "Yêu cầu không hợp lệ.",
            ),
        )

    @application.exception_handler(Exception)
    async def handle_unexpected_exception(_request: Request, exc: Exception):
        logger.exception("Lỗi không mong đợi tại AI Service: %s", exc)
        return JSONResponse(
            status_code=500,
            content=error_envelope(
                "INTERNAL_ERROR",
                "Hệ thống trợ lý AI đang gặp sự cố tạm thời, vui lòng thử lại sau.",
            ),
        )

    @application.get("/health")
    async def health(request: Request):
        uptime_sec = max(0, int(time.perf_counter() - request.app.state.started_at_mono))
        return request.app.state.queue_manager.get_health_payload(
            request.app.state.started_at_iso,
            uptime_sec,
        )

    @application.get("/status")
    async def status(request: Request):
        uptime_sec = max(0, int(time.perf_counter() - request.app.state.started_at_mono))
        return success_envelope(
            request.app.state.queue_manager.get_status_payload(
                request.app.state.started_at_iso,
                uptime_sec,
            )
        )

    @application.post("/chat")
    async def chat_with_vietnamese_ai(
        req: ChatPromptRequest,
        request: Request,
        user: JwtClaims = Depends(get_current_user),
    ):
        manager: InferenceQueueManager = request.app.state.queue_manager
        job, position = await manager.submit_job(req, user)
        if req.async_mode:
            return JSONResponse(
                status_code=202,
                content=success_envelope(job.to_dto(queue_position=position).to_payload()),
            )
        completed = await manager.wait_for_job(job.job_id)
        return success_envelope(completed.to_dto().to_payload())

    @application.post("/jobs", status_code=202)
    async def enqueue_ai_job(
        req: ChatPromptRequest,
        request: Request,
        user: JwtClaims = Depends(get_current_user),
    ):
        manager: InferenceQueueManager = request.app.state.queue_manager
        job, position = await manager.submit_job(req, user)
        return JSONResponse(
            status_code=202,
            content=success_envelope(job.to_dto(queue_position=position).to_payload()),
        )

    @application.get("/jobs/{job_id}")
    async def get_ai_job(
        job_id: str,
        request: Request,
        user: JwtClaims = Depends(get_current_user),
    ):
        manager: InferenceQueueManager = request.app.state.queue_manager
        dto = await manager.get_job(job_id, user)
        return success_envelope(dto.to_payload())

    @application.post("/jobs/{job_id}/cancel")
    async def cancel_ai_job(
        job_id: str,
        request: Request,
        user: JwtClaims = Depends(get_current_user),
    ):
        manager: InferenceQueueManager = request.app.state.queue_manager
        dto = await manager.cancel_job(job_id, user)
        return success_envelope(dto.to_payload())

    @application.get("/quota")
    async def get_ai_quota(
        request: Request,
        user: JwtClaims = Depends(get_current_user),
    ):
        manager: InferenceQueueManager = request.app.state.queue_manager
        quota = await manager.get_quota_status(user.sub)
        return success_envelope(quota)

    return application


app = create_app()

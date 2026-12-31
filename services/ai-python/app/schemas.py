"""Hợp đồng dữ liệu Pydantic và JSON Envelope thống nhất khớp `packages/contracts/api/rest-api-contract.ts`."""

from datetime import datetime, timezone
from typing import Any, Literal, Optional
from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_validator

ApiErrorCode = Literal[
    "VALIDATION_ERROR",
    "UNAUTHORIZED",
    "FORBIDDEN_ROLE",
    "NOT_OWNED_RESOURCE",
    "RESOURCE_NOT_FOUND",
    "CONFLICT_DUPLICATE",
    "LAYOUT_INVALID",
    "ENTITLEMENT_REQUIRED",
    "PAYMENT_SIGNATURE_INVALID",
    "AI_QUEUE_FULL",
    "AI_QUOTA_EXCEEDED",
    "AI_TIMEOUT",
    "RATE_LIMITED",
    "ACCOUNT_SUSPENDED",
    "CAFE_SUSPENDED",
    "INTERNAL_ERROR",
]

JobStatus = Literal["QUEUED", "PROCESSING", "COMPLETED", "CANCELLED", "TIMEOUT", "FAILED"]
UserRole = Literal["PLAYER", "OWNER", "ADMIN"]


def utc_now_iso() -> str:
    """Trả về chuỗi thời gian ISO-8601 UTC kết thúc bằng 'Z'."""
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def utc_today_iso() -> str:
    """Trả về ngày UTC hiện tại dạng YYYY-MM-DD cho key quota Redis."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def success_envelope(data: Any) -> dict[str, Any]:
    return {
        "success": True,
        "data": data,
        "serverTime": utc_now_iso(),
    }


def error_envelope(
    code: ApiErrorCode,
    message: str,
    details: list[str] | dict[str, Any] | None = None,
) -> dict[str, Any]:
    error_body: dict[str, Any] = {
        "code": code,
        "message": message,
    }
    if details is not None:
        error_body["details"] = details
    return {
        "success": False,
        "error": error_body,
        "serverTime": utc_now_iso(),
    }


class AiApiException(Exception):
    """Ngoại lệ API mang theo HTTP status và mã lỗi thống nhất."""

    def __init__(
        self,
        status_code: int,
        code: ApiErrorCode,
        message: str,
        details: list[str] | dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details


class ChatPromptRequest(BaseModel):
    """Payload yêu cầu chat AI — chấp nhận cả camelCase và snake_case."""

    model_config = ConfigDict(populate_by_name=True)

    cafe_id: str = Field(
        ...,
        min_length=1,
        max_length=100,
        validation_alias=AliasChoices("cafeId", "cafe_id"),
    )
    seat_id: str = Field(
        ...,
        min_length=1,
        max_length=64,
        validation_alias=AliasChoices("seatId", "seat_id"),
    )
    prompt: str = Field(..., min_length=1, max_length=1000)
    enable_tts: bool = Field(
        default=True,
        validation_alias=AliasChoices("enableTts", "enable_tts"),
    )
    async_mode: bool = Field(
        default=False,
        validation_alias=AliasChoices("asyncMode", "async_mode"),
    )

    @field_validator("cafe_id", "seat_id", "prompt", mode="before")
    @classmethod
    def strip_text(cls, value: Any) -> Any:
        if isinstance(value, str):
            return value.strip()
        return value


class AiLatencyMetricsDto(BaseModel):
    """Bốn chỉ số độ trễ tách biệt bắt buộc của Module 6."""

    model_config = ConfigDict(populate_by_name=True)

    queue_delay_ms: float = Field(..., alias="queueDelayMs", ge=0.0)
    ttft_ms: float = Field(..., alias="ttftMs", ge=0.0)
    total_answer_ms: float = Field(..., alias="totalAnswerMs", ge=0.0)
    tts_generation_ms: float = Field(default=0.0, alias="ttsGenerationMs", ge=0.0)


class AiAssistantJobResponseDto(BaseModel):
    """DTO phản hồi trạng thái job AI chuẩn camelCase."""

    model_config = ConfigDict(populate_by_name=True)

    job_id: str = Field(..., alias="jobId")
    status: JobStatus
    queue_position: Optional[int] = Field(default=None, alias="queuePosition")
    reply_text: Optional[str] = Field(default=None, alias="replyText")
    tts_audio_url: Optional[str] = Field(default=None, alias="ttsAudioUrl")
    metrics: Optional[AiLatencyMetricsDto] = None
    remaining_daily_quota: Optional[int] = Field(default=None, alias="remainingDailyQuota")

    def to_payload(self) -> dict[str, Any]:
        return self.model_dump(by_alias=True, exclude_none=True)

"""Trình quản lý hàng đợi suy luận FIFO, giới hạn đồng thời, hủy/timeout và đồng bộ trạng thái Redis/Memory."""

import asyncio
from collections import OrderedDict
from dataclasses import dataclass, field
import json
import logging
import time
from typing import Any, Literal, Optional
import uuid

import redis.asyncio as redis_async

from app.auth import JwtClaims
from app.config import AiServiceConfig
from app.inference import InferenceWrapper
from app.schemas import (
    AiApiException,
    AiAssistantJobResponseDto,
    AiLatencyMetricsDto,
    ChatPromptRequest,
    JobStatus,
    utc_now_iso,
    utc_today_iso,
)

logger = logging.getLogger("netverse.ai.queue")

MAX_RETAINED_JOBS = 1000
TERMINAL_STATUSES = {"COMPLETED", "CANCELLED", "TIMEOUT", "FAILED"}
REDIS_PENDING_KEY = "ai:queue:pending"
REDIS_PROCESSING_KEY = "ai:queue:processing"


def redis_job_key(job_id: str) -> str:
    return f"ai:job:{job_id}"


def redis_quota_key(user_id: str, date_iso: str) -> str:
    return f"ai:quota:{user_id}:{date_iso}"


@dataclass
class AiJobRecord:
    job_id: str
    user_id: str
    username: str
    request: ChatPromptRequest
    status: JobStatus
    created_at_iso: str
    updated_at_iso: str
    enqueued_at_mono: float
    reply_text: Optional[str] = None
    tts_audio_url: Optional[str] = None
    metrics: Optional[AiLatencyMetricsDto] = None
    error_message: Optional[str] = None
    remaining_daily_quota: Optional[int] = None
    done_event: asyncio.Event = field(default_factory=asyncio.Event)
    running_task: Optional[asyncio.Task[Any]] = None

    def to_dto(self, queue_position: Optional[int] = None) -> AiAssistantJobResponseDto:
        return AiAssistantJobResponseDto(
            jobId=self.job_id,
            status=self.status,
            queuePosition=queue_position,
            replyText=self.reply_text,
            ttsAudioUrl=self.tts_audio_url,
            metrics=self.metrics,
            remainingDailyQuota=self.remaining_daily_quota,
        )

    def to_redis_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "jobId": self.job_id,
            "userId": self.user_id,
            "username": self.username,
            "status": self.status,
            "createdAt": self.created_at_iso,
            "updatedAt": self.updated_at_iso,
            "replyText": self.reply_text,
            "ttsAudioUrl": self.tts_audio_url,
            "metrics": self.metrics.model_dump(by_alias=True) if self.metrics else None,
            "errorMessage": self.error_message,
            "remainingDailyQuota": self.remaining_daily_quota,
        }
        return payload


class InferenceQueueManager:
    """Worker pool FIFO giới hạn chặt `AI_MAX_CONCURRENT_JOBS`, hỗ trợ backpressure, cancel, timeout và Redis sync."""

    def __init__(
        self,
        config: AiServiceConfig,
        inference: InferenceWrapper,
        redis_client: Any = None,
    ) -> None:
        self.config = config
        self.inference = inference
        self._redis: Any = redis_client
        self._owns_redis = False

        self._queue: asyncio.Queue[str] = asyncio.Queue()
        self._pending_ids: list[str] = []
        self._processing_ids: set[str] = set()
        self._jobs: OrderedDict[str, AiJobRecord] = OrderedDict()
        self._memory_quota: dict[str, int] = {}
        self._workers: list[asyncio.Task[None]] = []
        self._shutting_down = False
        self._started = False

        self._active_backend: Literal["redis", "memory"] = "memory"
        self._redis_connected = False

        self._stats = {
            "totalEnqueued": 0,
            "totalCompleted": 0,
            "totalCancelled": 0,
            "totalTimedOut": 0,
            "totalFailed": 0,
            "totalRejectedQueueFull": 0,
            "peakConcurrentJobs": 0,
        }

    async def start(self) -> None:
        if self._started:
            return
        self._shutting_down = False
        await self._init_redis()

        self._workers = [
            asyncio.create_task(self._worker_loop(idx), name=f"ai-worker-{idx}")
            for idx in range(self.config.max_concurrent_jobs)
        ]
        self._started = True

    async def stop(self) -> None:
        self._shutting_down = True

        # Hủy task suy luận đang chạy trước khi dừng worker pool
        running_tasks = [
            job.running_task
            for job in self._jobs.values()
            if job.running_task is not None and not job.running_task.done()
        ]
        for task in running_tasks:
            task.cancel()
        if running_tasks:
            await asyncio.gather(*running_tasks, return_exceptions=True)

        for worker in self._workers:
            worker.cancel()
        if self._workers:
            await asyncio.gather(*self._workers, return_exceptions=True)
        self._workers.clear()

        if self._redis_connected and self._redis is not None:
            try:
                await self._redis.delete(REDIS_PENDING_KEY, REDIS_PROCESSING_KEY)
            except Exception as exc:
                logger.warning("Không thể dọn key hàng đợi Redis khi tắt: %s", exc)

        if self._owns_redis and self._redis is not None:
            try:
                if hasattr(self._redis, "aclose"):
                    await self._redis.aclose()
                else:
                    await self._redis.close()
            except Exception as exc:
                logger.warning("Lỗi khi đóng kết nối Redis: %s", exc)
            self._redis = None
            self._owns_redis = False

        await self.inference.close()
        self._redis_connected = False
        self._started = False

    async def _init_redis(self) -> None:
        if self.config.queue_backend == "memory":
            self._active_backend = "memory"
            self._redis_connected = False
            return

        try:
            if self._redis is None:
                self._redis = redis_async.from_url(
                    self.config.redis_url,
                    decode_responses=True,
                    socket_connect_timeout=2,
                    socket_timeout=2,
                )
                self._owns_redis = True
            await self._redis.ping()
            await self._redis.delete(REDIS_PENDING_KEY, REDIS_PROCESSING_KEY)
            self._active_backend = "redis"
            self._redis_connected = True
        except Exception as exc:
            logger.warning("Không kết nối được Redis (%s); backend=%s", exc, self.config.queue_backend)
            if self._owns_redis and self._redis is not None:
                try:
                    if hasattr(self._redis, "aclose"):
                        await self._redis.aclose()
                    else:
                        await self._redis.close()
                except Exception:
                    pass
                self._redis = None
                self._owns_redis = False
            self._redis_connected = False
            self._active_backend = "redis" if self.config.queue_backend == "redis" else "memory"

    async def _redis_exec(self, op_name: str, coro: Any) -> Any:
        if not self._redis_connected or self._redis is None:
            if asyncio.iscoroutine(coro):
                coro.close()
            return None
        try:
            return await coro
        except Exception as exc:
            logger.warning("Lỗi Redis khi %s: %s", op_name, exc)
            return None

    async def _sync_job_to_redis(self, job: AiJobRecord) -> None:
        if not self._redis_connected or self._redis is None:
            return
        raw = json.dumps(job.to_redis_dict(), ensure_ascii=False)
        await self._redis_exec(
            "save job",
            self._redis.set(redis_job_key(job.job_id), raw, ex=self.config.job_ttl_sec),
        )

    def _evict_if_needed(self) -> None:
        if len(self._jobs) <= MAX_RETAINED_JOBS:
            return
        for key in list(self._jobs.keys()):
            if len(self._jobs) <= MAX_RETAINED_JOBS:
                break
            if self._jobs[key].status in TERMINAL_STATUSES:
                self._jobs.pop(key, None)

    def _remove_pending(self, job_id: str) -> None:
        if job_id in self._pending_ids:
            self._pending_ids.remove(job_id)

    def _queue_position(self, job_id: str) -> Optional[int]:
        try:
            return self._pending_ids.index(job_id) + 1
        except ValueError:
            return None

    def _mark_timeout(self, job: AiJobRecord, queue_delay_ms: Optional[float] = None) -> bool:
        if job.status not in ("QUEUED", "PROCESSING"):
            return False
        self._remove_pending(job.job_id)
        if queue_delay_ms is not None and job.metrics is None:
            job.metrics = AiLatencyMetricsDto(
                queueDelayMs=queue_delay_ms,
                ttftMs=0.0,
                totalAnswerMs=0.0,
                ttsGenerationMs=0.0,
            )
        job.status = "TIMEOUT"
        job.error_message = f"Yêu cầu trợ lý AI vượt quá thời gian chờ ({self.config.request_timeout_sec:g} giây)."
        job.updated_at_iso = utc_now_iso()
        self._stats["totalTimedOut"] += 1
        job.done_event.set()
        if job.running_task is not None and not job.running_task.done():
            job.running_task.cancel()
        return True

    async def _increment_daily_quota(self, user_id: str) -> int:
        key = redis_quota_key(user_id, utc_today_iso())
        if self._redis_connected and self._redis is not None:
            try:
                used = int(await self._redis.incr(key))
                if used == 1:
                    await self._redis.expire(key, 86400)
                return max(0, self.config.user_daily_quota - used)
            except Exception as exc:
                logger.warning("Lỗi tăng quota trên Redis, chuyển fallback memory: %s", exc)
        used = self._memory_quota.get(key, 0) + 1
        self._memory_quota[key] = used
        return max(0, self.config.user_daily_quota - used)

    async def submit_job(self, req: ChatPromptRequest, user: JwtClaims) -> tuple[AiJobRecord, int]:
        if len(self._pending_ids) >= self.config.max_queue_size:
            self._stats["totalRejectedQueueFull"] += 1
            raise AiApiException(
                status_code=503,
                code="AI_QUEUE_FULL",
                message="Hàng đợi trợ lý AI đang đầy, vui lòng thử lại sau giây lát.",
                details={
                    "maxQueueSize": self.config.max_queue_size,
                    "queuedJobs": len(self._pending_ids),
                },
            )

        now_iso = utc_now_iso()
        job = AiJobRecord(
            job_id=str(uuid.uuid4()),
            user_id=user.sub,
            username=user.username,
            request=req,
            status="QUEUED",
            created_at_iso=now_iso,
            updated_at_iso=now_iso,
            enqueued_at_mono=time.perf_counter(),
        )

        self._evict_if_needed()
        self._jobs[job.job_id] = job
        self._pending_ids.append(job.job_id)
        position = len(self._pending_ids)
        self._stats["totalEnqueued"] += 1

        if self._redis_connected and self._redis is not None:
            await self._redis_exec("push pending", self._redis.rpush(REDIS_PENDING_KEY, job.job_id))
            await self._sync_job_to_redis(job)

        self._queue.put_nowait(job.job_id)
        return job, position

    async def wait_for_job(self, job_id: str) -> AiJobRecord:
        job = self._jobs[job_id]
        remaining = max(0.0, self.config.request_timeout_sec - (time.perf_counter() - job.enqueued_at_mono))
        try:
            await asyncio.wait_for(job.done_event.wait(), timeout=remaining)
        except asyncio.TimeoutError:
            queue_delay_ms = round((time.perf_counter() - job.enqueued_at_mono) * 1000.0, 2)
            changed = self._mark_timeout(job, queue_delay_ms=queue_delay_ms)
            if changed:
                if self._redis_connected and self._redis is not None:
                    await self._redis_exec("remove timed out pending", self._redis.lrem(REDIS_PENDING_KEY, 0, job.job_id))
                    await self._sync_job_to_redis(job)
            raise AiApiException(
                status_code=504,
                code="AI_TIMEOUT",
                message=f"Yêu cầu trợ lý AI vượt quá thời gian chờ ({self.config.request_timeout_sec:g} giây).",
                details={
                    "jobId": job.job_id,
                    "timeoutSec": self.config.request_timeout_sec,
                },
            )

        if job.status == "TIMEOUT":
            raise AiApiException(
                status_code=504,
                code="AI_TIMEOUT",
                message=job.error_message
                or f"Yêu cầu trợ lý AI vượt quá thời gian chờ ({self.config.request_timeout_sec:g} giây).",
                details={
                    "jobId": job.job_id,
                    "timeoutSec": self.config.request_timeout_sec,
                },
            )
        if job.status == "FAILED":
            raise AiApiException(
                status_code=502,
                code="INTERNAL_ERROR",
                message=job.error_message or "Lỗi khi xử lý suy luận trợ lý AI.",
                details={"jobId": job.job_id},
            )
        return job

    async def _worker_loop(self, worker_idx: int) -> None:
        while True:
            job_id = await self._queue.get()
            try:
                job = self._jobs.get(job_id)
                if job is None or job.status != "QUEUED":
                    continue

                started_at = time.perf_counter()
                queue_delay_ms = round((started_at - job.enqueued_at_mono) * 1000.0, 2)
                remaining = self.config.request_timeout_sec - (started_at - job.enqueued_at_mono)
                if remaining <= 0:
                    if self._mark_timeout(job, queue_delay_ms=queue_delay_ms):
                        if self._redis_connected and self._redis is not None:
                            await self._redis_exec("lrem expired", self._redis.lrem(REDIS_PENDING_KEY, 0, job_id))
                            await self._sync_job_to_redis(job)
                    continue

                # Chuyển trạng thái đồng bộ trước điểm await để tránh race với cancel_job
                self._remove_pending(job_id)
                job.status = "PROCESSING"
                job.updated_at_iso = utc_now_iso()
                self._processing_ids.add(job_id)
                if len(self._processing_ids) > self._stats["peakConcurrentJobs"]:
                    self._stats["peakConcurrentJobs"] = len(self._processing_ids)

                if self._redis_connected and self._redis is not None:
                    await self._redis_exec("lrem pending", self._redis.lrem(REDIS_PENDING_KEY, 0, job_id))
                    await self._redis_exec("sadd processing", self._redis.sadd(REDIS_PROCESSING_KEY, job_id))
                    await self._sync_job_to_redis(job)

                exec_task: asyncio.Task[Any] = asyncio.create_task(
                    self.inference.generate(job.request),
                    name=f"ai-job-{job_id[:8]}",
                )
                job.running_task = exec_task

                try:
                    result = await asyncio.wait_for(exec_task, timeout=remaining)
                    if job.status == "PROCESSING":
                        job.reply_text = result.reply_text
                        job.tts_audio_url = result.tts_audio_url
                        job.metrics = AiLatencyMetricsDto(
                            queueDelayMs=queue_delay_ms,
                            ttftMs=result.ttft_ms,
                            totalAnswerMs=result.total_answer_ms,
                            ttsGenerationMs=result.tts_generation_ms,
                        )
                        job.remaining_daily_quota = await self._increment_daily_quota(job.user_id)
                        job.status = "COMPLETED"
                        self._stats["totalCompleted"] += 1
                except asyncio.TimeoutError:
                    self._mark_timeout(job, queue_delay_ms=queue_delay_ms)
                except asyncio.CancelledError:
                    if self._shutting_down:
                        raise
                    if job.status == "PROCESSING":
                        job.status = "CANCELLED"
                        self._stats["totalCancelled"] += 1
                except Exception as exc:
                    if job.status == "PROCESSING":
                        logger.error("Worker %s xử lý job %s thất bại: %s", worker_idx, job_id, exc)
                        job.status = "FAILED"
                        job.error_message = str(exc) or "Suy luận AI thất bại."
                        job.metrics = AiLatencyMetricsDto(
                            queueDelayMs=queue_delay_ms,
                            ttftMs=0.0,
                            totalAnswerMs=round((time.perf_counter() - started_at) * 1000.0, 2),
                            ttsGenerationMs=0.0,
                        )
                        self._stats["totalFailed"] += 1
                finally:
                    job.running_task = None
                    self._processing_ids.discard(job_id)
                    job.updated_at_iso = utc_now_iso()
                    job.done_event.set()
                    if self._redis_connected and self._redis is not None:
                        await self._redis_exec("srem processing", self._redis.srem(REDIS_PROCESSING_KEY, job_id))
                        await self._sync_job_to_redis(job)
            finally:
                self._queue.task_done()

    def _assert_ownership(self, owner_user_id: str, user: JwtClaims) -> None:
        if owner_user_id != user.sub and user.role != "ADMIN":
            raise AiApiException(
                status_code=403,
                code="NOT_OWNED_RESOURCE",
                message="Bạn không có quyền truy cập yêu cầu AI của người dùng khác.",
            )

    async def get_job(self, job_id: str, user: JwtClaims) -> AiAssistantJobResponseDto:
        job = self._jobs.get(job_id)
        if job is not None:
            self._assert_ownership(job.user_id, user)
            if job.status == "QUEUED" and (time.perf_counter() - job.enqueued_at_mono) >= self.config.request_timeout_sec:
                queue_delay_ms = round((time.perf_counter() - job.enqueued_at_mono) * 1000.0, 2)
                if self._mark_timeout(job, queue_delay_ms=queue_delay_ms):
                    if self._redis_connected and self._redis is not None:
                        await self._redis_exec("lrem stale queued", self._redis.lrem(REDIS_PENDING_KEY, 0, job_id))
                        await self._sync_job_to_redis(job)
            return job.to_dto(queue_position=self._queue_position(job_id) if job.status == "QUEUED" else None)

        if self._redis_connected and self._redis is not None:
            raw = await self._redis_exec("get job", self._redis.get(redis_job_key(job_id)))
            if raw:
                try:
                    data = json.loads(raw)
                except json.JSONDecodeError:
                    data = None
                if isinstance(data, dict):
                    self._assert_ownership(str(data.get("userId", "")), user)
                    metrics = AiLatencyMetricsDto.model_validate(data["metrics"]) if data.get("metrics") else None
                    return AiAssistantJobResponseDto(
                        jobId=str(data.get("jobId", job_id)),
                        status=data.get("status", "FAILED"),
                        replyText=data.get("replyText"),
                        ttsAudioUrl=data.get("ttsAudioUrl"),
                        metrics=metrics,
                        remainingDailyQuota=data.get("remainingDailyQuota"),
                    )

        raise AiApiException(
            status_code=404,
            code="RESOURCE_NOT_FOUND",
            message="Không tìm thấy yêu cầu AI tương ứng.",
        )

    async def cancel_job(self, job_id: str, user: JwtClaims) -> AiAssistantJobResponseDto:
        job = self._jobs.get(job_id)
        if job is None:
            # Nếu job chỉ còn trong Redis sau khi bị evict, trả 409 nếu terminal hoặc 404 nếu không tồn tại
            dto = await self.get_job(job_id, user)
            if dto.status == "CANCELLED":
                return dto
            raise AiApiException(
                status_code=409,
                code="CONFLICT_DUPLICATE",
                message=f"Không thể hủy yêu cầu đã ở trạng thái {dto.status}.",
            )

        self._assert_ownership(job.user_id, user)

        if job.status == "CANCELLED":
            return job.to_dto()

        if job.status in TERMINAL_STATUSES:
            raise AiApiException(
                status_code=409,
                code="CONFLICT_DUPLICATE",
                message=f"Không thể hủy yêu cầu đã ở trạng thái {job.status}.",
            )

        if job.status == "QUEUED":
            self._remove_pending(job_id)
            job.status = "CANCELLED"
            job.updated_at_iso = utc_now_iso()
            self._stats["totalCancelled"] += 1
            job.done_event.set()
            if self._redis_connected and self._redis is not None:
                await self._redis_exec("lrem cancelled", self._redis.lrem(REDIS_PENDING_KEY, 0, job_id))
                await self._sync_job_to_redis(job)
            return job.to_dto()

        # job.status == "PROCESSING": chỉ hủy running_task, tuyệt đối không hủy worker loop
        job.status = "CANCELLED"
        job.updated_at_iso = utc_now_iso()
        self._stats["totalCancelled"] += 1
        if job.running_task is not None and not job.running_task.done():
            job.running_task.cancel()
        job.done_event.set()
        if self._redis_connected and self._redis is not None:
            await self._redis_exec("srem cancelled processing", self._redis.srem(REDIS_PROCESSING_KEY, job_id))
            await self._sync_job_to_redis(job)
        return job.to_dto()

    async def get_quota_status(self, user_id: str) -> dict[str, Any]:
        today_iso = utc_today_iso()
        key = redis_quota_key(user_id, today_iso)
        used = 0
        if self._redis_connected and self._redis is not None:
            raw = await self._redis_exec("get quota", self._redis.get(key))
            if raw is not None:
                try:
                    used = max(0, int(raw))
                except ValueError:
                    used = 0
        else:
            used = self._memory_quota.get(key, 0)

        return {
            "userId": user_id,
            "date": today_iso,
            "dailyLimit": self.config.user_daily_quota,
            "usedToday": used,
            "remainingDailyQuota": max(0, self.config.user_daily_quota - used),
        }

    def get_health_payload(self, started_at_iso: str, uptime_sec: int) -> dict[str, Any]:
        healthy = self._redis_connected or self._active_backend == "memory"
        return {
            "status": "ok" if healthy else "degraded",
            "service": "ai-service-python",
            "owner": "Phan Gia Huy",
            "model": self.config.ollama_model,
            "piperVoiceModel": self.config.piper_voice_model,
            "inferenceMode": self.config.inference_mode,
            "queueBackend": self._active_backend,
            "redisConnected": self._redis_connected,
            "maxConcurrentJobs": self.config.max_concurrent_jobs,
            "maxQueueSize": self.config.max_queue_size,
            "activeJobs": len(self._processing_ids),
            "waitingInQueue": len(self._pending_ids),
            "startedAt": started_at_iso,
            "uptimeSec": uptime_sec,
            "serverTime": utc_now_iso(),
        }

    def get_status_payload(self, started_at_iso: str, uptime_sec: int) -> dict[str, Any]:
        active = len(self._processing_ids)
        waiting = len(self._pending_ids)
        return {
            "service": "ai-service-python",
            "owner": "Phan Gia Huy (051206009318)",
            "model": self.config.ollama_model,
            "piperVoiceModel": self.config.piper_voice_model,
            "inferenceMode": self.config.inference_mode,
            "queueBackend": self._active_backend,
            "redisConnected": self._redis_connected,
            "maxConcurrentJobs": self.config.max_concurrent_jobs,
            "maxQueueSize": self.config.max_queue_size,
            "requestTimeoutSec": self.config.request_timeout_sec,
            "userDailyQuota": self.config.user_daily_quota,
            "activeJobs": active,
            "availableSlots": max(0, self.config.max_concurrent_jobs - active),
            "waitingInQueue": waiting,
            "stats": dict(self._stats),
            "startedAt": started_at_iso,
            "uptimeSec": uptime_sec,
        }

"""Automated unit & concurrency test suite for AI Service (KAN-22 - Module 6)."""

import asyncio
from datetime import datetime, timedelta, timezone
import json
import unittest
from typing import Any, Optional

import httpx
import jwt

from app.config import AiServiceConfig
from app.inference import InferenceResult, InferenceWrapper
from app.main import create_app
from app.queue_manager import REDIS_PENDING_KEY, REDIS_PROCESSING_KEY, redis_job_key, redis_quota_key
from app.schemas import ChatPromptRequest, utc_today_iso

TEST_SECRET = "test-netverse3d-hs256-secret-key-for-kan-22"


def make_token(
    sub: str = "user-1",
    username: str = "player1",
    role: str = "PLAYER",
    secret: str = TEST_SECRET,
    expires_delta_sec: int = 3600,
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": sub,
        "username": username,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=expires_delta_sec)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


class FakeAsyncRedis:
    """In-memory fake async Redis covering queue, job cache, and quota commands."""

    def __init__(self) -> None:
        self.kv: dict[str, str] = {}
        self.ttls: dict[str, int] = {}
        self.lists: dict[str, list[str]] = {}
        self.sets: dict[str, set[str]] = {}
        self.closed = False

    async def ping(self) -> bool:
        return True

    async def delete(self, *keys: str) -> int:
        removed = 0
        for key in keys:
            if key in self.kv:
                del self.kv[key]
                removed += 1
            if key in self.lists:
                del self.lists[key]
                removed += 1
            if key in self.sets:
                del self.sets[key]
                removed += 1
        return removed

    async def rpush(self, key: str, value: str) -> int:
        self.lists.setdefault(key, []).append(value)
        return len(self.lists[key])

    async def lrem(self, key: str, _count: int, value: str) -> int:
        items = self.lists.get(key)
        if not items:
            return 0
        before = len(items)
        self.lists[key] = [item for item in items if item != value]
        return before - len(self.lists[key])

    async def sadd(self, key: str, value: str) -> int:
        target = self.sets.setdefault(key, set())
        before = len(target)
        target.add(value)
        return len(target) - before

    async def srem(self, key: str, value: str) -> int:
        target = self.sets.get(key)
        if not target or value not in target:
            return 0
        target.remove(value)
        return 1

    async def set(self, key: str, value: str, ex: Optional[int] = None) -> bool:
        self.kv[key] = value
        if ex is not None:
            self.ttls[key] = ex
        return True

    async def get(self, key: str) -> Optional[str]:
        return self.kv.get(key)

    async def incr(self, key: str) -> int:
        current = int(self.kv.get(key, "0")) + 1
        self.kv[key] = str(current)
        return current

    async def expire(self, key: str, seconds: int) -> bool:
        self.ttls[key] = seconds
        return True

    async def aclose(self) -> None:
        self.closed = True


class TrackingInferenceWrapper(InferenceWrapper):
    """Test double that tracks peak concurrency, invocation order, and cancellation."""

    def __init__(
        self,
        config: AiServiceConfig,
        delay_sec: float = 0.05,
        gate: Optional[asyncio.Event] = None,
    ) -> None:
        super().__init__(config)
        self.delay_sec = delay_sec
        self.gate = gate
        self.active = 0
        self.peak_active = 0
        self.started_prompts: list[str] = []
        self.cancelled_prompts: list[str] = []
        self.started_event = asyncio.Event()

    async def generate(self, req: ChatPromptRequest) -> InferenceResult:
        self.active += 1
        self.peak_active = max(self.peak_active, self.active)
        self.started_prompts.append(req.prompt)
        self.started_event.set()
        try:
            if self.gate is not None:
                await self.gate.wait()
            if self.delay_sec > 0:
                await asyncio.sleep(self.delay_sec)
            ms = round(self.delay_sec * 1000.0, 2)
            return InferenceResult(
                reply_text=f"Trả lời: {req.prompt}",
                ttft_ms=ms,
                total_answer_ms=ms,
                tts_audio_url=None,
                tts_generation_ms=0.0,
            )
        except asyncio.CancelledError:
            self.cancelled_prompts.append(req.prompt)
            raise
        finally:
            self.active -= 1


class AiServiceTestCase(unittest.IsolatedAsyncioTestCase):
    def _base_config(self, **overrides: Any) -> AiServiceConfig:
        params: dict[str, Any] = {
            "jwt_secret": TEST_SECRET,
            "queue_backend": "memory",
            "inference_mode": "mock",
            "mock_inference_delay_ms": 10,
            "max_concurrent_jobs": 2,
            "max_queue_size": 20,
            "request_timeout_sec": 5.0,
            "user_daily_quota": 20,
        }
        params.update(overrides)
        return AiServiceConfig(**params)

    async def test_health_and_status(self) -> None:
        app = create_app(config=self._base_config())
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                health_resp = await client.get("/health")
                self.assertEqual(health_resp.status_code, 200)
                health_json = health_resp.json()
                self.assertEqual(health_json["status"], "ok")
                self.assertEqual(health_json["service"], "ai-service-python")
                self.assertNotIn("success", health_json)

                status_resp = await client.get("/status")
                self.assertEqual(status_resp.status_code, 200)
                status_json = status_resp.json()
                self.assertTrue(status_json["success"])
                self.assertIn("serverTime", status_json)
                self.assertEqual(status_json["data"]["queueBackend"], "memory")
                self.assertEqual(status_json["data"]["maxConcurrentJobs"], 2)
                self.assertEqual(status_json["data"]["availableSlots"], 2)

    async def test_jwt_authentication(self) -> None:
        app = create_app(config=self._base_config())
        payload = {"cafeId": "cafe-1", "seatId": "seat-01", "prompt": "Xin chào"}
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                # Thiếu token
                r_missing = await client.post("/chat", json=payload)
                self.assertEqual(r_missing.status_code, 401)
                self.assertEqual(r_missing.json()["error"]["code"], "UNAUTHORIZED")

                # Sai chữ ký
                bad_sig = make_token(secret="wrong-secret")
                r_bad = await client.post("/chat", json=payload, headers=auth_headers(bad_sig))
                self.assertEqual(r_bad.status_code, 401)
                self.assertEqual(r_bad.json()["error"]["code"], "UNAUTHORIZED")

                # Token hết hạn
                expired = make_token(expires_delta_sec=-10)
                r_exp = await client.post("/chat", json=payload, headers=auth_headers(expired))
                self.assertEqual(r_exp.status_code, 401)
                self.assertEqual(r_exp.json()["error"]["code"], "UNAUTHORIZED")

                # Token hợp lệ
                valid = make_token()
                r_ok = await client.post("/chat", json=payload, headers=auth_headers(valid))
                self.assertEqual(r_ok.status_code, 200)
                self.assertTrue(r_ok.json()["success"])

    async def test_input_validation_and_dual_casing(self) -> None:
        app = create_app(config=self._base_config())
        token = make_token()
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                # Chấp nhận snake_case
                r_snake = await client.post(
                    "/chat",
                    json={"cafe_id": "cafe-1", "seat_id": "PC-02", "prompt": "  Chào bạn  ", "enable_tts": False},
                    headers=auth_headers(token),
                )
                self.assertEqual(r_snake.status_code, 200)
                self.assertIn("PC-02", r_snake.json()["data"]["replyText"])

                # Từ chối prompt toàn khoảng trắng
                r_blank = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-1", "seatId": "PC-02", "prompt": "   "},
                    headers=auth_headers(token),
                )
                self.assertEqual(r_blank.status_code, 422)
                self.assertFalse(r_blank.json()["success"])
                self.assertEqual(r_blank.json()["error"]["code"], "VALIDATION_ERROR")

                # Từ chối prompt > 1000 ký tự
                r_long = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-1", "seatId": "PC-02", "prompt": "a" * 1001},
                    headers=auth_headers(token),
                )
                self.assertEqual(r_long.status_code, 422)
                self.assertEqual(r_long.json()["error"]["code"], "VALIDATION_ERROR")

    async def test_sync_chat_returns_four_metrics(self) -> None:
        app = create_app(config=self._base_config(mock_inference_delay_ms=15))
        token = make_token()
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                resp = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-demo", "seatId": "seat-01", "prompt": "Gợi ý cấu hình chơi game"},
                    headers=auth_headers(token),
                )
                self.assertEqual(resp.status_code, 200)
                body = resp.json()
                self.assertTrue(body["success"])
                data = body["data"]
                self.assertEqual(data["status"], "COMPLETED")
                self.assertIn("replyText", data)
                self.assertEqual(data["remainingDailyQuota"], 19)
                metrics = data["metrics"]
                for key in ("queueDelayMs", "ttftMs", "totalAnswerMs", "ttsGenerationMs"):
                    self.assertIn(key, metrics)
                    self.assertGreaterEqual(metrics[key], 0.0)
                self.assertEqual(metrics["ttsGenerationMs"], 0.0)

    async def test_strict_concurrency_limit_and_fifo_queue(self) -> None:
        cfg = self._base_config(max_concurrent_jobs=2, max_queue_size=10)
        tracker = TrackingInferenceWrapper(cfg, delay_sec=0.06)
        app = create_app(config=cfg, inference=tracker)
        token = make_token()
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                tasks = [
                    client.post(
                        "/chat",
                        json={"cafeId": "cafe-1", "seatId": f"seat-{i}", "prompt": f"msg-{i}"},
                        headers=auth_headers(token),
                    )
                    for i in range(5)
                ]
                responses = await asyncio.gather(*tasks)

        self.assertLessEqual(tracker.peak_active, 2)
        self.assertEqual(len(tracker.started_prompts), 5)
        delays = []
        for resp in responses:
            self.assertEqual(resp.status_code, 200)
            data = resp.json()["data"]
            self.assertEqual(data["status"], "COMPLETED")
            delays.append(data["metrics"]["queueDelayMs"])
        # Các request xếp hàng phía sau phải có queueDelayMs > 0
        self.assertTrue(any(delay > 20.0 for delay in delays), f"Expected queued delay > 20ms, got {delays}")

    async def test_backpressure_queue_full(self) -> None:
        cfg = self._base_config(max_concurrent_jobs=1, max_queue_size=2)
        gate = asyncio.Event()
        tracker = TrackingInferenceWrapper(cfg, delay_sec=0.0, gate=gate)
        app = create_app(config=cfg, inference=tracker)
        token = make_token()
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                # Job 1 đi vào worker và bị giữ ở gate
                r1 = await client.post(
                    "/jobs",
                    json={"cafeId": "cafe-1", "seatId": "seat-1", "prompt": "job-1"},
                    headers=auth_headers(token),
                )
                self.assertEqual(r1.status_code, 202)
                await asyncio.wait_for(tracker.started_event.wait(), timeout=2.0)

                # Job 2 & 3 chiếm đầy hàng đợi (max_queue_size=2)
                r2 = await client.post(
                    "/jobs",
                    json={"cafeId": "cafe-1", "seatId": "seat-2", "prompt": "job-2"},
                    headers=auth_headers(token),
                )
                r3 = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-1", "seatId": "seat-3", "prompt": "job-3", "asyncMode": True},
                    headers=auth_headers(token),
                )
                self.assertEqual(r2.status_code, 202)
                self.assertEqual(r2.json()["data"]["queuePosition"], 1)
                self.assertEqual(r3.status_code, 202)
                self.assertEqual(r3.json()["data"]["queuePosition"], 2)

                # Job 4 bị từ chối ngay với 503 AI_QUEUE_FULL
                r4 = await client.post(
                    "/jobs",
                    json={"cafeId": "cafe-1", "seatId": "seat-4", "prompt": "job-4"},
                    headers=auth_headers(token),
                )
                self.assertEqual(r4.status_code, 503)
                self.assertEqual(r4.json()["error"]["code"], "AI_QUEUE_FULL")

                gate.set()

    async def test_job_status_and_ownership(self) -> None:
        app = create_app(config=self._base_config())
        owner_token = make_token(sub="user-owner", username="owner")
        other_token = make_token(sub="user-other", username="other")
        admin_token = make_token(sub="user-admin", username="admin", role="ADMIN")
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                created = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-1", "seatId": "seat-1", "prompt": "Kiểm tra quyền"},
                    headers=auth_headers(owner_token),
                )
                job_id = created.json()["data"]["jobId"]

                r_owner = await client.get(f"/jobs/{job_id}", headers=auth_headers(owner_token))
                self.assertEqual(r_owner.status_code, 200)

                r_other = await client.get(f"/jobs/{job_id}", headers=auth_headers(other_token))
                self.assertEqual(r_other.status_code, 403)
                self.assertEqual(r_other.json()["error"]["code"], "NOT_OWNED_RESOURCE")

                r_admin = await client.get(f"/jobs/{job_id}", headers=auth_headers(admin_token))
                self.assertEqual(r_admin.status_code, 200)

                r_missing = await client.get("/jobs/non-existent-id", headers=auth_headers(owner_token))
                self.assertEqual(r_missing.status_code, 404)
                self.assertEqual(r_missing.json()["error"]["code"], "RESOURCE_NOT_FOUND")

    async def test_cancel_queued_processing_and_completed_jobs(self) -> None:
        cfg = self._base_config(max_concurrent_jobs=1, max_queue_size=5)
        gate = asyncio.Event()
        tracker = TrackingInferenceWrapper(cfg, delay_sec=0.0, gate=gate)
        app = create_app(config=cfg, inference=tracker)
        owner_token = make_token(sub="user-1", username="player1")
        other_token = make_token(sub="user-2", username="player2")
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                # Job 1 giữ worker
                j1 = (await client.post(
                    "/jobs",
                    json={"cafeId": "c1", "seatId": "s1", "prompt": "active-job"},
                    headers=auth_headers(owner_token),
                )).json()["data"]["jobId"]
                await asyncio.wait_for(tracker.started_event.wait(), timeout=2.0)

                # Job 2 & Job 3 xếp hàng
                j2 = (await client.post(
                    "/jobs",
                    json={"cafeId": "c1", "seatId": "s2", "prompt": "queued-cancel"},
                    headers=auth_headers(owner_token),
                )).json()["data"]["jobId"]
                j3 = (await client.post(
                    "/jobs",
                    json={"cafeId": "c1", "seatId": "s3", "prompt": "queued-run"},
                    headers=auth_headers(owner_token),
                )).json()["data"]["jobId"]

                # User khác không được hủy
                r_forbid = await client.post(f"/jobs/{j2}/cancel", headers=auth_headers(other_token))
                self.assertEqual(r_forbid.status_code, 403)
                self.assertEqual(r_forbid.json()["error"]["code"], "NOT_OWNED_RESOURCE")

                # Hủy job đang QUEUED
                r_c2 = await client.post(f"/jobs/{j2}/cancel", headers=auth_headers(owner_token))
                self.assertEqual(r_c2.status_code, 200)
                self.assertEqual(r_c2.json()["data"]["status"], "CANCELLED")

                # Mở gate trước khi kiểm chứng j3 sẽ chạy ngay sau khi hủy j1 (worker pool không bị chết)
                r_c1 = await client.post(f"/jobs/{j1}/cancel", headers=auth_headers(owner_token))
                self.assertEqual(r_c1.status_code, 200)
                self.assertEqual(r_c1.json()["data"]["status"], "CANCELLED")
                gate.set()

                # Chờ j3 hoàn tất (bỏ qua j2 đã hủy)
                for _ in range(50):
                    poll = await client.get(f"/jobs/{j3}", headers=auth_headers(owner_token))
                    if poll.json()["data"]["status"] == "COMPLETED":
                        break
                    await asyncio.sleep(0.02)
                self.assertEqual(poll.json()["data"]["status"], "COMPLETED")
                self.assertIn("active-job", tracker.cancelled_prompts)
                self.assertNotIn("queued-cancel", tracker.started_prompts)

                # Không thể hủy job đã COMPLETED
                r_c3 = await client.post(f"/jobs/{j3}/cancel", headers=auth_headers(owner_token))
                self.assertEqual(r_c3.status_code, 409)
                self.assertEqual(r_c3.json()["error"]["code"], "CONFLICT_DUPLICATE")

    async def test_timeout_returns_504(self) -> None:
        cfg = self._base_config(max_concurrent_jobs=1, request_timeout_sec=0.08)
        tracker = TrackingInferenceWrapper(cfg, delay_sec=0.4)
        app = create_app(config=cfg, inference=tracker)
        token = make_token()
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                resp = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-1", "seatId": "seat-1", "prompt": "Câu hỏi chậm"},
                    headers=auth_headers(token),
                )
                self.assertEqual(resp.status_code, 504)
                body = resp.json()
                self.assertFalse(body["success"])
                self.assertEqual(body["error"]["code"], "AI_TIMEOUT")
                job_id = body["error"]["details"]["jobId"]

                status_resp = await client.get(f"/jobs/{job_id}", headers=auth_headers(token))
                self.assertEqual(status_resp.status_code, 200)
                self.assertEqual(status_resp.json()["data"]["status"], "TIMEOUT")

    async def test_redis_state_sync_and_quota(self) -> None:
        fake_redis = FakeAsyncRedis()
        cfg = self._base_config(queue_backend="redis", user_daily_quota=5)
        app = create_app(config=cfg, redis_client=fake_redis)
        token = make_token(sub="user-redis", username="redis_user")
        async with app.router.lifespan_context(app):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                health = (await client.get("/health")).json()
                self.assertEqual(health["queueBackend"], "redis")
                self.assertTrue(health["redisConnected"])

                r_chat = await client.post(
                    "/chat",
                    json={"cafeId": "cafe-1", "seatId": "seat-05", "prompt": "Kiểm tra Redis"},
                    headers=auth_headers(token),
                )
                self.assertEqual(r_chat.status_code, 200)
                job_id = r_chat.json()["data"]["jobId"]
                self.assertEqual(r_chat.json()["data"]["remainingDailyQuota"], 4)

                # Job được lưu trên Redis & queue sets được dọn sạch
                raw_job = await fake_redis.get(redis_job_key(job_id))
                self.assertIsNotNone(raw_job)
                saved = json.loads(raw_job or "{}")
                self.assertEqual(saved["status"], "COMPLETED")
                self.assertEqual(fake_redis.lists.get(REDIS_PENDING_KEY, []), [])
                self.assertEqual(fake_redis.sets.get(REDIS_PROCESSING_KEY, set()), set())

                # Kiểm tra key quota đúng hợp đồng `ai:quota:{userId}:{YYYY-MM-DD}`
                q_key = redis_quota_key("user-redis", utc_today_iso())
                self.assertEqual(await fake_redis.get(q_key), "1")
                self.assertIn(q_key, fake_redis.ttls)

                r_quota = await client.get("/quota", headers=auth_headers(token))
                self.assertEqual(r_quota.status_code, 200)
                q_data = r_quota.json()["data"]
                self.assertEqual(q_data["dailyLimit"], 5)
                self.assertEqual(q_data["usedToday"], 1)
                self.assertEqual(q_data["remainingDailyQuota"], 4)


if __name__ == "__main__":
    unittest.main()

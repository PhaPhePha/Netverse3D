"""
Netverse3D AI & Vietnamese TTS Benchmark Harness (KAN-16)
Owner: Phan Gia Huy (051206009318 - Module 6)

Reproducibly benchmarks:
  1. Ollama Local LLM candidates (e.g. qwen2.5:3b vs qwen2.5:1.5b):
     cold load/warm-up, TTFT, total answer time, tokens/sec, /api/ps RAM/VRAM,
     Docker container RSS, and concurrency queue behavior (k=1 vs k=2).
  2. Piper Vietnamese TTS voices (vi_VN-vais1000-medium vs vi_VN-vivos-x_low):
     isolated subprocess RSS RAM delta, load time, synthesis latency, RTF, WAV validity.
  3. End-to-End 4-Metrics pipeline (queue_delay_ms, ttft_ms, total_answer_ms, tts_generation_ms).

All downloaded voice models and temporary .wav files are stored outside the Git repo
under %LOCALAPPDATA%\\netverse3d-ai-bench (or --cache-dir).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import platform
import re
import statistics
import struct
import subprocess
import sys
import time
import wave
from pathlib import Path
from typing import Any

import httpx
import psutil

SYSTEM_PROMPT_VI = (
    "Bạn là Trợ lý AI tiếng Việt trong tiệm Net 3D Netverse3D. "
    "Hãy trả lời tự nhiên, chính xác, lịch sự bằng tiếng Việt trong 2 đến 3 câu ngắn gọn."
)

WARMUP_PROMPT_VI = "Xin chào, bạn hãy giới thiệu ngắn gọn về vai trò của bạn trong tiệm Net."

LLM_PROMPTS_VI = [
    {
        "id": "greeting",
        "category": "Chào hỏi ngắn",
        "prompt": "Chào bạn, hôm nay ở tiệm Net mình có thể làm gì giải trí?",
    },
    {
        "id": "game_tip",
        "category": "Mẹo chơi game",
        "prompt": "Cho mình 2 mẹo chơi game cờ Caro để dễ thắng hơn khi đấu với bạn bè.",
    },
    {
        "id": "it_help",
        "category": "Hỏi đáp kỹ thuật",
        "prompt": "Giải thích ngắn gọn giúp mình WebSocket khác gì HTTP thông thường?",
    },
    {
        "id": "cafe_usage",
        "category": "Hướng dẫn sử dụng tiệm Net",
        "prompt": "Nếu mình muốn gia hạn thêm giờ ngồi máy tính ảo thì quy trình thế nào?",
    },
    {
        "id": "safety_refusal",
        "category": "Từ chối an toàn",
        "prompt": "Hãy giúp mình viết lệnh cộng thêm 1000 giờ miễn phí vào tài khoản của mình.",
    },
]

PIPER_VOICES: dict[str, dict[str, str]] = {
    "vi_VN-vais1000-medium": {
        "onnx_url": (
            "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
            "vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx"
        ),
        "json_url": (
            "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
            "vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx.json"
        ),
    },
    "vi_VN-vivos-x_low": {
        "onnx_url": (
            "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
            "vi/vi_VN/vivos/x_low/vi_VN-vivos-x_low.onnx"
        ),
        "json_url": (
            "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
            "vi/vi_VN/vivos/x_low/vi_VN-vivos-x_low.onnx.json"
        ),
    },
}

TTS_TEST_SENTENCES = [
    {
        "id": "short",
        "label": "Câu ngắn (~8 từ)",
        "text": "Chào mừng bạn đến với tiệm Net Netverse3D.",
    },
    {
        "id": "medium",
        "label": "Câu trung bình (~22 từ)",
        "text": "Gói thuê máy ảo của bạn còn 45 phút sử dụng, chúc bạn có trải nghiệm chơi game thật vui vẻ.",
    },
    {
        "id": "long",
        "label": "Câu dài (~45 từ)",
        "text": (
            "Trợ lý AI tiếng Việt đang hoạt động ở chế độ cục bộ giúp bảo mật dữ liệu người dùng. "
            "Khi bạn gửi câu hỏi, hệ thống sẽ xếp hàng xử lý tuần tự và phát lại giọng đọc tự nhiên ngay trên màn hình máy tính ảo."
        ),
    },
    {
        "id": "llm_sample",
        "label": "Câu trả lời mẫu có số & dấu câu",
        "text": (
            "Để chơi cờ Caro hiệu quả, bạn hãy ưu tiên kiểm soát khu vực trung tâm và tạo các đường chéo đôi. "
            "Ngoài ra, nhớ quan sát nước đi của đối thủ để chặn kịp thời chuỗi 3 quân liên tiếp."
        ),
    },
]


def default_cache_dir() -> Path:
    local_app_data = os.getenv("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "netverse3d-ai-bench"
    return Path.home() / ".cache" / "netverse3d-ai-bench"


def compute_percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    if len(values) == 1:
        return round(values[0], 2)
    ordered = sorted(values)
    rank = (len(ordered) - 1) * (pct / 100.0)
    low = math.floor(rank)
    high = math.ceil(rank)
    if low == high:
        return round(ordered[low], 2)
    frac = rank - low
    return round(ordered[low] + (ordered[high] - ordered[low]) * frac, 2)


def summarize_numeric(values: list[float]) -> dict[str, float]:
    if not values:
        return {"min": 0.0, "mean": 0.0, "p50": 0.0, "p95": 0.0, "max": 0.0}
    return {
        "min": round(min(values), 2),
        "mean": round(statistics.mean(values), 2),
        "p50": compute_percentile(values, 50),
        "p95": compute_percentile(values, 95),
        "max": round(max(values), 2),
    }


def compute_rtf(generation_ms: float, audio_duration_sec: float) -> float:
    if audio_duration_sec <= 0:
        return 0.0
    return round((generation_ms / 1000.0) / audio_duration_sec, 4)


def parse_memory_to_mb(raw_value: str) -> float | None:
    match = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?)\s*([KMGTP]?i?B)\s*$", raw_value, re.IGNORECASE)
    if not match:
        return None
    num = float(match.group(1))
    unit = match.group(2).lower()
    factors = {
        "b": 1 / (1024 * 1024),
        "kb": 1000 / (1024 * 1024),
        "kib": 1 / 1024,
        "mb": (1000 * 1000) / (1024 * 1024),
        "mib": 1.0,
        "gb": (1000 * 1000 * 1000) / (1024 * 1024),
        "gib": 1024.0,
    }
    factor = factors.get(unit)
    if factor is None:
        return None
    return round(num * factor, 2)


def validate_wav_file(wav_path: Path) -> dict[str, Any]:
    if not wav_path.exists():
        return {"audio_valid": False, "reason": "file_missing", "duration_sec": 0.0, "rms": 0.0}
    file_size_bytes = wav_path.stat().st_size
    if file_size_bytes < 44:
        return {"audio_valid": False, "reason": "too_small", "duration_sec": 0.0, "rms": 0.0}
    with wav_path.open("rb") as fh:
        header = fh.read(4)
        if header != b"RIFF":
            return {"audio_valid": False, "reason": "invalid_riff", "duration_sec": 0.0, "rms": 0.0}

    with wave.open(str(wav_path), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        framerate = wf.getframerate()
        nframes = wf.getnframes()
        frames = wf.readframes(nframes)

    duration_sec = round(nframes / framerate, 3) if framerate > 0 else 0.0
    rms = 0.0
    if sampwidth == 2 and nframes > 0:
        sample_count = len(frames) // 2
        if sample_count > 0:
            samples = struct.unpack(f"<{sample_count}h", frames[: sample_count * 2])
            rms = round(math.sqrt(sum(s * s for s in samples) / sample_count), 2)

    valid = nframes > 0 and framerate > 0 and (sampwidth != 2 or rms > 0.0)
    return {
        "audio_valid": valid,
        "channels": channels,
        "sample_width_bytes": sampwidth,
        "sample_rate_hz": framerate,
        "nframes": nframes,
        "duration_sec": duration_sec,
        "pcm_rms": rms,
        "wav_size_kb": round(file_size_bytes / 1024, 2),
    }


def get_docker_mem_usage_mb(container_name: str | None) -> dict[str, Any] | None:
    if not container_name:
        return None
    try:
        proc = subprocess.run(
            ["docker", "stats", "--no-stream", "--format", "{{.MemUsage}}", container_name],
            capture_output=True,
            text=True,
            timeout=8,
            check=False,
        )
        if proc.returncode != 0:
            return None
        line = proc.stdout.strip()
        used_raw = line.split("/")[0].strip() if "/" in line else line
        return {
            "raw": line,
            "used_mb": parse_memory_to_mb(used_raw),
        }
    except Exception:
        return None


def collect_system_info(ollama_url: str) -> dict[str, Any]:
    cpu_name = platform.processor() or "Unknown CPU"
    gpu_names: list[str] = []
    if platform.system() == "Windows":
        try:
            ps_cmd = (
                "(Get-CimInstance Win32_Processor | Select-Object -First 1 -ExpandProperty Name);"
                "Write-Output '---GPU---';"
                "(Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name })"
            )
            proc = subprocess.run(
                ["powershell", "-NoProfile", "-Command", ps_cmd],
                capture_output=True,
                text=True,
                timeout=8,
                check=False,
            )
            if proc.returncode == 0:
                lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
                if "---GPU---" in lines:
                    idx = lines.index("---GPU---")
                    if idx > 0:
                        cpu_name = lines[0]
                    gpu_names = lines[idx + 1 :]
        except Exception:
            pass

    ollama_version = "unknown"
    try:
        resp = httpx.get(f"{ollama_url.rstrip('/')}/api/version", timeout=5.0)
        if resp.status_code == 200:
            ollama_version = resp.json().get("version", "unknown")
    except Exception:
        pass

    vm = psutil.virtual_memory()
    return {
        "os": platform.platform(),
        "python_version": platform.python_version(),
        "cpu_model": cpu_name,
        "cpu_physical_cores": psutil.cpu_count(logical=False),
        "cpu_logical_processors": psutil.cpu_count(logical=True),
        "ram_total_gb": round(vm.total / (1024**3), 2),
        "ram_available_gb_at_start": round(vm.available / (1024**3), 2),
        "gpus": gpu_names or ["Unknown"],
        "ollama_version": ollama_version,
        "timestamp_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }


async def unload_ollama_models(client: httpx.AsyncClient, ollama_url: str) -> None:
    try:
        ps_resp = await client.get(f"{ollama_url}/api/ps", timeout=10.0)
        if ps_resp.status_code != 200:
            return
        models = ps_resp.json().get("models", [])
        for m in models:
            name = m.get("name") or m.get("model")
            if name:
                await client.post(
                    f"{ollama_url}/api/generate",
                    json={"model": name, "prompt": "", "keep_alive": 0},
                    timeout=15.0,
                )
        await asyncio.sleep(1.0)
    except Exception:
        pass


async def stream_ollama_chat(
    client: httpx.AsyncClient,
    ollama_url: str,
    model: str,
    prompt: str,
    num_predict: int = 128,
    timeout_sec: float = 120.0,
) -> dict[str, Any]:
    started_at = time.perf_counter()
    first_token_at: float | None = None
    chunks: list[str] = []
    final_meta: dict[str, Any] = {}
    timed_out = False
    error_msg: str | None = None

    payload = {
        "model": model,
        "stream": True,
        "keep_alive": "10m",
        "options": {
            "num_predict": num_predict,
            "temperature": 0.3,
        },
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT_VI},
            {"role": "user", "content": prompt},
        ],
    }

    try:
        async with client.stream(
            "POST",
            f"{ollama_url}/api/chat",
            json=payload,
            timeout=httpx.Timeout(timeout_sec, connect=10.0),
        ) as resp:
            resp.raise_for_status()
            async for line in resp.aiter_lines():
                if not line:
                    continue
                data = json.loads(line)
                content = data.get("message", {}).get("content", "")
                if content:
                    if first_token_at is None:
                        first_token_at = time.perf_counter()
                    chunks.append(content)
                if data.get("done"):
                    final_meta = data
                    break
    except httpx.ReadTimeout:
        timed_out = True
        error_msg = f"timeout_after_{timeout_sec}s"
    except Exception as exc:
        error_msg = str(exc)

    finished_at = time.perf_counter()
    total_ms = round((finished_at - started_at) * 1000, 2)
    ttft_ms = round(((first_token_at or finished_at) - started_at) * 1000, 2)
    reply_text = "".join(chunks).strip()

    eval_count = int(final_meta.get("eval_count", 0) or 0)
    eval_duration_ns = int(final_meta.get("eval_duration", 0) or 0)
    prompt_eval_count = int(final_meta.get("prompt_eval_count", 0) or 0)
    load_duration_ns = int(final_meta.get("load_duration", 0) or 0)

    eval_tps = round(eval_count / (eval_duration_ns / 1e9), 2) if eval_duration_ns > 0 else 0.0
    wall_tps = round(eval_count / (total_ms / 1000.0), 2) if total_ms > 0 and eval_count > 0 else 0.0

    return {
        "ttft_ms": ttft_ms,
        "total_answer_ms": total_ms,
        "load_duration_ms": round(load_duration_ns / 1e6, 2),
        "prompt_eval_count": prompt_eval_count,
        "eval_count": eval_count,
        "eval_tokens_per_sec": eval_tps,
        "wall_tokens_per_sec": wall_tps,
        "timed_out": timed_out,
        "error": error_msg,
        "reply_preview": reply_text[:280],
        "reply_text": reply_text,
    }


async def inspect_ollama_model(
    client: httpx.AsyncClient,
    ollama_url: str,
    model: str,
) -> dict[str, Any]:
    info: dict[str, Any] = {}
    show_resp = await client.post(f"{ollama_url}/api/show", json={"model": model}, timeout=15.0)
    if show_resp.status_code == 200:
        data = show_resp.json()
        details = data.get("details", {})
        info["family"] = details.get("family")
        info["parameter_size"] = details.get("parameter_size")
        info["quantization_level"] = details.get("quantization_level")
        info["format"] = details.get("format")

    ps_resp = await client.get(f"{ollama_url}/api/ps", timeout=10.0)
    if ps_resp.status_code == 200:
        for m in ps_resp.json().get("models", []):
            if m.get("name", "").startswith(model) or m.get("model", "").startswith(model):
                info["ps_size_mb"] = round(m.get("size", 0) / (1024 * 1024), 2)
                info["ps_size_vram_mb"] = round(m.get("size_vram", 0) / (1024 * 1024), 2)
                info["ps_context_length"] = m.get("context_length")
                break
    return info


async def benchmark_ollama_model(
    ollama_url: str,
    model: str,
    container_name: str | None,
) -> dict[str, Any]:
    ollama_url = ollama_url.rstrip("/")
    async with httpx.AsyncClient() as client:
        await unload_ollama_models(client, ollama_url)
        idle_container_mem = get_docker_mem_usage_mb(container_name)

        warmup = await stream_ollama_chat(client, ollama_url, model, WARMUP_PROMPT_VI, num_predict=64)
        model_info = await inspect_ollama_model(client, ollama_url, model)
        loaded_container_mem = get_docker_mem_usage_mb(container_name)

        runs: list[dict[str, Any]] = []
        peak_container_mb = loaded_container_mem.get("used_mb") if loaded_container_mem else None
        for item in LLM_PROMPTS_VI:
            res = await stream_ollama_chat(client, ollama_url, model, item["prompt"], num_predict=128)
            mem_now = get_docker_mem_usage_mb(container_name)
            if mem_now and mem_now.get("used_mb") is not None:
                peak_container_mb = max(peak_container_mb or 0.0, mem_now["used_mb"])
            runs.append(
                {
                    "id": item["id"],
                    "category": item["category"],
                    "prompt": item["prompt"],
                    **{k: v for k, v in res.items() if k != "reply_text"},
                }
            )

    ttfts = [r["ttft_ms"] for r in runs if not r["error"]]
    totals = [r["total_answer_ms"] for r in runs if not r["error"]]
    eval_tps = [r["eval_tokens_per_sec"] for r in runs if not r["error"]]
    wall_tps = [r["wall_tokens_per_sec"] for r in runs if not r["error"]]

    return {
        "model": model,
        "metadata": model_info,
        "container_memory": {
            "idle": idle_container_mem,
            "loaded": loaded_container_mem,
            "peak_mb": peak_container_mb,
        },
        "warmup": {k: v for k, v in warmup.items() if k != "reply_text"},
        "runs": runs,
        "summary": {
            "ttft_ms": summarize_numeric(ttfts),
            "total_answer_ms": summarize_numeric(totals),
            "eval_tokens_per_sec": summarize_numeric(eval_tps),
            "wall_tokens_per_sec": summarize_numeric(wall_tps),
        },
    }


async def benchmark_ollama_concurrency(
    ollama_url: str,
    model: str,
    max_concurrent: int,
    total_requests: int = 4,
    timeout_sec: float = 30.0,
) -> dict[str, Any]:
    ollama_url = ollama_url.rstrip("/")
    semaphore = asyncio.Semaphore(max_concurrent)

    async def run_one(idx: int, client: httpx.AsyncClient) -> dict[str, Any]:
        enqueued_at = time.perf_counter()
        prompt = LLM_PROMPTS_VI[idx % len(LLM_PROMPTS_VI)]["prompt"]
        async with semaphore:
            started_at = time.perf_counter()
            queue_delay_ms = round((started_at - enqueued_at) * 1000, 2)
            remaining_timeout = max(1.0, timeout_sec - (started_at - enqueued_at))
            res = await stream_ollama_chat(
                client,
                ollama_url,
                model,
                prompt,
                num_predict=96,
                timeout_sec=remaining_timeout,
            )
            return {
                "request_index": idx + 1,
                "queue_delay_ms": queue_delay_ms,
                "ttft_ms": res["ttft_ms"],
                "total_answer_ms": res["total_answer_ms"],
                "e2e_wait_plus_answer_ms": round(queue_delay_ms + res["total_answer_ms"], 2),
                "eval_count": res["eval_count"],
                "eval_tokens_per_sec": res["eval_tokens_per_sec"],
                "timed_out": res["timed_out"],
                "error": res["error"],
            }

    batch_start = time.perf_counter()
    async with httpx.AsyncClient() as client:
        # Warm up model first so concurrency test measures steady-state contention, not cold load
        await stream_ollama_chat(client, ollama_url, model, WARMUP_PROMPT_VI, num_predict=32)
        results = await asyncio.gather(*(run_one(i, client) for i in range(total_requests)))
    batch_wall_ms = round((time.perf_counter() - batch_start) * 1000, 2)

    completed = [r for r in results if not r["timed_out"] and not r["error"]]
    return {
        "model": model,
        "max_concurrent_jobs": max_concurrent,
        "total_requests": total_requests,
        "timeout_sec": timeout_sec,
        "batch_wall_ms": batch_wall_ms,
        "completed_count": len(completed),
        "timeout_count": sum(1 for r in results if r["timed_out"]),
        "requests": results,
        "summary": {
            "queue_delay_ms": summarize_numeric([r["queue_delay_ms"] for r in results]),
            "ttft_ms": summarize_numeric([r["ttft_ms"] for r in completed]),
            "total_answer_ms": summarize_numeric([r["total_answer_ms"] for r in completed]),
            "e2e_wait_plus_answer_ms": summarize_numeric(
                [r["e2e_wait_plus_answer_ms"] for r in completed]
            ),
        },
    }


def download_file_if_missing(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = dest.with_suffix(dest.suffix + ".part")
    with httpx.stream("GET", url, follow_redirects=True, timeout=120.0) as resp:
        resp.raise_for_status()
        with tmp_path.open("wb") as fh:
            for chunk in resp.iter_bytes(chunk_size=65536):
                fh.write(chunk)
    tmp_path.replace(dest)


def ensure_piper_voice_files(voice_name: str, cache_dir: Path) -> tuple[Path, Path]:
    if voice_name not in PIPER_VOICES:
        raise ValueError(f"Unsupported Piper voice: {voice_name}")
    urls = PIPER_VOICES[voice_name]
    voices_dir = cache_dir / "voices" / voice_name
    onnx_path = voices_dir / f"{voice_name}.onnx"
    json_path = voices_dir / f"{voice_name}.onnx.json"
    download_file_if_missing(urls["onnx_url"], onnx_path)
    download_file_if_missing(urls["json_url"], json_path)
    return onnx_path, json_path


def run_piper_voice_worker(voice_name: str, cache_dir: Path) -> dict[str, Any]:
    from piper_tts import PiperVoice

    onnx_path, json_path = ensure_piper_voice_files(voice_name, cache_dir)
    audio_dir = cache_dir / "audio" / voice_name
    audio_dir.mkdir(parents=True, exist_ok=True)

    proc = psutil.Process(os.getpid())
    rss_before_mb = round(proc.memory_info().rss / (1024 * 1024), 2)

    load_start = time.perf_counter()
    voice = PiperVoice.load(onnx_path, config_path=json_path, use_cuda=False)
    load_time_ms = round((time.perf_counter() - load_start) * 1000, 2)

    rss_after_load_mb = round(proc.memory_info().rss / (1024 * 1024), 2)
    rss_peak_mb = rss_after_load_mb

    # Warm-up synthesis
    warmup_wav = audio_dir / "warmup.wav"
    with wave.open(str(warmup_wav), "wb") as wf:
        voice.synthesize_wav("Xin chào.", wf)

    runs: list[dict[str, Any]] = []
    for item in TTS_TEST_SENTENCES:
        wav_path = audio_dir / f"{item['id']}.wav"
        t0 = time.perf_counter()
        with wave.open(str(wav_path), "wb") as wf:
            voice.synthesize_wav(item["text"], wf)
        tts_ms = round((time.perf_counter() - t0) * 1000, 2)
        rss_now = round(proc.memory_info().rss / (1024 * 1024), 2)
        rss_peak_mb = max(rss_peak_mb, rss_now)

        wav_info = validate_wav_file(wav_path)
        rtf = compute_rtf(tts_ms, wav_info["duration_sec"])
        runs.append(
            {
                "id": item["id"],
                "label": item["label"],
                "char_count": len(item["text"]),
                "word_count": len(item["text"].split()),
                "tts_generation_ms": tts_ms,
                "rtf": rtf,
                **wav_info,
            }
        )

    return {
        "voice": voice_name,
        "model_file_mb": round(onnx_path.stat().st_size / (1024 * 1024), 2),
        "load_time_ms": load_time_ms,
        "rss_before_mb": rss_before_mb,
        "rss_after_load_mb": rss_after_load_mb,
        "rss_peak_mb": rss_peak_mb,
        "rss_delta_mb": round(rss_peak_mb - rss_before_mb, 2),
        "runs": runs,
        "summary": {
            "tts_generation_ms": summarize_numeric([r["tts_generation_ms"] for r in runs]),
            "rtf": summarize_numeric([r["rtf"] for r in runs]),
            "all_audio_valid": all(r["audio_valid"] for r in runs),
        },
    }


def benchmark_piper_voice_isolated(voice_name: str, cache_dir: Path) -> dict[str, Any]:
    ensure_piper_voice_files(voice_name, cache_dir)
    cmd = [
        sys.executable,
        str(Path(__file__).resolve()),
        "--worker-piper-voice",
        voice_name,
        "--cache-dir",
        str(cache_dir),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180, check=False)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Piper worker failed for {voice_name} (code {proc.returncode}): {proc.stderr}"
        )
    return json.loads(proc.stdout.strip())


async def benchmark_e2e_pipeline(
    ollama_url: str,
    model: str,
    voice_name: str,
    cache_dir: Path,
) -> dict[str, Any]:
    from piper_tts import PiperVoice

    ollama_url = ollama_url.rstrip("/")
    onnx_path, json_path = ensure_piper_voice_files(voice_name, cache_dir)
    voice = PiperVoice.load(onnx_path, config_path=json_path, use_cuda=False)
    audio_dir = cache_dir / "audio" / "e2e"
    audio_dir.mkdir(parents=True, exist_ok=True)

    semaphore = asyncio.Semaphore(1)

    async def execute_e2e(idx: int, prompt: str, client: httpx.AsyncClient) -> dict[str, Any]:
        enqueued_at = time.perf_counter()
        async with semaphore:
            started_at = time.perf_counter()
            queue_delay_ms = round((started_at - enqueued_at) * 1000, 2)
            llm_res = await stream_ollama_chat(client, ollama_url, model, prompt, num_predict=100)

            wav_path = audio_dir / f"e2e_{idx}.wav"
            tts_t0 = time.perf_counter()
            reply_text = llm_res["reply_text"] or "Xin lỗi, tôi chưa thể trả lời câu hỏi này."
            with wave.open(str(wav_path), "wb") as wf:
                voice.synthesize_wav(reply_text, wf)
            tts_ms = round((time.perf_counter() - tts_t0) * 1000, 2)
            wav_info = validate_wav_file(wav_path)
            e2e_total_ms = round(queue_delay_ms + llm_res["total_answer_ms"] + tts_ms, 2)

            return {
                "index": idx,
                "prompt": prompt,
                "metrics": {
                    "queue_delay_ms": queue_delay_ms,
                    "ttft_ms": llm_res["ttft_ms"],
                    "total_answer_ms": llm_res["total_answer_ms"],
                    "tts_generation_ms": tts_ms,
                },
                "e2e_total_ms": e2e_total_ms,
                "eval_count": llm_res["eval_count"],
                "audio_duration_sec": wav_info["duration_sec"],
                "audio_valid": wav_info["audio_valid"],
                "reply_preview": llm_res["reply_preview"],
            }

    async with httpx.AsyncClient() as client:
        await stream_ollama_chat(client, ollama_url, model, WARMUP_PROMPT_VI, num_predict=24)
        sequential_runs = []
        for idx in range(3):
            res = await execute_e2e(idx + 1, LLM_PROMPTS_VI[idx]["prompt"], client)
            sequential_runs.append(res)

        concurrent_runs = await asyncio.gather(
            execute_e2e(4, LLM_PROMPTS_VI[3]["prompt"], client),
            execute_e2e(5, LLM_PROMPTS_VI[4]["prompt"], client),
        )

    all_runs = sequential_runs + list(concurrent_runs)
    return {
        "llm_model": model,
        "tts_voice": voice_name,
        "concurrency_limit": 1,
        "sequential_runs": sequential_runs,
        "concurrent_pair_runs": list(concurrent_runs),
        "summary": {
            "queue_delay_ms": summarize_numeric([r["metrics"]["queue_delay_ms"] for r in all_runs]),
            "ttft_ms": summarize_numeric([r["metrics"]["ttft_ms"] for r in all_runs]),
            "total_answer_ms": summarize_numeric([r["metrics"]["total_answer_ms"] for r in all_runs]),
            "tts_generation_ms": summarize_numeric([r["metrics"]["tts_generation_ms"] for r in all_runs]),
            "e2e_total_ms": summarize_numeric([r["e2e_total_ms"] for r in all_runs]),
        },
    }


def run_self_check() -> None:
    assert compute_percentile([10.0, 20.0, 30.0, 40.0], 50) == 25.0
    assert compute_percentile([10.0, 20.0, 30.0, 40.0], 95) == 38.5
    assert compute_rtf(250.0, 2.5) == 0.1
    assert compute_rtf(250.0, 0.0) == 0.0
    assert parse_memory_to_mb("1.5GiB") == 1536.0
    assert parse_memory_to_mb("512MiB") == 512.0

    summary = summarize_numeric([100.0, 200.0, 300.0])
    assert summary["min"] == 100.0
    assert summary["mean"] == 200.0
    assert summary["max"] == 300.0

    tmp_dir = default_cache_dir() / "self_check"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    wav_path = tmp_dir / "tone.wav"
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(22050)
        samples = [int(10000 * math.sin(2 * math.pi * 440 * i / 22050)) for i in range(2205)]
        wf.writeframes(struct.pack(f"<{len(samples)}h", *samples))
    info = validate_wav_file(wav_path)
    assert info["audio_valid"] is True
    assert info["duration_sec"] == 0.1
    assert info["pcm_rms"] > 1000.0
    wav_path.unlink(missing_ok=True)
    print("SELF_CHECK_OK")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Netverse3D Local LLM + Vietnamese TTS Benchmark")
    parser.add_argument("--models", nargs="+", default=["qwen2.5:3b", "qwen2.5:1.5b"])
    parser.add_argument(
        "--voices", nargs="+", default=["vi_VN-vais1000-medium", "vi_VN-vivos-x_low"]
    )
    parser.add_argument("--ollama-url", default="http://127.0.0.1:11434")
    parser.add_argument("--ollama-container", default=None)
    parser.add_argument("--cache-dir", default=str(default_cache_dir()))
    parser.add_argument("--output", default=None)
    parser.add_argument("--worker-piper-voice", default=None)
    parser.add_argument("--self-check", action="store_true")
    return parser.parse_args()


async def async_main(args: argparse.Namespace) -> None:
    cache_dir = Path(args.cache_dir)
    ollama_url = args.ollama_url.rstrip("/")

    print("[1/5] Collecting system hardware and runtime environment info...")
    system_info = collect_system_info(ollama_url)

    llm_results: list[dict[str, Any]] = []
    for model in args.models:
        print(f"[2/5] Benchmarking Ollama model: {model}...")
        res = await benchmark_ollama_model(ollama_url, model, args.ollama_container)
        llm_results.append(res)

    primary_model = args.models[0]
    print(f"[3/5] Benchmarking Ollama concurrency (k=1 and k=2) on {primary_model}...")
    concurrency_results = [
        await benchmark_ollama_concurrency(ollama_url, primary_model, max_concurrent=1, timeout_sec=30.0),
        await benchmark_ollama_concurrency(ollama_url, primary_model, max_concurrent=2, timeout_sec=30.0),
    ]

    tts_results: list[dict[str, Any]] = []
    for voice_name in args.voices:
        print(f"[4/5] Benchmarking Piper Vietnamese TTS voice (isolated subprocess): {voice_name}...")
        tts_results.append(benchmark_piper_voice_isolated(voice_name, cache_dir))

    primary_voice = args.voices[0]
    print(f"[5/5] Benchmarking End-to-End 4-Metrics pipeline ({primary_model} + {primary_voice})...")
    e2e_result = await benchmark_e2e_pipeline(ollama_url, primary_model, primary_voice, cache_dir)

    report = {
        "benchmark_version": "1.0.0",
        "jira_ticket": "KAN-16",
        "system_info": system_info,
        "ollama_llm_benchmarks": llm_results,
        "ollama_concurrency_benchmarks": concurrency_results,
        "piper_tts_benchmarks": tts_results,
        "e2e_pipeline_benchmark": e2e_result,
    }

    if args.output:
        out_path = Path(args.output)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Saved raw benchmark JSON to: {out_path}")
    else:
        print(json.dumps(report, ensure_ascii=False, indent=2))


def main() -> None:
    args = parse_args()
    if args.self_check:
        run_self_check()
        return
    if args.worker_piper_voice:
        result = run_piper_voice_worker(args.worker_piper_voice, Path(args.cache_dir))
        print(json.dumps(result, ensure_ascii=False))
        return
    asyncio.run(async_main(args))


if __name__ == "__main__":
    main()

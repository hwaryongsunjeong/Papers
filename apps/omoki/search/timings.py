"""요청별 단계 소요 시간 및 토큰 사용량 구조화 로깅.

- time.perf_counter() 기반으로 auth / guard / planner / embedding / qdrant / acl / generation / output_guard / total ms를 기록한다.
- 실행하지 않은 단계는 null(None)로 유지한다.
- 질문 원문, 문서 본문, 개인정보는 절대 기록하지 않는다.
"""

from __future__ import annotations

import contextvars
import json
import logging
import time
from dataclasses import dataclass

timing_log = logging.getLogger("omoki.timing")

_CURRENT_TIMINGS: contextvars.ContextVar[RequestTimings | None] = contextvars.ContextVar(
    "omoki_request_timings", default=None
)


@dataclass
class RequestTimings:
    request_id: str = ""
    classification: str | None = None
    status: str | None = None
    auth_ms: int | None = None
    guard_ms: int | None = None
    planner_ms: int | None = None
    embedding_ms: int | None = None
    qdrant_ms: int | None = None
    acl_ms: int | None = None
    generation_ms: int | None = None
    output_guard_ms: int | None = None
    total_ms: int | None = None
    guard_input_tokens: int | None = None
    guard_output_tokens: int | None = None
    planner_input_tokens: int | None = None
    planner_output_tokens: int | None = None
    generation_input_tokens: int | None = None
    generation_output_tokens: int | None = None

    def add_ms(self, field: str, elapsed_ms: int) -> None:
        current = getattr(self, field)
        setattr(self, field, elapsed_ms if current is None else current + elapsed_ms)

    def record_usage(self, stage: str, usage: dict[str, int] | None) -> None:
        if not isinstance(usage, dict):
            return
        in_tok = usage.get("prompt_tokens")
        out_tok = usage.get("completion_tokens")
        if isinstance(in_tok, int) and not isinstance(in_tok, bool):
            setattr(self, f"{stage}_input_tokens", in_tok)
        if isinstance(out_tok, int) and not isinstance(out_tok, bool):
            setattr(self, f"{stage}_output_tokens", out_tok)

    def to_log_dict(self) -> dict:
        return {
            "event": "omoki_timing",
            "request_id": self.request_id,
            "classification": self.classification,
            "status": self.status,
            "auth_ms": self.auth_ms,
            "guard_ms": self.guard_ms,
            "planner_ms": self.planner_ms,
            "embedding_ms": self.embedding_ms,
            "qdrant_ms": self.qdrant_ms,
            "acl_ms": self.acl_ms,
            "generation_ms": self.generation_ms,
            "output_guard_ms": self.output_guard_ms,
            "total_ms": self.total_ms,
            "guard_input_tokens": self.guard_input_tokens,
            "guard_output_tokens": self.guard_output_tokens,
            "planner_input_tokens": self.planner_input_tokens,
            "planner_output_tokens": self.planner_output_tokens,
            "generation_input_tokens": self.generation_input_tokens,
            "generation_output_tokens": self.generation_output_tokens,
        }

    def emit(self) -> None:
        timing_log.info(json.dumps(self.to_log_dict(), ensure_ascii=False))


def current_timings() -> RequestTimings | None:
    return _CURRENT_TIMINGS.get()


def set_current_timings(timings: RequestTimings | None) -> contextvars.Token:
    return _CURRENT_TIMINGS.set(timings)


def reset_current_timings(token: contextvars.Token) -> None:
    _CURRENT_TIMINGS.reset(token)


def elapsed_ms(started: float) -> int:
    return max(0, round((time.perf_counter() - started) * 1000))

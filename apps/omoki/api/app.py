"""오목이 HTTP API (contracts/specs/omoki.md v1).

- POST /v1/chat/messages : 질문 → 가드·Planner·검색·B0·답변·출력 검사 (대화 무저장)
- GET  /healthz          : 프로세스 생존 확인
- GET  /readyz           : Qdrant · MySQL rag 연결 확인 (vLLM은 포함하지 않는다)
"""

from __future__ import annotations

import contextvars
import logging
import math
import os
import threading
import time
import uuid
from collections import deque
from collections.abc import Callable
from typing import Literal

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from common.contracts import (
    MAX_HISTORY_TURNS,
    AuditEvent,
    AuthContext,
    CheckedResponse,
    Department,
    HistoryTurn,
    UserFacts,
)
from common.tracing import setup_tracing
from search.services import user_facts_from_v2
from search.timings import RequestTimings, elapsed_ms, reset_current_timings, set_current_timings

log = logging.getLogger(__name__)


class ChatMessageRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    department_key: Department | None = None
    question: str = Field(min_length=1, max_length=2000)
    history: list[HistoryTurn] = Field(default_factory=list, max_length=MAX_HISTORY_TURNS)


class BlockedDetail(BaseModel):
    reason: Literal["input_policy", "output_policy"]
    message: str


class CitationItem(BaseModel):
    document_id: str
    document_version: int
    title: str
    snippet: str = ""
    department_key: Department | None = None


class ChatMessageResponse(BaseModel):
    answer: str
    guardrail_result: Literal["passed", "blocked"]
    blocked: BlockedDetail | None = None
    citations: list[CitationItem] = Field(default_factory=list)


class AuthError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(code)


class RateLimiter:
    """사용자별 슬라이딩 윈도우 요청 제한(contracts/specs/omoki.md 429 RATE_LIMITED)."""

    def __init__(self, limit: int, window_seconds: float = 60.0, clock: Callable[[], float] = time.monotonic):
        self.limit = limit
        self.window = window_seconds
        self._clock = clock
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> int | None:
        """허용되면 None, 초과하면 Retry-After(초)를 반환한다."""
        if self.limit <= 0:
            return None
        now = self._clock()
        cutoff = now - self.window
        with self._lock:
            bucket = self._hits.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.limit:
                retry_after = max(1, math.ceil(bucket[0] + self.window - now))
                return retry_after
            bucket.append(now)
            return None


def make_identity_resolver(identity_url: str, *, allow_user_header: bool = False,
                           timeout: float = 3.0, transport: httpx.BaseTransport | None = None) -> Callable[[Request], str | UserFacts]:
    """요청 쿠키를 Identity /v2/auth/me로 검증해 UserFacts(또는 user_id)를 반환한다.

    로컬 대역 시험에서만 allow_user_header=True로 X-Omoki-User-Id 헤더를 허용한다.
    """
    client = httpx.Client(transport=transport, timeout=timeout, follow_redirects=False, trust_env=False)
    me_url = f"{identity_url.rstrip('/')}/v2/auth/me"

    def resolve(request: Request) -> str | UserFacts:
        cookie = request.headers.get("cookie", "").strip()
        if cookie:
            try:
                res = client.get(me_url, headers={"cookie": cookie})
            except httpx.HTTPError:
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 서버에 연결할 수 없어요.") from None
            if res.status_code in (401, 403):
                raise AuthError(401, "UNAUTHORIZED", "로그인이 필요해요.")
            if res.status_code != 200:
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 서버 응답이 올바르지 않아요.")
            try:
                body = res.json()
            except ValueError:
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 서버 응답을 읽을 수 없어요.") from None
            user_obj = body.get("user") if isinstance(body, dict) and isinstance(body.get("user"), dict) else body
            user_id = (user_obj.get("user_id") or user_obj.get("id")) if isinstance(user_obj, dict) else None
            if not isinstance(user_id, str) or not user_id.strip():
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 응답에 사용자 ID가 없어요.")
            if isinstance(user_obj, dict) and user_obj.get("role"):
                try:
                    return user_facts_from_v2(user_obj)
                except (ValidationError, ValueError):
                    raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 응답 사용자 형식이 올바르지 않아요.") from None
            return user_id.strip()

        if allow_user_header:
            header_uid = request.headers.get("x-omoki-user-id", "").strip()
            if header_uid:
                return header_uid
        raise AuthError(401, "UNAUTHORIZED", "로그인이 필요해요.")

    return resolve


def make_readiness_check(qdrant_url: str, *, timeout: float = 2.0) -> Callable[[], dict[str, bool]]:
    """Qdrant 연결만 확인한다. 무저장 API는 rag DB를 쓰지 않으며 vLLM도 제외한다."""
    client = httpx.Client(timeout=timeout, follow_redirects=False, trust_env=False)
    health_url = f"{qdrant_url.rstrip('/')}/healthz"

    def check() -> dict[str, bool]:
        qdrant_ok = False
        try:
            qdrant_ok = client.get(health_url).status_code == 200
        except httpx.HTTPError:
            qdrant_ok = False
        return {"qdrant": qdrant_ok}

    return check


def _error_response(status_code: int, code: str, message: str,
                    headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": {"code": code, "message": message}}, headers=headers)


def _classify_unavailable(events: list[AuditEvent]) -> str:
    for event in reversed(events):
        if event.event_type == "access_check_failed":
            return "DOCUMENT_UNAVAILABLE"
        if event.event_type in ("llm_unavailable", "input_check_failed", "planner_invalid"):
            return "MODEL_UNAVAILABLE"
    return "MODEL_UNAVAILABLE"


def _classify_block_reason(events: list[AuditEvent]) -> Literal["input_policy", "output_policy"]:
    for event in reversed(events):
        if event.event_type == "output_blocked":
            return "output_policy"
        if event.event_type in ("input_attack", "input_inappropriate"):
            return "input_policy"
    return "input_policy"


def _to_response(checked: CheckedResponse, events: list[AuditEvent]) -> ChatMessageResponse | JSONResponse:
    if checked.status == "unauthorized":
        return _error_response(401, "UNAUTHORIZED", checked.text)
    if checked.status == "unavailable":
        return _error_response(503, _classify_unavailable(events), checked.text)
    if checked.status == "blocked":
        return ChatMessageResponse(
            answer=checked.text,
            guardrail_result="blocked",
            blocked=BlockedDetail(reason=_classify_block_reason(events), message=checked.text),
            citations=[],
        )
    citations = [
        CitationItem(
            document_id=chip.document_id,
            document_version=chip.version,
            title=chip.title,
            snippet=chip.snippet,
            department_key=chip.department_key,
        )
        for chip in checked.sources
    ]
    return ChatMessageResponse(
        answer=checked.text,
        guardrail_result="passed",
        blocked=None,
        citations=citations,
    )


def create_app(*, pipeline, user_resolver: Callable[[Request], str | UserFacts],
               readiness_check: Callable[[], dict[str, bool]] | None = None,
               audit_sink: Callable[[AuditEvent], None] | None = None,
               rate_limiter: RateLimiter | None = None) -> FastAPI:
    app = FastAPI(title="Papers Omoki API", version="1.0.0", docs_url=None, redoc_url=None)
    setup_tracing(app, "omoki-api")
    current_events: contextvars.ContextVar[list[AuditEvent] | None] = contextvars.ContextVar("omoki_events", default=None)
    original_record = pipeline.record

    def _dispatch_audit(event: AuditEvent) -> None:
        bucket = current_events.get()
        if bucket is not None:
            bucket.append(event)
        if audit_sink is not None:
            audit_sink(event)
        elif original_record is not None:
            original_record(event)

    pipeline.record = _dispatch_audit

    @app.get("/healthz")
    def healthz():
        return {"status": "ok"}

    @app.get("/readyz")
    def readyz():
        if readiness_check is None:
            return {"status": "ready", "checks": {}}
        checks = readiness_check()
        if all(checks.values()):
            return {"status": "ready", "checks": checks}
        return JSONResponse(status_code=503, content={"status": "not_ready", "checks": checks})

    @app.post("/v1/chat/messages", response_model=ChatMessageResponse)
    def chat_messages(body: ChatMessageRequest, request: Request):
        request_id = f"req-{uuid.uuid4().hex[:16]}"
        timings = RequestTimings(request_id=request_id)
        t_total = time.perf_counter()
        t_auth = time.perf_counter()
        try:
            resolved = user_resolver(request)
        except AuthError as err:
            timings.add_ms("auth_ms", elapsed_ms(t_auth))
            timings.status = err.code.lower()
            timings.total_ms = elapsed_ms(t_total)
            timings.emit()
            return _error_response(err.status_code, err.code, err.message)
        timings.add_ms("auth_ms", elapsed_ms(t_auth))

        if isinstance(resolved, UserFacts):
            if not resolved.active:
                timings.status = "unauthorized"
                timings.total_ms = elapsed_ms(t_total)
                timings.emit()
                return _error_response(401, "UNAUTHORIZED", "로그인이 필요해요.")
            user_id = resolved.user_id
            resolved_user: UserFacts | None = resolved
        else:
            user_id = resolved
            resolved_user = None

        if rate_limiter is not None:
            retry_after = rate_limiter.check(user_id)
            if retry_after is not None:
                timings.status = "rate_limited"
                timings.total_ms = elapsed_ms(t_total)
                timings.emit()
                return _error_response(
                    429,
                    "RATE_LIMITED",
                    "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
                    headers={"Retry-After": str(retry_after)},
                )

        auth = AuthContext(request_id=request_id, user_id=user_id)
        captured: list[AuditEvent] = []
        token = current_events.set(captured)
        timing_token = set_current_timings(timings)
        try:
            if resolved_user is not None:
                checked = pipeline.handle(auth, body.question, history=body.history, user=resolved_user)
            else:
                checked = pipeline.handle(auth, body.question, history=body.history)
        finally:
            reset_current_timings(timing_token)
            current_events.reset(token)
            timings.total_ms = elapsed_ms(t_total)
            timings.emit()

        return _to_response(checked, captured)

    return app


def create_default_app() -> FastAPI:
    from common.config import load_settings
    from search.pipeline import JsonLogAudit, build_pipeline

    settings = load_settings(require_db=False, require_standin_db=False)
    allow_header = os.environ.get("OMOKI_ALLOW_USER_HEADER", "").lower() in ("1", "true", "yes")
    rate_limit = int(os.environ.get("OMOKI_RATE_LIMIT_PER_MIN", "20") or "0")
    audit = JsonLogAudit()
    pipeline = build_pipeline(settings, record=audit)
    resolver = make_identity_resolver(settings.services.identity_url, allow_user_header=allow_header)
    ready = make_readiness_check(settings.qdrant.url)
    limiter = RateLimiter(rate_limit, window_seconds=60.0) if rate_limit > 0 else None
    return create_app(
        pipeline=pipeline,
        user_resolver=resolver,
        readiness_check=ready,
        audit_sink=audit,
        rate_limiter=limiter,
    )

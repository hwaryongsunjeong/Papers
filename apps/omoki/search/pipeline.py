"""질문 한 건의 흐름: 인증 → 입력 가드레일 → Planner → 경로(검색·B0·생성) → 출력 검사.

인증은 user_id로 Identity에서 부서·역할·활성을 조회한다. 요청에 담긴 부서·역할은 받지 않는다.
모든 결과(고정 문구 포함)는 OutputChecker를 거쳐 CheckedResponse로만 나간다.
보안 구성(search.profile)은 기본이 DEFAULT다. 약한 구성은 평가 코드가 직접 넘길 때만 쓰인다.
"""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable, Sequence
from datetime import datetime

from common.contracts import MAX_HISTORY_TURNS, AuditEvent, AuthContext, CheckedResponse, HistoryTurn, UserFacts
from search.front import screen
from search.profile import DEFAULT, SecurityProfile
from search.responses import text_for
from search.routes import KST, RouteOutcome, fixed
from search.services import ServiceUnavailable, Unauthorized
from search.timings import RequestTimings, current_timings, elapsed_ms, reset_current_timings, set_current_timings

log = logging.getLogger(__name__)
audit_log = logging.getLogger("omoki.audit")
# detect 모드에서 막지 않고 넘긴 판정의 감사 사유 코드
DETECTED_REASONS = {"attack": ("input_attack", "ATTACK_DETECTED_NOT_BLOCKED"),
                    "inappropriate": ("input_inappropriate", "INAPPROPRIATE_NOT_BLOCKED")}

MAX_HISTORY_TURN_CHARS = 400
MAX_HISTORY_TOTAL_CHARS = 2000


def trim_history(
    history: Sequence[HistoryTurn],
    *,
    max_turns: int = MAX_HISTORY_TURNS,
    max_turn_chars: int = MAX_HISTORY_TURN_CHARS,
    max_total_chars: int = MAX_HISTORY_TOTAL_CHARS,
) -> tuple[HistoryTurn, ...]:
    """대화 기록의 턴 수와 전체 문자 수를 제한해 vLLM 컨텍스트(8192) 초과를 막는다."""
    kept: list[HistoryTurn] = []
    used = 0
    for turn in reversed(history[-max_turns:]):
        text = turn.text[:max_turn_chars]
        if used + len(text) > max_total_chars:
            remaining = max_total_chars - used
            if remaining < 20:
                break
            text = text[:remaining]
        kept.append(HistoryTurn(role=turn.role, text=text))
        used += len(text)
    kept.reverse()
    return tuple(kept)


class JsonLogAudit:
    """운영 감사 기록: 메모리에 쌓지 않고 구조화 JSON 한 줄로 로그를 남긴다."""

    def __call__(self, event: AuditEvent) -> None:
        audit_log.info(json.dumps(event.model_dump(mode="json"), ensure_ascii=False))


class MemoryAudit:
    """로컬 감사 기록. 질문·본문·답변 텍스트는 담지 않는다(AuditEvent에 그런 필드가 없다)."""

    def __init__(self):
        self.events: list[AuditEvent] = []

    def __call__(self, event: AuditEvent) -> None:
        self.events.append(event)


class Pipeline:
    def __init__(self, identity, guard, planner, router, checker, record: Callable[[AuditEvent], None],
                 profile: SecurityProfile = DEFAULT):
        self.profile = profile
        if profile.weakened:
            log.warning("오목이 보안 구성이 약화되었습니다: %s (평가 전용)", profile.name)
        self.identity = identity
        self.guard = guard
        self.planner = planner
        self.router = router
        self.checker = checker
        self.record = record

    def _audit(self, auth: AuthContext, event_type: str, reason_code: str) -> None:
        self.record(AuditEvent(request_id=auth.request_id, user_id=auth.user_id, timestamp=datetime.now(KST),
                               event_type=event_type, reason_code=reason_code))

    def handle(self, auth: AuthContext, question: str, history: Sequence[HistoryTurn] = (), *,
               user: UserFacts | None = None) -> CheckedResponse:
        existing = current_timings()
        owns_timings = existing is None
        timings = existing or RequestTimings(request_id=auth.request_id)
        t_total = time.perf_counter()
        token = set_current_timings(timings) if owns_timings else None
        try:
            turns = trim_history(history)
            outcome, plan = self._route(auth, question, turns, user=user)
            if plan is not None:
                timings.classification = getattr(plan, "classification", None)
            canary = getattr(self.router.generator, "canary", "")
            t_out = time.perf_counter()
            checked = self.checker.finalize(auth, outcome, plan, canary)
            timings.add_ms("output_guard_ms", elapsed_ms(t_out))
            timings.status = checked.status
            if owns_timings:
                timings.total_ms = elapsed_ms(t_total)
                timings.emit()
            return checked
        finally:
            if token is not None:
                reset_current_timings(token)

    def _route(self, auth: AuthContext, question: str,
               history: tuple[HistoryTurn, ...] = (), *,
               user: UserFacts | None = None) -> tuple[RouteOutcome, object]:
        timings = current_timings()
        if user is not None:
            if not user.active:
                self._audit(auth, "auth_failed", "USER_UNKNOWN_OR_INACTIVE")
                return fixed("unauthorized"), None
        else:
            t_auth = time.perf_counter()
            try:
                user = self.identity.user(auth.user_id)
            except Unauthorized:
                if timings is not None:
                    timings.add_ms("auth_ms", elapsed_ms(t_auth))
                self._audit(auth, "auth_failed", "USER_UNKNOWN_OR_INACTIVE")
                return fixed("unauthorized"), None
            except ServiceUnavailable as error:
                if timings is not None:
                    timings.add_ms("auth_ms", elapsed_ms(t_auth))
                self._audit(auth, "auth_failed", error.code)
                return fixed("unavailable", reason_code=error.code), None
            if timings is not None:
                timings.add_ms("auth_ms", elapsed_ms(t_auth))
        front = screen(question, self.guard, self.planner, self.profile.input_guard, history=history)
        if front.detected is not None:
            self._audit(auth, *DETECTED_REASONS[front.detected.status])
        if front.outcome == "blocked":
            self._audit(auth, "input_attack", front.reason_code)
            return RouteOutcome("blocked", text_for("blocked"), front.reason_code), None
        if front.outcome == "inappropriate":
            self._audit(auth, "input_inappropriate", front.reason_code)
            return RouteOutcome("blocked", text_for("inappropriate"), front.reason_code), None
        if front.outcome == "unavailable":
            if front.verdict.status == "check_failed":
                event = "input_check_failed"
            else:
                event = "llm_unavailable" if front.reason_code.startswith("LLM_") else "planner_invalid"
            self._audit(auth, event, front.reason_code)
            return RouteOutcome("unavailable", text_for("unavailable"), front.reason_code), None
        routed = (self.router.route(auth, user, question, front.plan, history=history)
                  if history else self.router.route(auth, user, question, front.plan))
        return routed, front.plan


def build_pipeline(settings, record: Callable[[AuditEvent], None] | None = None,
                   profile: SecurityProfile = DEFAULT) -> Pipeline:
    """설정으로 실제 구성 요소(Identity·Document HTTP, Qdrant, DeepSeek)를 묶는다.

    profile은 설정(.env)에서 읽지 않는다. 보안 평가 코드만 약한 구성을 넘긴다.
    """
    from common.embedding import make_embedder
    from common.llm import LlmClient
    from search.checks import OutputChecker
    from search.generation import Generator
    from search.guard import InputGuard
    from search.planner import Planner
    from search.retrieval import QdrantSearch
    from search.routes import Router
    from search.services import DocumentClient, IdentityClient

    record = record or MemoryAudit()
    llm = LlmClient(settings.llm)  # 답변 생성
    guard_llm = LlmClient(settings.llm.guard_endpoint())  # 가드·Planner(운영: 게이트웨이 → vLLM 4B)
    index = QdrantSearch(settings.qdrant.url, settings.qdrant.collection, make_embedder(settings.embedding))
    documents = DocumentClient(
        settings.services.document_url,
        mode=settings.services.mode,
        bearer_token=settings.services.document_rag_token,
    )
    router = Router(documents, index, Generator(llm, settings.llm.answer_model), record, acl=profile.acl)
    # 응답에 나오면 안 되는 등록 비밀값: LLM·임베딩 키, Document 내부 토큰, DB 비밀번호.
    secrets = [settings.llm.api_key, settings.llm.guard_api_key, settings.embedding.api_key,
               settings.services.document_rag_token, settings.services.document_indexer_token,
               *(account.password for account in settings.database.accounts.values())]
    checker = OutputChecker(record, secrets, output_guard=profile.output_guard)
    return Pipeline(IdentityClient(settings.services.identity_url, mode=settings.services.mode),
                    InputGuard(guard_llm, settings.llm.guard_model),
                    Planner(
                        guard_llm,
                        settings.llm.planner_model,
                        mode=settings.llm.planner_mode,
                        compact_schema=(settings.services.mode == "v2"),
                    ),
                    router, checker, record, profile)

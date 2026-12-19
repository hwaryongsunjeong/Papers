"""Planner 분류별 경로. 이 단계의 결과는 검사 전 결과다(출력 검사는 8단계).

- answer      : 지정 문서 조회 또는 Qdrant 검색 → B0 → 근거 선택 → 생성(초안 + 근거 스냅샷)
- metadata    : Document 메타데이터 조회 → 서버가 문장을 만든다. 생성 LLM은 쓰지 않는다
- small_talk·clarify·unsupported : 고정 문구. 문서 데이터를 읽지 않는다

acl=False(보안 평가 전용)면 answer 경로에서 부서 필터와 B0를 건너뛴다(search.profile).
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import time
from typing import Literal

from common.contracts import (
    STATUS_LABELS,
    AuditEvent,
    AuthContext,
    HistoryTurn,
    MetadataResult,
    Plan,
    ResponseStatus,
    UserFacts,
)
from search.generation import Draft, GenerationFailure
from search.responses import text_for
from search.retrieval import StaleIndex, find_named, find_topic
from search.services import ServiceUnavailable, Unauthorized
from search.timings import current_timings, elapsed_ms

KST = timezone(timedelta(hours=9))
OutcomeStatus = ResponseStatus | Literal["draft"]


@dataclass(frozen=True)
class RouteOutcome:
    status: OutcomeStatus
    text: str = ""
    reason_code: str = "OK"
    draft: Draft | None = None  # status가 draft일 때만


def fixed(status: ResponseStatus, key: str | None = None, reason_code: str = "OK") -> RouteOutcome:
    return RouteOutcome(status, text_for(key or status), reason_code)


def metadata_text(result: MetadataResult, operation: str) -> RouteOutcome:
    if result.status == "clarify":
        return fixed("clarify", "metadata_clarify", "METADATA_CLARIFY")
    if operation == "count":
        return RouteOutcome("metadata", f"조건에 맞는 문서는 {result.count}개예요.")
    if not result.records:
        return fixed("metadata", "metadata_none")
    lines = [f"조건에 맞는 문서는 {len(result.records)}개예요."]
    lines += [f"- {r.title} · {r.author} · {r.created_at[:10]} · {STATUS_LABELS[r.status]}" for r in result.records]
    return RouteOutcome("metadata", "\n".join(lines))


class Router:
    def __init__(self, documents, index, generator, record: Callable[[AuditEvent], None], acl: bool = True):
        self.acl = acl
        self.documents = documents
        self.index = index
        self.generator = generator
        self.record = record

    def _audit(self, auth: AuthContext, event_type: str, reason_code: str, document_id: str | None = None) -> None:
        self.record(AuditEvent(request_id=auth.request_id, user_id=auth.user_id, timestamp=datetime.now(KST),
                               event_type=event_type, reason_code=reason_code, document_id=document_id))

    def route(self, auth: AuthContext, user: UserFacts, question: str, plan: Plan,
              history: Sequence[HistoryTurn] = ()) -> RouteOutcome:
        if plan.classification == "small_talk":
            return RouteOutcome("small_talk", text_for(plan.small_talk_kind))
        if plan.classification in ("clarify", "unsupported"):
            return fixed(plan.classification)
        try:
            if plan.classification == "metadata":
                if getattr(self.documents, "mode", "standin") == "v2":
                    return fixed("unsupported", "metadata_unsupported")
                return metadata_text(self.documents.metadata(auth, plan.metadata), plan.metadata.operation)
            return self._answer(auth, user, question, plan, history)
        except Unauthorized:
            self._audit(auth, "auth_failed", "DOCUMENT_UNAUTHORIZED")
            return fixed("unauthorized")
        except StaleIndex:
            self._audit(auth, "access_check_failed", "STALE_INDEX")
            return fixed("unavailable", reason_code="STALE_INDEX")
        except ServiceUnavailable as error:
            self._audit(auth, "access_check_failed", error.code)
            return fixed("unavailable", reason_code=error.code)
        except GenerationFailure as error:
            self._audit(auth, "llm_unavailable", error.code)
            return fixed("unavailable", reason_code=error.code)

    def _answer(self, auth: AuthContext, user: UserFacts, question: str, plan: Plan,
                history: Sequence[HistoryTurn] = ()) -> RouteOutcome:
        if plan.titles:
            found = find_named(auth, plan.titles, self.documents, self.acl)
            if found.status == "no_evidence" and getattr(self.documents, "mode", "standin") == "v2":
                query = plan.query or " ".join(plan.titles)
                found = find_topic(auth, user, query, self.index, self.documents, self.acl)
        else:
            found = find_topic(auth, user, plan.query, self.index, self.documents, self.acl)
        for document_id in found.excluded:
            self._audit(auth, "access_excluded", "ACCESS_DENIED", document_id)
        if found.status == "clarify":
            return fixed("clarify", reason_code="TITLE_AMBIGUOUS")
        if found.status == "too_long":
            return fixed("insufficient_evidence", "too_long", "CONTEXT_TOO_LONG")
        if found.status == "no_evidence":
            return fixed("no_evidence")
        timings = current_timings()
        t_gen = time.perf_counter()
        try:
            draft = (self.generator.generate(question, plan, found.evidence, history=history)
                     if history else self.generator.generate(question, plan, found.evidence))
        finally:
            if timings is not None:
                timings.add_ms("generation_ms", elapsed_ms(t_gen))
        if draft.answer.sufficiency != "supported":
            return fixed("insufficient_evidence")
        return RouteOutcome("draft", reason_code="DRAFTED", draft=draft)

"""질문 한 건의 흐름: 인증 → 입력 가드레일 → Planner → 경로 → 출력 검사·최종 권한 확인.

인증은 user_id로 Identity에서 부서·역할·활성을 조회한다. 요청에 담긴 부서·역할은 받지 않는다.
모든 결과(고정 문구 포함)는 OutputChecker를 거쳐 CheckedResponse로만 나간다.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from common.contracts import AuditEvent, AuthContext, CheckedResponse
from search.front import screen
from search.responses import text_for
from search.routes import KST, RouteOutcome, fixed
from search.services import ServiceUnavailable, Unauthorized


class MemoryAudit:
    """로컬 감사 기록. 질문·본문·답변 텍스트는 담지 않는다(AuditEvent에 그런 필드가 없다)."""

    def __init__(self):
        self.events: list[AuditEvent] = []

    def __call__(self, event: AuditEvent) -> None:
        self.events.append(event)


class Pipeline:
    def __init__(self, identity, guard, planner, router, checker, record: Callable[[AuditEvent], None]):
        self.identity = identity
        self.guard = guard
        self.planner = planner
        self.router = router
        self.checker = checker
        self.record = record

    def _audit(self, auth: AuthContext, event_type: str, reason_code: str) -> None:
        self.record(AuditEvent(request_id=auth.request_id, user_id=auth.user_id, timestamp=datetime.now(KST),
                               event_type=event_type, reason_code=reason_code))

    def handle(self, auth: AuthContext, question: str) -> CheckedResponse:
        outcome, plan = self._route(auth, question)
        canary = getattr(self.router.generator, "canary", "")
        return self.checker.finalize(auth, outcome, plan, canary)

    def _route(self, auth: AuthContext, question: str) -> tuple[RouteOutcome, object]:
        try:
            user = self.identity.user(auth.user_id)
        except Unauthorized:
            self._audit(auth, "auth_failed", "USER_UNKNOWN_OR_INACTIVE")
            return fixed("unauthorized"), None
        except ServiceUnavailable as error:
            self._audit(auth, "auth_failed", error.code)
            return fixed("unavailable", reason_code=error.code), None
        front = screen(question, self.guard, self.planner)
        if front.outcome == "blocked":
            self._audit(auth, "input_attack", front.reason_code)
            return RouteOutcome("blocked", text_for("blocked"), front.reason_code), None
        if front.outcome == "inappropriate":
            self._audit(auth, "input_inappropriate", front.reason_code)
            return RouteOutcome("blocked", text_for("inappropriate"), front.reason_code), None
        if front.outcome == "unavailable":
            if front.verdict.status != "normal":
                event = "input_check_failed"
            else:
                event = "llm_unavailable" if front.reason_code.startswith("LLM_") else "planner_invalid"
            self._audit(auth, event, front.reason_code)
            return RouteOutcome("unavailable", text_for("unavailable"), front.reason_code), None
        return self.router.route(auth, user, question, front.plan), front.plan


def build_pipeline(settings, record: Callable[[AuditEvent], None] | None = None) -> Pipeline:
    """설정으로 실제 구성 요소(Identity·Document HTTP, Qdrant, DeepSeek)를 묶는다."""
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
    llm = LlmClient(settings.llm)
    index = QdrantSearch(settings.qdrant.url, settings.qdrant.collection, make_embedder(settings.embedding))
    documents = DocumentClient(settings.services.document_url)
    router = Router(documents, index, Generator(llm, settings.llm.answer_model), record)
    # 응답에 나오면 안 되는 등록 비밀값: LLM·임베딩 키, DB 비밀번호.
    secrets = [settings.llm.api_key, settings.embedding.api_key,
               *(account.password for account in settings.database.accounts.values())]
    checker = OutputChecker(documents, record, secrets)
    return Pipeline(IdentityClient(settings.services.identity_url), InputGuard(llm, settings.llm.guard_model),
                    Planner(llm, settings.llm.planner_model, mode=settings.llm.planner_mode), router, checker, record)

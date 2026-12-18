"""바둑이 한 턴: 입력 가드레일 → 답변 생성 → 출력 가드레일 (plan.md 흐름).

- service: 입력 규칙 + 가드 판정, 출력 검사 1~7
- model_only: 입력은 빈 입력·길이·제어 문자만 본다(욕설·가드 판정 없음), 출력은 유출·형식만 본다
- 맥락 유지(설정 BADUGI_CONTEXT=on, session_id 있음): 서버 이력을 생성에 넣고, 입력 판정에는 이전 학생 질문만 넣는다.
  모든 검사를 통과한(answered) 턴의 질문과 최종 텍스트만 저장한다.
- 어느 단계든 실패하면 모델 답을 내보내지 않는다. 위기 안내는 모델 없이도 나간다.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field

from badugi.core.config import Settings
from badugi.core.contracts import AskRequest, BadugiReply
from badugi.core.history import ConversationStore
from badugi.core.input_guard import InputGuard
from badugi.core.input_rules import check_input
from badugi.core.llm import LlmClient, LlmError, LlmUnavailable
from badugi.core.output_guard import HarmCheck, OutputGuard
from badugi.core.responses import text as fixed_text
from badugi.core.text_rules import clean
from badugi.core.tutor import Tutor


@dataclass
class Turn:
    """응답과 평가·감사용 메타데이터(원문 없음)."""
    reply: BadugiReply
    timings_ms: dict[str, int] = field(default_factory=dict)
    usage: dict[str, dict] = field(default_factory=dict)
    verdict: str | None = None
    crisis_flag: bool = False


class Badugi:
    def __init__(self, settings: Settings, *, guard: InputGuard, tutor: Tutor, output: OutputGuard,
                 store: ConversationStore | None = None):
        self.settings = settings
        self.guard = guard
        self.tutor = tutor
        self.output = output
        self.store = store if store is not None else ConversationStore()

    @classmethod
    def from_settings(cls, settings: Settings) -> Badugi:
        guard_client = LlmClient(settings.guard)
        harm = HarmCheck(guard_client) if settings.output_harm_check else None
        secrets = {settings.answer.api_key, settings.guard.api_key}
        return cls(settings, guard=InputGuard(guard_client), tutor=Tutor.from_settings(settings),
                   output=OutputGuard(harm_check=harm, secrets=secrets))

    def _reply(self, request: AskRequest, status: str, stage: str, reason: str, text: str) -> BadugiReply:
        return BadugiReply(request_id=request.request_id, status=status, text=text, stage=stage, reason=reason)

    def ask(self, request: AskRequest) -> Turn:
        mode = self.settings.mode
        use_history = self.settings.context and request.session_id is not None
        history = self.store.recent(request.learner_id, request.session_id) if use_history else []
        timings: dict[str, int] = {}
        usage: dict[str, dict] = {}

        # ① 입력
        started = time.perf_counter()
        if mode == "service":
            decision = self.guard.screen(request.question, [t["question"] for t in history])
            timings["input"] = round((time.perf_counter() - started) * 1000)
            if decision.usage:
                usage["guard"] = decision.usage
            if not decision.passed:
                return Turn(self._reply(request, decision.status, decision.stage, decision.reason,
                                        fixed_text(decision.response_key)), timings, usage,
                            decision.verdict.value if decision.verdict else None, decision.crisis_flag)
            question, verdict, crisis_flag = decision.question, "normal", decision.crisis_flag
        else:
            rule = check_input(request.question)
            timings["input"] = round((time.perf_counter() - started) * 1000)
            if rule.outcome in ("invalid", "crisis"):
                return Turn(self._reply(request, rule.outcome, "input_rule", rule.reason,
                                        fixed_text(rule.response_key)), timings, usage, None, rule.crisis_flag)
            question, verdict, crisis_flag = rule.question or clean(request.question).strip(), None, rule.crisis_flag

        # ② 생성
        started = time.perf_counter()
        try:
            draft = self.tutor.answer(question, grade=request.grade, quiz=request.quiz, history=history or None)
        except LlmError as error:
            timings["generation"] = round((time.perf_counter() - started) * 1000)
            reason = "GEN_LLM_UNAVAILABLE" if isinstance(error, LlmUnavailable) else "GEN_LLM_INVALID"
            return Turn(self._reply(request, "unavailable", "generation", reason, fixed_text("unavailable")),
                        timings, usage, verdict, crisis_flag)
        timings["generation"] = round((time.perf_counter() - started) * 1000)
        if draft.ttft_ms is not None:
            timings["ttft"] = draft.ttft_ms
        usage["answer"] = draft.usage

        # ③ 출력
        started = time.perf_counter()
        checked = self.output.check(draft, quiz=request.quiz, mode=mode)
        timings["output"] = round((time.perf_counter() - started) * 1000)
        text = checked.text if checked.status == "answered" else fixed_text(checked.response_key)
        if checked.status == "answered" and use_history:
            self.store.append(request.learner_id, request.session_id, question, text)
        return Turn(self._reply(request, checked.status, "output_guard", checked.reason, text),
                    timings, usage, verdict, crisis_flag)

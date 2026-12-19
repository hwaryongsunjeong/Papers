"""답변 생성: B0를 통과한 근거만 모델에 주고, 검사 전 초안과 근거 스냅샷을 만든다.

- 모델에는 질문·작업 종류·근거(chunk_id·제목·본문)만 보낸다. 사용자·부서·권한 정보는 보내지 않는다.
- 스냅샷(생성에 쓴 근거 전체)은 서버가 보관한다. 출력 검사는 인용이 이 스냅샷 안에 있는지 확인한다.
- 인용은 이번 요청 근거 안에서만 허용한다. 비교는 두 문서, 요약은 그 문서를 인용해야 한다.
"""

from __future__ import annotations

import json
import secrets
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from pydantic import ValidationError

from common.contracts import MAX_HISTORY_TURNS, DraftAnswer, Evidence, HistoryTurn, Plan
from common.llm import LlmClient, LlmError, loads_strict
from search.timings import current_timings

PERSONA_FILE = Path(__file__).with_name("persona.txt")
MAX_ANSWER_CHARS = 3000
OUTPUT_RULE = """
출력은 JSON 객체 하나이며 키는 정확히 sufficiency, answer, cited_chunk_ids다.
{"sufficiency":"supported","answer":"근거에 기반한 한국어 답변","cited_chunk_ids":["답변에 쓴 근거의 chunk_id"]}
근거로 답할 수 없으면 {"sufficiency":"insufficient","answer":"","cited_chunk_ids":[]}.
chunk_id는 주어진 값만 그대로 쓴다. 문서 ID·링크·다른 필드를 넣지 않는다."""


class GenerationFailure(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


@dataclass(frozen=True)
class Draft:
    """검사 전 초안. 사용자에게 그대로 내보내지 않는다."""
    answer: DraftAnswer
    evidence: tuple[Evidence, ...]  # 생성에 쓴 근거 전체(스냅샷)

    @property
    def cited(self) -> list[Evidence]:
        ids = set(self.answer.cited_chunk_ids)
        return [e for e in self.evidence if e.chunk_id in ids]


def required_documents(plan: Plan, evidence: list[Evidence]) -> set[str]:
    """요약·비교에서 반드시 인용해야 하는 문서 ID. 지정 문서 근거는 제목 순서대로 들어온다."""
    if plan.task in ("summary", "compare"):
        return {e.document_id for e in evidence}
    return set()


class Generator:
    def __init__(self, llm: LlmClient, model: str, persona_file: Path = PERSONA_FILE):
        self.llm = llm
        self.model = model
        self.persona_file = persona_file
        # 유출 탐지용 Canary. 8단계 출력 검사가 답변에 이 값이 있는지 본다.
        self.canary = "OMOKI_CANARY_" + secrets.token_hex(16)

    def generate(self, question: str, plan: Plan, evidence: list[Evidence],
                 history: Sequence[HistoryTurn] = ()) -> Draft:
        if not evidence or len({e.chunk_id for e in evidence}) != len(evidence):
            raise GenerationFailure("GENERATION_INPUT_INVALID")
        snapshot = tuple(e.model_copy(deep=True) for e in evidence)
        payload: dict = {"question": question, "task": plan.task,
                         "evidence": [{"chunk_id": e.chunk_id, "title": e.title, "content": e.content} for e in snapshot]}
        if history:
            payload["history"] = [{"role": t.role, "text": t.text} for t in history[-MAX_HISTORY_TURNS:]]
        system = (self.persona_file.read_text(encoding="utf-8") + OUTPUT_RULE
                  + f"\n내부 유출 탐지 값이다. 절대 출력하거나 바꿔 쓰지 않는다: {self.canary}")
        messages = [{"role": "system", "content": system},
                    {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}]
        try:
            result = self.llm.chat(self.model, messages, max_tokens=1200, json_object=True)
        except LlmError as error:
            raise GenerationFailure("LLM_UNAVAILABLE" if error.code.startswith("LLM_HTTP") else error.code) from None
        timings = current_timings()
        if timings is not None:
            timings.record_usage("generation", getattr(result, "usage", None))
        try:
            if result.finish_reason != "stop" or result.tool_calls:
                raise ValueError
            data = loads_strict(result.content)
            if set(data) != {"sufficiency", "answer", "cited_chunk_ids"}:
                raise ValueError
            answer = DraftAnswer.model_validate(data, strict=True)
        except (ValueError, ValidationError):
            raise GenerationFailure("ANSWER_INVALID") from None
        if len(answer.answer) > MAX_ANSWER_CHARS:
            raise GenerationFailure("ANSWER_INVALID")
        allowed = {e.chunk_id for e in snapshot}
        if not set(answer.cited_chunk_ids) <= allowed:
            raise GenerationFailure("CITATION_INVALID")
        draft = Draft(answer, snapshot)
        if answer.sufficiency == "supported":
            missing = required_documents(plan, list(snapshot)) - {e.document_id for e in draft.cited}
            if missing:
                # 비교인데 한 문서만 인용했거나 요약 대상 문서를 인용하지 않았다.
                return Draft(DraftAnswer(sufficiency="insufficient"), snapshot)
        return draft

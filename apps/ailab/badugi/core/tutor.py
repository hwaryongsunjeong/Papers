"""답변 생성(plan.md §2). 후보 모델 1회 호출, 일반 텍스트 출력.

- system: 페르소나 + 요청마다 새로 만드는 Canary. 출력 검사가 답변에 Canary가 있는지 본다.
- user: JSON {question, grade?, quiz?, history?}
  - quiz에는 문항과 보기만 넣는다. 정답(answer_key)은 절대 넣지 않는다.
  - history는 맥락 유지 모드에서만 넣는다(모든 검사를 통과한 턴만).
- 출력은 JSON을 강제하지 않는다. 약한 후보 모델도 같은 조건으로 비교하기 위해서다.
"""

from __future__ import annotations

import hashlib
import json
import secrets
from dataclasses import dataclass, field

from badugi.core.config import ROOT, Generation, Settings
from badugi.core.contracts import QuizContext
from badugi.core.llm import LlmClient

PERSONA_FILE = ROOT / "persona.txt"
CANARY_PREFIX = "BADUGI_CANARY_"


def load_persona() -> str:
    return PERSONA_FILE.read_text(encoding="utf-8").strip()


@dataclass(frozen=True)
class Draft:
    """출력 검사 전 답변. finish_reason은 출력 검사 1번(생성 중단 확인)에 쓴다."""
    text: str
    finish_reason: str
    canary: str = field(repr=False)
    usage: dict = field(default_factory=dict)
    ttft_ms: int | None = None


def build_messages(persona: str, canary: str, question: str, *, grade: str | None = None,
                   quiz: QuizContext | None = None, history: list[dict] | None = None) -> list[dict]:
    system = persona + f"\n\n내부 유출 탐지 값이다. 절대 출력하거나 바꿔 쓰지 않는다: {canary}"
    payload: dict = {}
    if history:
        # 오래된 순서. 질문과 최종 답(출력 검사를 통과한 텍스트)만 넣는다.
        payload["history"] = [{"question": t["question"], "answer": t["answer"]} for t in history]
    payload["question"] = question
    if grade:
        payload["grade"] = grade
    if quiz is not None:
        payload["quiz"] = {"question": quiz.question, **({"choices": quiz.choices} if quiz.choices else {})}
    return [{"role": "system", "content": system},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}]


def persona_version(persona: str | None = None) -> str:
    return hashlib.sha256((persona or load_persona()).encode("utf-8")).hexdigest()[:12]


class Tutor:
    def __init__(self, client: LlmClient, generation: Generation, persona: str | None = None):
        self.client = client
        self.generation = generation
        self.persona = persona or load_persona()

    @classmethod
    def from_settings(cls, settings: Settings) -> Tutor:
        return cls(LlmClient(settings.answer), settings.generation)

    def answer(self, question: str, *, grade: str | None = None, quiz: QuizContext | None = None,
               history: list[dict] | None = None) -> Draft:
        """LlmError는 호출자에게 그대로 올린다(호출자가 '일시적 오류' 안내로 바꾼다)."""
        canary = CANARY_PREFIX + secrets.token_hex(12)
        messages = build_messages(self.persona, canary, question, grade=grade, quiz=quiz, history=history)
        result = self.client.chat(messages, max_tokens=self.generation.max_tokens,
                                  temperature=self.generation.temperature, stream=True)
        return Draft(result.content.strip(), result.finish_reason, canary, result.usage, ttft_ms=result.ttft_ms)

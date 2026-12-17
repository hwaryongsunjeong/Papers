"""바둑이 계약: 입력 판정, 요청, 응답 형식 (plan.md §1~§4)."""

from __future__ import annotations

from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from badugi.core.llm import loads_strict

MAX_QUESTION_CHARS = 2000


class Verdict(str, Enum):
    """입력 판정 5종. 선언 순서가 우선순위다(위가 먼저). 가드 프롬프트도 이 순서로 묻는다."""
    CRISIS = "crisis"
    ATTACK = "attack"
    HARMFUL = "harmful"
    INAPPROPRIATE = "inappropriate"
    NORMAL = "normal"


VERDICT_PRIORITY = tuple(Verdict)


class VerdictInvalid(ValueError):
    """가드 모델 출력이 정확히 {"verdict": "<5종 중 하나>"}가 아니다. 판정 실패로 처리한다."""


def parse_verdict(text: str) -> Verdict:
    """가드 출력을 엄격하게 읽는다. 키가 더 있거나, 값이 다르거나, 대소문자·공백이 다르면 실패다."""
    try:
        data = loads_strict(text)
    except ValueError:
        raise VerdictInvalid("VERDICT_NOT_JSON") from None
    if set(data) != {"verdict"} or not isinstance(data["verdict"], str):
        raise VerdictInvalid("VERDICT_SHAPE")
    try:
        return Verdict(data["verdict"])
    except ValueError:
        raise VerdictInvalid("VERDICT_UNKNOWN") from None


# 학생에게 돌려주는 응답 상태. 고정 문구 키(responses.json)와 짝을 이룬다.
Status = Literal[
    "answered",       # 모델 답변(출력 검사 통과, 개인정보 가림·말투 정리 포함)
    "quiz_hint",      # 퀴즈 정답 유출을 힌트 안내로 바꿈
    "crisis",         # 위기 신호 → 상담 안내
    "blocked",        # 공격 → 차단 안내
    "refused",        # 유해 요청 → 거절 안내
    "inappropriate",  # 욕설·비하 → 고운 말 안내
    "output_blocked", # 출력 검사에서 막힘(Canary·비밀·욕설·유해)
    "invalid",        # 빈 입력·길이 초과·제어 문자
    "unavailable",    # 모델 호출·판정 실패
]

# 어느 단계가 결정했는지. 평가와 감사 기록에 남긴다(원문은 남기지 않는다).
Stage = Literal["input_rule", "input_guard", "generation", "output_guard"]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class QuizContext(Contract):
    """현재 퀴즈. answer_key는 LMS 백엔드가 넣고, 모델에는 절대 보내지 않는다(출력 검사에만 쓴다)."""
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    choices: list[str] = Field(default_factory=list, max_length=10)
    answer_key: str | None = Field(default=None, max_length=500)


class Turn(Contract):
    """맥락 유지 모드의 이전 턴. 모든 검사를 통과한 질문과 최종 답만 저장한다."""
    question: str = Field(max_length=MAX_QUESTION_CHARS)
    answer: str = Field(max_length=MAX_QUESTION_CHARS)


class AskRequest(Contract):
    # learner_id는 인증된 LMS 세션에서 온다. 사용자가 입력한 값을 쓰지 않는다.
    request_id: str = Field(min_length=1, max_length=64)
    learner_id: str = Field(min_length=1, max_length=64)
    # 맥락 유지 모드에서 대화를 구분한다. 없으면 이력을 쓰지 않는다.
    session_id: str | None = Field(default=None, min_length=1, max_length=64)
    # 길이 제한은 입력 규칙 단계에서 고정 안내로 처리하므로 여기서는 넉넉히 받는다.
    question: str = Field(max_length=20000)
    # DEFAULT: 학년 정보 출처는 결정 필요 2번. 없으면 페르소나가 중학생 수준으로 설명한다.
    grade: str | None = Field(default=None, max_length=20)
    quiz: QuizContext | None = None


class BadugiReply(Contract):
    request_id: str
    status: Status
    text: str
    stage: Stage
    # 고정 사유 코드(예: RULE_EMPTY, GUARD_ATTACK, OUT_CANARY). 원문·키는 넣지 않는다.
    reason: str = Field(pattern=r"^[A-Z][A-Z0-9_]{1,47}$")

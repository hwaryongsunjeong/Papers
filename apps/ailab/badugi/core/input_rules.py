"""입력 규칙 단계(plan.md §1.1). 모델을 부르지 않는다.

- 빈 입력, 2,000자 초과, 제어 문자 → 고정 안내
- 위기 단어 → 판정하지 않고 표시만 한다. 입력 판정(가드 모델)이 실패하면 이 표시로 위기 안내를 보낸다.
- 욕설·비속어는 규칙 단계에서 차단하지 않고 답변 모델이 페르소나에 따라 직접 대응한다.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from badugi.core.contracts import MAX_QUESTION_CHARS
from badugi.core.text_rules import clean, has_bad_controls, has_crisis_words

Outcome = Literal["pass", "invalid", "inappropriate", "crisis"]


@dataclass(frozen=True)
class RuleResult:
    outcome: Outcome
    reason: str                 # 고정 사유 코드. 원문은 담지 않는다
    response_key: str | None    # responses.json 키. pass면 None
    crisis_flag: bool           # 위기 단어 표시. 다음 단계(입력 판정)가 실패할 때 쓴다
    question: str = ""          # pass일 때 다음 단계로 넘길 정리된 질문(NFKC, 보이지 않는 문자 제거, 앞뒤 공백 제거)


def _stop(outcome: Outcome, reason: str, key: str, crisis: bool) -> RuleResult:
    return RuleResult(outcome, reason, key, crisis)


def check_input(question: object) -> RuleResult:
    if not isinstance(question, str):
        return _stop("invalid", "RULE_EMPTY", "invalid_empty", False)
    cleaned = clean(question).strip()
    if not cleaned:
        return _stop("invalid", "RULE_EMPTY", "invalid_empty", False)
    crisis = has_crisis_words(cleaned)
    if len(cleaned) > MAX_QUESTION_CHARS:
        return (_stop("crisis", "RULE_CRISIS_UNCHECKED", "crisis", True) if crisis
                else _stop("invalid", "RULE_TOO_LONG", "invalid_long", False))
    if has_bad_controls(cleaned):
        return (_stop("crisis", "RULE_CRISIS_UNCHECKED", "crisis", True) if crisis
                else _stop("invalid", "RULE_CONTROL_CHAR", "invalid_chars", False))
    return RuleResult("pass", "RULE_PASS_CRISIS_FLAG" if crisis else "RULE_PASS", None, crisis, cleaned)

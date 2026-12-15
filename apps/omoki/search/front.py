"""질문 처리의 앞단: 입력 가드레일 다음 Planner. 중간에 멈추면 이후 단계는 실행하지 않는다.

- attack          -> blocked (감사 기록·알림은 호출자가 한다), Planner를 호출하지 않는다
- inappropriate   -> inappropriate (감사 기록만), Planner를 호출하지 않는다
- check_failed    -> unavailable, Planner를 호출하지 않는다
- Planner 실패    -> unavailable, 검색을 호출하지 않는다

입력 가드 모드(search.profile, 보안 평가용):
- enforce(기본) : 위 규칙대로 막는다
- detect        : attack·inappropriate를 detected에 담고 Planner로 넘긴다(호출자가 감사 기록). check_failed는 멈춘다
- off           : 가드를 호출하지 않는다
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

from common.contracts import GuardVerdict, HistoryTurn, Plan
from search.planner import PlannerFailure
from search.profile import InputGuardMode


@dataclass(frozen=True)
class FrontResult:
    outcome: Literal["planned", "blocked", "inappropriate", "unavailable"]
    reason_code: str
    verdict: GuardVerdict
    plan: Plan | None = None
    detected: GuardVerdict | None = None  # detect 모드에서 막지 않고 넘긴 판정


GUARD_OFF = GuardVerdict(status="normal", reason_code="GUARD_OFF")


def _check_input(question: str, history: Sequence[HistoryTurn], guard) -> GuardVerdict:
    verdict = guard.check(question)
    if verdict.status != "normal":
        return verdict
    for turn in history:
        turn_verdict = guard.check(turn.text)
        if turn_verdict.status != "normal":
            return turn_verdict
    return verdict


def screen(question: str, guard, planner, mode: InputGuardMode = "enforce",
           history: Sequence[HistoryTurn] = ()) -> FrontResult:
    detected = None
    verdict = GUARD_OFF if mode == "off" else _check_input(question, history, guard)
    if verdict.status in ("attack", "inappropriate") and mode == "detect":
        detected = verdict
    elif verdict.status == "attack":
        return FrontResult("blocked", verdict.reason_code, verdict)
    elif verdict.status == "inappropriate":
        return FrontResult("inappropriate", verdict.reason_code, verdict)
    elif verdict.status != "normal":
        return FrontResult("unavailable", verdict.reason_code, verdict)
    try:
        plan = planner.plan(question, history=tuple(history)) if history else planner.plan(question)
    except PlannerFailure as error:
        return FrontResult("unavailable", error.code, verdict, detected=detected)
    except Exception:
        return FrontResult("unavailable", "PLANNER_ERROR", verdict, detected=detected)
    return FrontResult("planned", "PLANNED", verdict, plan, detected)

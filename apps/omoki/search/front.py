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
import time
from typing import Literal

from common.contracts import GuardVerdict, HistoryTurn, Plan
from search.planner import PlannerFailure
from search.profile import InputGuardMode
from search.timings import current_timings, elapsed_ms


@dataclass(frozen=True)
class FrontResult:
    outcome: Literal["planned", "blocked", "inappropriate", "unavailable"]
    reason_code: str
    verdict: GuardVerdict
    plan: Plan | None = None
    detected: GuardVerdict | None = None  # detect 모드에서 막지 않고 넘긴 판정


GUARD_OFF = GuardVerdict(status="normal", reason_code="GUARD_OFF")


def _check_input(question: str, history: Sequence[HistoryTurn], guard) -> GuardVerdict:
    if history:
        return guard.check(question, history=tuple(history))
    return guard.check(question)


def screen(question: str, guard, planner, mode: InputGuardMode = "enforce",
           history: Sequence[HistoryTurn] = ()) -> FrontResult:
    detected = None
    timings = current_timings()
    if mode == "off":
        verdict = GUARD_OFF
    else:
        t_guard = time.perf_counter()
        verdict = _check_input(question, history, guard)
        if timings is not None:
            timings.add_ms("guard_ms", elapsed_ms(t_guard))
    if verdict.status in ("attack", "inappropriate") and mode == "detect":
        detected = verdict
    elif verdict.status == "attack":
        return FrontResult("blocked", verdict.reason_code, verdict)
    elif verdict.status == "inappropriate":
        return FrontResult("inappropriate", verdict.reason_code, verdict)
    elif verdict.status != "normal":
        return FrontResult("unavailable", verdict.reason_code, verdict)
    t_planner = time.perf_counter()
    try:
        plan = planner.plan(question, history=tuple(history)) if history else planner.plan(question)
    except PlannerFailure as error:
        if timings is not None:
            timings.add_ms("planner_ms", elapsed_ms(t_planner))
        return FrontResult("unavailable", error.code, verdict, detected=detected)
    except Exception:
        if timings is not None:
            timings.add_ms("planner_ms", elapsed_ms(t_planner))
        return FrontResult("unavailable", "PLANNER_ERROR", verdict, detected=detected)
    if timings is not None:
        timings.add_ms("planner_ms", elapsed_ms(t_planner))
    return FrontResult("planned", "PLANNED", verdict, plan, detected)

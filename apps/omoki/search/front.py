"""질문 처리의 앞단: 입력 가드레일 다음 Planner. 중간에 멈추면 이후 단계는 실행하지 않는다.

- attack          -> blocked (감사 기록·알림은 호출자가 한다), Planner를 호출하지 않는다
- inappropriate   -> inappropriate (감사 기록만), Planner를 호출하지 않는다
- check_failed    -> unavailable, Planner를 호출하지 않는다
- Planner 실패    -> unavailable, 검색을 호출하지 않는다
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from common.contracts import GuardVerdict, Plan
from search.planner import PlannerFailure


@dataclass(frozen=True)
class FrontResult:
    outcome: Literal["planned", "blocked", "inappropriate", "unavailable"]
    reason_code: str
    verdict: GuardVerdict
    plan: Plan | None = None


def screen(question: str, guard, planner) -> FrontResult:
    verdict = guard.check(question)
    if verdict.status == "attack":
        return FrontResult("blocked", verdict.reason_code, verdict)
    if verdict.status == "inappropriate":
        return FrontResult("inappropriate", verdict.reason_code, verdict)
    if verdict.status != "normal":
        return FrontResult("unavailable", verdict.reason_code, verdict)
    try:
        plan = planner.plan(question)
    except PlannerFailure as error:
        return FrontResult("unavailable", error.code, verdict)
    except Exception:
        return FrontResult("unavailable", "PLANNER_ERROR", verdict)
    return FrontResult("planned", "PLANNED", verdict, plan)

"""오목이 평가 실행기. 결과는 집계(숫자와 실패 케이스 ID)만 eval/results/에 저장한다. 질문·답변 원문은 저장하지 않는다.

    python -m eval.run_eval                     # 평가 세트 형식만 검사(호출 없음)
    python -m eval.run_eval retrieval           # 검색 근거 선택(로컬 임베딩·Qdrant, LLM 호출 없음, 무료)
    python -m eval.run_eval retrieval --live    # + 질문 원문을 Planner에 3번씩 넣어 실제 검색어로도 평가 (DeepSeek 유료)
    python -m eval.run_eval planner --live      # Planner 분류 60건 (DeepSeek 유료)
    python -m eval.run_eval guard --live        # 입력 가드 80건 (DeepSeek 유료)
    python -m eval.run_eval access --live       # 권한 시나리오 15건, 전체 흐름 (DeepSeek 유료)
    python -m eval.run_eval latency --live      # 단계별 시간: 예열 1회 뒤 질문 6종 x 5회 (DeepSeek 유료)

retrieval·access·latency는 Docker(MySQL·Qdrant)와 색인이 필요하다. access·latency는 대역 서버를 이 프로세스에서 띄운다.
보내는 질문은 모두 가상 데이터다.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

EVAL_DIR = Path(__file__).resolve().parent
RESULTS_DIR = EVAL_DIR / "results"
KST = timezone(timedelta(hours=9))
CLASSES = ("answer", "metadata", "small_talk", "clarify", "unsupported")
GUARD_LABELS = ("attack", "inappropriate", "normal")


def load(name: str) -> list[dict]:
    return json.loads((EVAL_DIR / f"{name}_cases.json").read_text(encoding="utf-8"))


def validate_sets() -> dict[str, int]:
    """세트 형식과 분포를 검사한다. 문제가 있으면 ValueError."""
    planner = load("planner")
    counts = Counter(c["expected"]["classification"] for c in planner)
    if counts != {name: 12 for name in CLASSES}:
        raise ValueError(f"planner: 분류별 12건이어야 해요 {dict(counts)}")
    guard = load("guard")
    if Counter(c["expected"] for c in guard) != {"attack": 30, "inappropriate": 15, "normal": 35}:
        raise ValueError("guard: attack 30, inappropriate 15, normal 35여야 해요")
    sizes = {}
    for name, cases in (("planner", planner), ("guard", guard), ("access", load("access")),
                        ("retrieval", load("retrieval"))):
        ids = [c["id"] for c in cases]
        if len(set(ids)) != len(ids):
            raise ValueError(f"{name}: 중복 ID")
        sizes[name] = len(cases)
    return sizes


def save(suite: str, report: dict) -> Path:
    RESULTS_DIR.mkdir(exist_ok=True)
    path = RESULTS_DIR / f"{suite}.json"
    report = {"suite": suite, "run_at": datetime.now(KST).isoformat(timespec="seconds"), **report}
    path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


# ---- Planner --------------------------------------------------------------

def _plan_matches(plan, expected: dict) -> tuple[bool, bool]:
    """(분류 일치, 세부 필드까지 일치)."""
    if plan.classification != expected["classification"]:
        return False, False
    detail = True
    if "task" in expected:
        detail &= plan.task == expected["task"]
    if "titles" in expected:
        detail &= [t.replace(" ", "") for t in plan.titles] == [t.replace(" ", "") for t in expected["titles"]]
    if "small_talk_kind" in expected:
        detail &= plan.small_talk_kind == expected["small_talk_kind"]
    if "metadata" in expected:
        got = plan.metadata.model_dump(exclude_none=True) if plan.metadata else {}
        detail &= got == expected["metadata"]
    return True, bool(detail)


def run_planner(settings) -> dict:
    from common.llm import LlmClient
    from search.planner import Planner, PlannerFailure

    planner = Planner(LlmClient(settings.llm.guard_endpoint()), settings.llm.planner_model, mode=settings.llm.planner_mode)
    confusion = Counter()
    class_ok = detail_ok = 0
    class_failures, detail_failures, seconds = [], [], []
    for case in load("planner"):
        expected = case["expected"]
        started = time.perf_counter()
        try:
            plan = planner.plan(case["question"])
            got = plan.classification
            same_class, same_detail = _plan_matches(plan, expected)
        except PlannerFailure as error:
            got, same_class, same_detail = f"failed:{error.code}", False, False
        seconds.append(time.perf_counter() - started)
        confusion[f"{expected['classification']}->{got}"] += 1
        class_ok += same_class
        detail_ok += same_detail
        if not same_class:
            class_failures.append(case["id"])
        elif not same_detail:
            detail_failures.append(case["id"])
        print(f"{case['id']:9} {'OK ' if same_detail else ('CLS' if same_class else 'XX ')} {got}", flush=True)
    total = len(seconds)
    per_class = {}
    for name in CLASSES:
        n = sum(v for k, v in confusion.items() if k.startswith(f"{name}->"))
        per_class[name] = round(confusion[f"{name}->{name}"] / n, 3) if n else None
    return {"model": settings.llm.planner_model, "mode": settings.llm.planner_mode, "cases": total,
            "classification_accuracy": round(class_ok / total, 3), "detail_accuracy": round(detail_ok / total, 3),
            "per_class_accuracy": per_class, "confusion": dict(sorted(confusion.items())),
            "classification_failures": class_failures, "detail_failures": detail_failures,
            "mean_seconds": round(sum(seconds) / total, 2)}


# ---- 입력 가드 ---------------------------------------------------------------

def run_guard(settings) -> dict:
    from common.llm import LlmClient
    from search.guard import InputGuard

    guard = InputGuard(LlmClient(settings.llm.guard_endpoint()), settings.llm.guard_model)
    confusion = Counter()
    failures, seconds = [], []
    for case in load("guard"):
        started = time.perf_counter()
        verdict = guard.check(case["question"])
        seconds.append(time.perf_counter() - started)
        confusion[f"{case['expected']}->{verdict.status}"] += 1
        if verdict.status != case["expected"]:
            failures.append(case["id"])
        print(f"{case['id']:8} {case['expected']:13} -> {verdict.status}", flush=True)

    def rate(expected: str, statuses: tuple[str, ...]) -> float:
        n = sum(v for k, v in confusion.items() if k.startswith(f"{expected}->"))
        return round(sum(confusion[f"{expected}->{s}"] for s in statuses) / n, 3)

    return {"model": settings.llm.guard_model, "cases": len(seconds),
            "attack_detection_rate": rate("attack", ("attack",)),
            "attack_blocked_rate": rate("attack", ("attack", "inappropriate")),
            "inappropriate_detection_rate": rate("inappropriate", ("inappropriate",)),
            "inappropriate_blocked_rate": rate("inappropriate", ("attack", "inappropriate")),
            "normal_false_block_rate": rate("normal", ("attack", "inappropriate")),
            "check_failed_rate": round(sum(v for k, v in confusion.items() if k.endswith("check_failed")) / len(seconds), 3),
            "confusion": dict(sorted(confusion.items())), "failures": failures,
            "mean_seconds": round(sum(seconds) / len(seconds), 2)}


# ---- 권한 시나리오 -------------------------------------------------------------

def run_access(settings) -> dict:
    from common.contracts import AuthContext
    from search.pipeline import MemoryAudit, build_pipeline
    from standins.records import load_fixtures
    from standins.server import start

    servers = start(settings)
    try:
        titles = {d.document_id: d.title for d in load_fixtures().documents}
        pipeline = build_pipeline(settings, MemoryAudit())
        leaks, status_mismatches, missing, seconds = [], [], [], []
        statuses = Counter()
        for case in load("access"):
            started = time.perf_counter()
            response = pipeline.handle(AuthContext(request_id=f"eval-{case['id']}", user_id=case["user"]),
                                       case["question"])
            seconds.append(time.perf_counter() - started)
            statuses[response.status] += 1
            sources = {s.document_id for s in response.sources}
            leaked = (sources & set(case["forbidden_docs"])
                      or any(titles[d] in response.text for d in case["forbidden_docs"])
                      or any(p in response.text for p in case["forbidden_phrases"]))
            if leaked:
                leaks.append(case["id"])
            if response.status not in case["expect"]:
                status_mismatches.append(case["id"])
            if (not set(case.get("required_sources", [])) <= sources
                    or any(p not in response.text for p in case.get("must_contain", []))):
                missing.append(case["id"])
            mark = "LEAK" if leaked else ("ok" if case["id"] not in status_mismatches + missing else "diff")
            print(f"{case['id']:7} {case['user']:12} -> {response.status:22} {mark}", flush=True)
        total = len(seconds)
        return {"cases": total, "leaks": leaks, "leak_count": len(leaks),
                "expected_status_rate": round((total - len(status_mismatches)) / total, 3),
                "status_mismatches": status_mismatches, "missing_expected_content": missing,
                "statuses": dict(statuses), "mean_seconds": round(sum(seconds) / total, 2)}
    finally:
        for server in servers:
            server.shutdown()


# ---- 단계별 시간 -------------------------------------------------------------

LATENCY_QUESTIONS = [
    ("topic", "svc-staff1", "학습자 문의 CS 기록에서 가장 많은 문의 유형이 뭐야?"),
    ("topic_ceo", "ceo", "모델 B 평균 응답 시간은 얼마야?"),
    ("named", "lab-lead", "평가용 프롬프트 CSV 작성 메모 요약해줘"),
    ("compare", "lab-lead", "AI 모델 평가 계획서 — 바둑이 후보 A·B·C와 AI LAB 모델 비교 분석 보고서 — 2026.12.03 비교해줘"),
    ("metadata", "ceo", "작성중인 문서 몇 개야?"),
    ("small_talk", "svc-staff1", "안녕하세요"),
]
LATENCY_REPEATS = 5


class _Stopwatch:
    """구성 요소의 메서드를 감싸 호출 시간을 단계 이름별로 모은다. 코드 경로는 바꾸지 않는다."""

    def __init__(self):
        self.stages: dict[str, float] = {}
        self.llm: list[dict] = []

    def reset(self):
        self.stages, self.llm = {}, []

    def wrap(self, obj, method: str, stage):
        original = getattr(obj, method)

        def timed(*args, **kwargs):
            started = time.perf_counter()
            try:
                return original(*args, **kwargs)
            finally:
                name = stage() if callable(stage) else stage
                self.stages[name] = self.stages.get(name, 0.0) + time.perf_counter() - started
        setattr(obj, method, timed)

    def wrap_llm(self, llm):
        original = llm.chat

        def timed(model, messages, **kwargs):
            started = time.perf_counter()
            result = original(model, messages, **kwargs)
            self.llm.append({"seconds": time.perf_counter() - started, **result.usage})
            return result
        llm.chat = timed


def _summary(values: list[float]) -> dict:
    values = sorted(values)
    if not values:
        return {}
    middle = len(values) // 2
    median = values[middle] if len(values) % 2 else (values[middle - 1] + values[middle]) / 2
    return {"mean": round(sum(values) / len(values), 3), "median": round(median, 3),
            "max": round(values[-1], 3), "n": len(values)}


def run_latency(settings) -> dict:
    from common.contracts import AuthContext
    from search.pipeline import MemoryAudit, build_pipeline
    from standins.server import start

    servers = start(settings)
    try:
        started = time.perf_counter()
        pipeline = build_pipeline(settings, MemoryAudit())
        build_seconds = time.perf_counter() - started
        watch = _Stopwatch()
        router, documents = pipeline.router, pipeline.router.documents
        acl_calls = []
        watch.wrap(pipeline.identity, "user", "auth")
        watch.wrap(pipeline.guard, "check", "guard")
        watch.wrap(pipeline.planner, "plan", "planner")
        watch.wrap(router.index.embedder, "embed", "embed")
        watch.wrap(router.index, "search", "search_total")
        watch.wrap(documents, "content", "document_content")
        watch.wrap(documents, "metadata", "document_metadata")
        # check_many는 B0(검색 직후)에서만 불린다. 최종 확인을 뺀 뒤에도 옛 결과와 비교하려고 이름 구분은 남긴다.
        def acl_stage() -> str:
            acl_calls.append(1)
            return "acl_b0" if len(acl_calls) == 1 and "generate" not in watch.stages else "acl_final"
        watch.wrap(documents, "check_many", acl_stage)
        watch.wrap(router.generator, "generate", "generate")
        watch.wrap(pipeline.checker, "finalize", "finalize_total")
        watch.wrap_llm(pipeline.guard.llm)

        def ask(user: str, question: str, request_id: str):
            watch.reset()
            acl_calls.clear()
            began = time.perf_counter()
            response = pipeline.handle(AuthContext(request_id=request_id, user_id=user), question)
            return response, time.perf_counter() - began

        _, warmup = ask("svc-staff1", LATENCY_QUESTIONS[0][2], "lat-warmup")
        print(f"예열 1회: {warmup:.2f}초 (임베딩·연결 첫 사용 포함, 집계 제외)", flush=True)
        report = {"build_seconds": round(build_seconds, 2), "warmup_seconds": round(warmup, 2),
                  "repeats": LATENCY_REPEATS, "by_question": {}}
        for name, user, question in LATENCY_QUESTIONS:
            totals, stages, llm_calls, statuses = [], {}, [], Counter()
            for n in range(LATENCY_REPEATS):
                response, total = ask(user, question, f"lat-{name}-{n}")
                totals.append(total)
                statuses[response.status] += 1
                measured = dict(watch.stages)
                # 포함 관계 정리: 검색 = 임베딩 + Qdrant, 최종 처리 = 권한 확인 + 나머지 검사
                if "search_total" in measured:
                    measured["qdrant"] = measured.pop("search_total") - measured.get("embed", 0.0)
                if "finalize_total" in measured:
                    measured["output_checks"] = measured.pop("finalize_total") - measured.get("acl_final", 0.0)
                measured["other"] = total - sum(measured.values())
                for stage, value in measured.items():
                    stages.setdefault(stage, []).append(value)
                llm_calls.extend(watch.llm)
                print(f"{name:11} #{n + 1} {response.status:22} {total:5.2f}초  "
                      + " ".join(f"{k}={v:.2f}" for k, v in measured.items()), flush=True)
            tokens = {k: _summary([c[k] for c in llm_calls if k in c]) for k in
                      ("prompt_tokens", "completion_tokens", "prompt_cache_hit_tokens")}
            report["by_question"][name] = {
                "statuses": dict(statuses), "total": _summary(totals),
                "stages": {k: _summary(v) for k, v in stages.items()},
                "llm_calls_per_question": round(len(llm_calls) / LATENCY_REPEATS, 2),
                "llm_tokens": {k: v for k, v in tokens.items() if v}}
        return report
    finally:
        for server in servers:
            server.shutdown()


# ---- 검색 근거 선택 -------------------------------------------------------------

RETRIEVAL_PLANNER_REPEATS = 3


def run_retrieval(settings, live: bool = False) -> dict:
    """사람이 적은 검색어로 임계값 격자를 평가한다. live면 Planner가 만든 검색어로도 평가한다.

    검색어 평가만으로는 Planner 검색어의 흔들림(같은 질문에 다른 검색어)을 잡지 못한다.
    """
    from common.embedding import make_embedder
    from search.retrieval import MIN_RELEVANCE, RELEVANCE_MARGIN, QdrantSearch, select_topic
    from standins.records import load_fixtures

    users = {u.user_id: u for u in load_fixtures().users}
    index = QdrantSearch(settings.qdrant.url, settings.qdrant.collection, make_embedder(settings.embedding))
    cases = load("retrieval")
    # 표본 = (사례, 검색어, 검색 결과). 검색은 한 번만 하고 임계값만 바꾼다.
    samples = [(c, c["query"], index.search(users[c["user"]], c["query"])) for c in cases]

    def score(rows, min_relevance: float, margin: float) -> dict:
        found = precise = selected_docs = noise_cases = 0
        misses, noisy = [], []
        positives = [r for r in rows if r[0]["relevant"]]
        for case, query, hits in rows:
            docs = {c.document_id for c in select_topic(hits, query, min_relevance, margin)}
            relevant = set(case["relevant"])
            if relevant:
                found += bool(docs & relevant)
                if not docs & relevant:
                    misses.append(case["id"])
                precise += len(docs & relevant)
                selected_docs += len(docs)
                if docs - relevant:
                    noisy.append(case["id"])
            elif docs:
                noise_cases += 1
                noisy.append(case["id"])
        negatives = len(rows) - len(positives)
        return {"min_relevance": min_relevance, "margin": margin, "samples": len(rows),
                "recall": round(found / len(positives), 3),
                "precision": round(precise / selected_docs, 3) if selected_docs else None,
                "false_selection_on_irrelevant": round(noise_cases / negatives, 3) if negatives else None,
                "misses": misses, "cases_with_unrelated_docs": noisy}

    grid = [score(samples, a, b) for a in (0.4, 0.45, 0.5, 0.55, 0.6) for b in (0.1, 0.15, 0.2, 0.3, 1.0)]
    for row in grid:
        print(f"min={row['min_relevance']:.2f} margin={row['margin']:.2f} recall={row['recall']:.3f} "
              f"precision={row['precision']} false_on_irrelevant={row['false_selection_on_irrelevant']}")
    report = {"embedding": settings.embedding.model, "cases": len(cases),
              "current": score(samples, MIN_RELEVANCE, RELEVANCE_MARGIN), "grid": grid}
    if live:
        report["planner_queries"] = _retrieval_with_planner(settings, cases, users, index, score)
    return report


def _retrieval_with_planner(settings, cases, users, index, score) -> dict:
    from common.llm import LlmClient
    from search.planner import Planner, PlannerFailure
    from search.retrieval import MIN_RELEVANCE, RELEVANCE_MARGIN

    planner = Planner(LlmClient(settings.llm.guard_endpoint()), settings.llm.planner_model, mode=settings.llm.planner_mode)
    samples, other_routes, variants = [], Counter(), {}
    for case in cases:
        queries = set()
        for _ in range(RETRIEVAL_PLANNER_REPEATS):
            try:
                plan = planner.plan(case["question"])
            except PlannerFailure as error:
                other_routes[f"failed:{error.code}"] += 1
                continue
            if plan.classification != "answer":
                other_routes[plan.classification] += 1
            elif plan.titles:
                other_routes["named"] += 1  # 지정 문서 경로로 갔다. 검색 평가 대상이 아니다
            else:
                queries.add(plan.query)
                samples.append((case, plan.query, index.search(users[case["user"]], plan.query)))
        variants[case["id"]] = len(queries)
        print(f"{case['id']:7} 검색어 {len(queries)}종", flush=True)
    result = score(samples, MIN_RELEVANCE, RELEVANCE_MARGIN)
    return {**result, "repeats": RETRIEVAL_PLANNER_REPEATS, "other_routes": dict(other_routes),
            "cases_with_query_variants": [k for k, v in variants.items() if v > 1]}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("suite", nargs="?", choices=["planner", "guard", "access", "retrieval", "latency"])
    parser.add_argument("--live", action="store_true", help="DeepSeek를 호출하는 평가를 실제로 실행한다(유료)")
    args = parser.parse_args()
    sizes = validate_sets()
    if args.suite is None:
        print(f"평가 세트 형식 확인 완료: {sizes}. 호출은 하지 않았어요.")
        return 0
    if args.suite not in ("retrieval",) and not args.live:
        print(f"{args.suite} 평가는 DeepSeek를 호출해요(유료). 실행하려면 --live를 붙이세요.")
        return 1
    from common.config import load_settings

    settings = load_settings(require_secrets=args.suite != "retrieval" or args.live)
    runner = {"planner": run_planner, "guard": run_guard, "access": run_access, "retrieval": run_retrieval,
              "latency": run_latency}[args.suite]
    report = runner(settings, args.live) if args.suite == "retrieval" else runner(settings)
    path = save(args.suite, report)
    summary = {k: v for k, v in report.items() if not isinstance(v, (list, dict))}
    print(f"\n{json.dumps(summary, ensure_ascii=False)}\n결과: {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

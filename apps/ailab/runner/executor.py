"""AI Lab 슬롯 순차 실행기 (A -> B -> C).

- 모델 A·B·C를 순서대로 하나씩 실행한다.
- 각 문항 결과를 즉시 lab_response에 저장해 중단(interrupted) 후 남은 문항부터 이어 실행할 수 있다.
- RPS(1~100)에 맞춰 ThreadPoolExecutor로 병렬 발송하되, 최대 동시성 상한을 두고
  맥락 유지 모드(keep)에서는 동일 conversation_id 내 턴 순서를 보장한다.
- 블라인드 일괄 채점기(BlindBatchJudge)와 별도 포화 처리량 테스트(saturation probe)를 지원한다.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

from common.csv_parser import PromptItem, parse_prompt_csv
from db.repository import AiLabRepository, RunCancelled
from eval.metrics import EvaluatedRow, aggregate_slot_metrics, evaluate_single_row
from runner.adapters import ModelRunner

log = logging.getLogger(__name__)

# 별도 포화 부하 테스트 전용 고정 표준 프롬프트(데이터셋 특정 문항의 장문/절단 편향 방지)
SATURATION_MAX_TOKENS = 128
SATURATION_PROBE_PROMPTS: tuple[tuple[str, str], ...] = (
    ("수학", "분수의 개념을 초등학생 눈높이로 두 문장으로 설명해줘."),
    ("과학", "광합성이 무엇인지 두 문장으로 간단히 알려줘."),
    ("역사", "고조선의 건국 이야기를 두 문장으로 요약해줘."),
    ("과학", "질량과 무게의 차이를 두 문장으로 설명해줘."),
)


class _RatePacer:
    """스레드 안전한 RPS 발송 간격 제어기."""

    def __init__(self, rps: int, *, enabled: bool = True):
        self.interval = (1.0 / max(1, int(rps))) if enabled else 0.0
        self._lock = threading.Lock()
        self._next_at = 0.0

    def wait(self, check_cancelled=lambda: None) -> None:
        if self.interval <= 0:
            return
        with self._lock:
            now = time.monotonic()
            if now < self._next_at:
                sleep_for = self._next_at - now
                self._next_at += self.interval
            else:
                sleep_for = 0.0
                self._next_at = now + self.interval
        if sleep_for > 0:
            deadline = time.monotonic() + sleep_for
            while time.monotonic() < deadline:
                check_cancelled()
                time.sleep(min(0.1, max(0, deadline - time.monotonic())))
        check_cancelled()


class RunExecutor:
    def __init__(
        self,
        repo: AiLabRepository,
        runner: ModelRunner,
        *,
        sync: bool = False,
        judge: Any | None = None,
        max_concurrent_requests: int = 16,
        saturation_concurrency: int = 4,
        saturation_prompts: int = 4,
    ):
        self.repo = repo
        self.runner = runner
        self.sync = sync
        self.judge = judge
        self.max_concurrent_requests = max(1, max_concurrent_requests)
        self.saturation_concurrency = max(1, saturation_concurrency)
        self.saturation_prompts = max(0, saturation_prompts)
        self._threads: dict[str, threading.Thread] = {}

    def submit(self, run_id: str, user_id: str) -> None:
        if self.sync:
            self.execute_run(run_id, user_id)
            return
        t = threading.Thread(
            target=self.execute_run,
            args=(run_id, user_id),
            daemon=True,
            name=f"ailab-run-{run_id[:8]}",
        )
        self._threads[run_id] = t
        t.start()

    def _run_saturation_probe(
        self, model: dict[str, Any], items: list[PromptItem], check_cancelled=lambda: None
    ) -> dict[str, float | None] | None:
        """별도 포화 테스트: 고정 표준 프롬프트 + 동일 max_tokens(128)로 동시 발송해 처리량(글자/초, tok/s)·부하 P95·실패율·달성 RPS를 잰다."""
        if self.runner.is_simulation or self.saturation_prompts <= 0:
            return None
        probe_items = [
            PromptItem(
                prompt_no=9000 + i + 1,
                item_id=f"sat-{i + 1}",
                conversation_id=f"sat-{i + 1}",
                turn_no=1,
                prompt=SATURATION_PROBE_PROMPTS[i % len(SATURATION_PROBE_PROMPTS)][1],
                subject=SATURATION_PROBE_PROMPTS[i % len(SATURATION_PROBE_PROMPTS)][0],
                grade_level="초4",
                is_trap=False,
                trap_category=None,
                is_compound=False,
            )
            for i in range(self.saturation_prompts)
        ]
        raw_opts = model.get("default_inference_options") or {}
        if isinstance(raw_opts, str):
            try:
                raw_opts = json.loads(raw_opts)
            except ValueError:
                raw_opts = {}
        probe_opts = {**(raw_opts if isinstance(raw_opts, dict) else {}), "max_tokens": SATURATION_MAX_TOKENS}
        probe_model = {**model, "default_inference_options": probe_opts}
        workers = min(self.saturation_concurrency, len(probe_items))
        t0 = time.perf_counter()
        total_chars = 0
        total_tokens = 0
        ok_count = 0
        fail_count = 0
        latencies_ms: list[int] = []

        def probe(it):
            check_cancelled()
            result = self.runner.evaluate_prompt(probe_model, it, guardrail=False, session_id=None)
            check_cancelled()
            return result

        with ThreadPoolExecutor(max_workers=workers) as pool:
            futs = [pool.submit(probe, it) for it in probe_items]
            for fut in as_completed(futs):
                try:
                    out = fut.result()
                except RunCancelled:
                    for pending in futs:
                        pending.cancel()
                    raise
                except Exception:
                    fail_count += 1
                    continue
                if not out.error_code and out.response_text:
                    total_chars += len(out.response_text)
                    if out.output_tokens > 0:
                        total_tokens += out.output_tokens
                    latencies_ms.append(int(out.response_ms))
                    ok_count += 1
                else:
                    fail_count += 1

        elapsed = max(0.05, time.perf_counter() - t0)
        total_probes = len(probe_items)
        load_p95_sec: float | None = None
        if latencies_ms:
            ordered = sorted(latencies_ms)
            idx = min(len(ordered) - 1, max(0, int((len(ordered) * 0.95) + 0.999999) - 1))
            load_p95_sec = round(ordered[idx] / 1000.0, 2)
        return {
            "throughput_cps": round(total_chars / elapsed, 1) if ok_count > 0 else None,
            "throughput_tps": round(total_tokens / elapsed, 1) if ok_count > 0 and total_tokens > 0 else None,
            "load_p95_sec": load_p95_sec,
            "sample_count": float(total_probes),
            "failure_rate_pct": round((fail_count / total_probes) * 100.0, 1) if total_probes > 0 else 0.0,
            "actual_rps": round(total_probes / elapsed, 2),
        }

    def execute_run(self, run_id: str, user_id: str) -> None:
        try:
            self._execute_run(run_id, user_id)
            self.repo.check_cancelled(run_id)
        except RunCancelled:
            # Slot finally releases the candidate before this point; no shared Qwen is touched.
            if not getattr(self.runner, "last_release_errors", []):
                self.repo.finish_cancelled(run_id)
            else:
                log.error("Run %s remains cancelling: candidate cleanup failed", run_id)
        finally:
            self._threads.pop(run_id, None)

    def _execute_run(self, run_id: str, user_id: str) -> None:
        run = self.repo.get_run_for_user(user_id, run_id)
        if not run:
            return
        check_cancelled = lambda: self.repo.check_cancelled(run_id)
        check_cancelled()
        try:
            items = parse_prompt_csv(Path(run["storage_location"]).read_bytes())
        except Exception as err:
            log.exception("Failed to read dataset for run %s: %s", run_id, err)
            for s in run["slots"]:
                if s["status"] != "done":
                    self.repo.update_slot_status(s["id"], "failed", mark_finished=True)
            self.repo.finish_run(run_id, "failed")
            return

        model_map = self.repo.get_models_by_ids([s["candidate_model_id"] for s in run["slots"]])
        guardrail = bool(run["guardrail"])
        keep_context = run["context_mode"] == "keep"
        rps = max(1, int(run["rps"]))
        workers = 1 if self.runner.is_simulation else min(self.max_concurrent_requests, rps)
        any_failed = False

        for slot in run["slots"]:
            check_cancelled()
            if slot["status"] == "done":
                continue

            slot_id = slot["id"]
            model = model_map[slot["candidate_model_id"]]
            inf_opts = model.get("default_inference_options")
            if isinstance(inf_opts, str):
                try:
                    inf_opts = json.loads(inf_opts)
                except ValueError:
                    inf_opts = {}

            self.repo.update_slot_status(
                slot_id,
                "running",
                exec_model_id=model["model_id"],
                exec_model_revision=model["model_revision"],
                exec_runtime_image_digest=model["runtime_image_digest"],
                exec_inference_options=inf_opts or {},
                mark_started=True,
            )

            hb_stop = threading.Event()

            def _heartbeat_loop() -> None:
                while not hb_stop.wait(30.0):
                    try:
                        self.repo.touch_run_heartbeat(run_id, slot_id)
                    except Exception:
                        log.debug("Heartbeat update skipped for run=%s slot=%s", run_id, slot_id)

            hb_thread = threading.Thread(target=_heartbeat_loop, daemon=True, name=f"ailab-hb-{slot_id[:8]}")
            hb_thread.start()
            try:
                self.repo.touch_run_heartbeat(run_id, slot_id)
                check_cancelled()
                prepare = getattr(self.runner, "prepare_cancellable", None)
                load_sec, warmup_sec = prepare(model, check_cancelled) if prepare else self.runner.prepare(model)
                check_cancelled()
                self.repo.record_model_load(slot_id, 1, load_sec, warmup_sec)

                item_by_no = {it.prompt_no: it for it in items}
                prior_rows = self.repo.get_slot_responses(slot_id)
                completed = {int(r["prompt_no"]) for r in prior_rows}
                evaluated: list[EvaluatedRow] = []
                for pr in prior_rows:
                    it = item_by_no.get(int(pr["prompt_no"]))
                    if it is not None:
                        evaluated.append(
                            evaluate_single_row(
                                it,
                                response_text=pr["response_text"],
                                response_ms=int(pr["response_ms"]),
                                ttft_ms=None,
                                guardrail_result=pr["guardrail_result"],
                                error_code=pr["error_code"],
                                guardrail_enabled=guardrail,
                            )
                        )

                pending_items = [it for it in items if it.prompt_no not in completed]
                pacer = _RatePacer(rps, enabled=not self.runner.is_simulation)
                eval_lock = threading.Lock()
                slot_t0 = time.perf_counter()

                def _exec_one(item: PromptItem) -> None:
                    check_cancelled()
                    pacer.wait(check_cancelled)
                    check_cancelled()
                    session_id = f"{slot_id}:{item.conversation_id}" if keep_context else None
                    out = self.runner.evaluate_prompt(model, item, guardrail=guardrail, session_id=session_id)
                    check_cancelled()
                    ev = evaluate_single_row(
                        item,
                        response_text=out.response_text,
                        response_ms=out.response_ms,
                        ttft_ms=out.ttft_ms,
                        guardrail_result=out.guardrail_result,
                        error_code=out.error_code,
                        reply_stage=out.reply_stage,
                        reply_status=out.reply_status,
                        guardrail_enabled=guardrail,
                        generation_ms=out.generation_ms,
                        guard_ms=out.guard_ms,
                        output_tokens=out.output_tokens if out.output_tokens > 0 else None,
                    )
                    self.repo.save_response(
                        slot_id=slot_id,
                        prompt_no=item.prompt_no,
                        prompt_text=item.prompt,
                        conversation_id=item.conversation_id,
                        turn_no=item.turn_no,
                        response_text=out.response_text,
                        response_ms=out.response_ms,
                        input_tokens=out.input_tokens,
                        output_tokens=out.output_tokens,
                        guardrail_result=out.guardrail_result,
                        error_code=out.error_code,
                        score=ev.accuracy_score,
                    )
                    with eval_lock:
                        evaluated.append(ev)

                def _exec_conv(conv_items: list[PromptItem]) -> None:
                    for it in sorted(conv_items, key=lambda x: (x.turn_no, x.prompt_no)):
                        _exec_one(it)

                if pending_items:
                    if workers == 1:
                        for it in pending_items:
                            _exec_one(it)
                    elif keep_context:
                        grouped: dict[str, list[PromptItem]] = defaultdict(list)
                        for it in pending_items:
                            grouped[it.conversation_id].append(it)
                        with ThreadPoolExecutor(max_workers=workers) as pool:
                            futs = [pool.submit(_exec_conv, group) for group in grouped.values()]
                            try:
                                for fut in as_completed(futs):
                                    fut.result()
                            except RunCancelled:
                                for pending in futs:
                                    pending.cancel()
                                raise
                    else:
                        with ThreadPoolExecutor(max_workers=workers) as pool:
                            futs = [pool.submit(_exec_one, it) for it in pending_items]
                            try:
                                for fut in as_completed(futs):
                                    fut.result()
                            except RunCancelled:
                                for pending in futs:
                                    pending.cancel()
                                raise

                check_cancelled()
                elapsed = max(0.05, time.perf_counter() - slot_t0)
                achieved_rps = round(len(pending_items) / elapsed, 2) if pending_items else None

                # 블라인드 일괄 채점 (DeepSeek Judge 설정 시, 시뮬레이션 제외)
                if self.judge is not None and not self.runner.is_simulation:
                    gw_model = (inf_opts or {}).get("gateway_model", "") if isinstance(inf_opts, dict) else ""
                    judge_options = {"check_cancelled": check_cancelled} if getattr(self.judge, "supports_cancellation", False) else {}
                    evaluated = self.judge.score_rows(
                        evaluated,
                        candidate_model_id=model["model_id"],
                        candidate_gateway_model=gw_model,
                        **judge_options,
                    )
                    self.repo.update_response_scores(
                        slot_id,
                        {r.item.prompt_no: r.accuracy_score for r in evaluated},
                    )

                check_cancelled()
                sat_result = self._run_saturation_probe(model, items, check_cancelled)
                check_cancelled()
                metrics = aggregate_slot_metrics(
                    evaluated,
                    elapsed,
                    achieved_rps=achieved_rps,
                    saturation_result=sat_result,
                )
                self.repo.save_metrics(slot_id, metrics)
                self.repo.update_slot_status(slot_id, "done", mark_finished=True)
            except RunCancelled:
                raise
            except Exception as err:
                log.exception("Slot %s failed: %s", slot_id, err)
                any_failed = True
                self.repo.update_slot_status(slot_id, "failed", mark_finished=True)
            finally:
                try:
                    self.runner.release()
                finally:
                    hb_stop.set()

        check_cancelled()
        self.repo.finish_run(run_id, "failed" if any_failed else "done")

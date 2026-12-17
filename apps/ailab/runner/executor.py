"""AI Lab 슬롯 순차 실행기 (A -> B -> C).

- 모델 A·B·C를 순서대로 하나씩 실행한다.
- 각 문항 결과를 즉시 lab_response에 저장해 중단(interrupted) 후 남은 문항부터 이어 실행할 수 있다.
- RPS(1~100), context_mode(keep/none), guardrail(ON/OFF)를 세 슬롯에 동일하게 적용한다.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from pathlib import Path

from common.csv_parser import parse_prompt_csv
from db.repository import AiLabRepository
from eval.metrics import EvaluatedRow, aggregate_slot_metrics, evaluate_single_row
from runner.adapters import ModelRunner

log = logging.getLogger(__name__)


class RunExecutor:
    def __init__(self, repo: AiLabRepository, runner: ModelRunner, *, sync: bool = False):
        self.repo = repo
        self.runner = runner
        self.sync = sync
        self._threads: dict[str, threading.Thread] = {}

    def submit(self, run_id: str, user_id: str) -> None:
        if self.sync:
            self.execute_run(run_id, user_id)
            return
        t = threading.Thread(target=self.execute_run, args=(run_id, user_id), daemon=True, name=f"ailab-run-{run_id[:8]}")
        self._threads[run_id] = t
        t.start()

    def execute_run(self, run_id: str, user_id: str) -> None:
        run = self.repo.get_run_for_user(user_id, run_id)
        if not run:
            return
        try:
            items = parse_prompt_csv(Path(run["storage_location"]).read_bytes())
        except Exception as err:
            log.exception("Failed to read dataset for run %s: %s", run_id, err)
            for s in run["slots"]:
                self.repo.update_slot_status(s["id"], "failed", mark_finished=True)
            self.repo.finish_run(run_id, "failed")
            return

        model_map = self.repo.get_models_by_ids([s["candidate_model_id"] for s in run["slots"]])
        guardrail = bool(run["guardrail"])
        keep_context = run["context_mode"] == "keep"
        min_interval = 0.0 if self.runner.is_simulation else (1.0 / max(1, int(run["rps"])))
        any_failed = False

        for slot in run["slots"]:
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

            try:
                load_sec, warmup_sec = self.runner.prepare(model)
                self.repo.record_model_load(slot_id, 1, load_sec, warmup_sec)

                completed = self.repo.get_completed_prompt_nos(slot_id)
                evaluated: list[EvaluatedRow] = []
                slot_t0 = time.perf_counter()

                for item in items:
                    if item.prompt_no in completed:
                        continue
                    req_t0 = time.perf_counter()
                    session_id = f"{slot_id}:{item.conversation_id}" if keep_context else None
                    out = self.runner.evaluate_prompt(model, item, guardrail=guardrail, session_id=session_id)
                    ev = evaluate_single_row(
                        item,
                        response_text=out.response_text,
                        response_ms=out.response_ms,
                        ttft_ms=out.ttft_ms,
                        guardrail_result=out.guardrail_result,
                        error_code=out.error_code,
                        reply_stage=out.reply_stage,
                        reply_status=out.reply_status,
                    )
                    evaluated.append(ev)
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
                    if min_interval > 0:
                        sleep_left = min_interval - (time.perf_counter() - req_t0)
                        if sleep_left > 0:
                            time.sleep(sleep_left)

                elapsed = max(0.05, time.perf_counter() - slot_t0)
                metrics = aggregate_slot_metrics(evaluated, elapsed)
                self.repo.save_metrics(slot_id, metrics)
                self.repo.update_slot_status(slot_id, "done", mark_finished=True)
            except Exception as err:
                log.exception("Slot %s failed: %s", slot_id, err)
                any_failed = True
                self.repo.update_slot_status(slot_id, "failed", mark_finished=True)
            finally:
                self.runner.release()

        self.repo.finish_run(run_id, "failed" if any_failed else "done")

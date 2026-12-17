"""AI Lab 11개 테이블 리포지토리 (MySQL 8.4 RDS + 로컬/테스트용 SQLite 공용).

테이블:
  candidate_model, prompt_dataset, lab_run, lab_run_slot, model_load_record,
  lab_response, metric_result, lab_owner_lock, report_request, ailab_outbox, idempotency_record
"""

from __future__ import annotations

import json
import sqlite3
import ssl
import threading
import uuid
from collections.abc import Callable
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pymysql
from pymysql.cursors import DictCursor

from common.config import DbSettings
from common.csv_parser import parse_prompt_csv

DEFAULT_CANDIDATE_MODELS = [
    {
        "id": "00000000-0000-4000-8000-000000000001",
        "display_name": "Qwen3-14B-FP8",
        "model_id": "Qwen/Qwen3-14B-FP8",
        "model_revision": "9a283b4a5efbc09ce247e0ae5b02b744739e525a",
        "runtime_image_digest": "973042980684.dkr.ecr.us-east-1.amazonaws.com/papers/vllm-openai:v0.35.0",
        "default_inference_options": {
            "temperature": 0.3,
            "max_tokens": 1024,
            "top_p": 0.9,
            "gateway_model": "ailab-qwen3-14b-fp8",
            "deployment_name": "vllm-ailab-qwen14b",
        },
    },
    {
        "id": "00000000-0000-4000-8000-000000000002",
        "display_name": "Gemma3-12B-IT-FP8",
        "model_id": "RedHatAI/gemma-3-12b-it-FP8-dynamic",
        "model_revision": "5fabe05100d41e76ef5e4e5a5685461dea9378f3",
        "runtime_image_digest": "973042980684.dkr.ecr.us-east-1.amazonaws.com/papers/vllm-openai:v0.35.0",
        "default_inference_options": {
            "temperature": 0.3,
            "max_tokens": 1024,
            "top_p": 0.9,
            "gateway_model": "ailab-gemma3-12b-fp8",
            "deployment_name": "vllm-ailab-gemma12b",
        },
    },
    {
        "id": "00000000-0000-4000-8000-000000000003",
        "display_name": "Llama-3.1-8B-Instruct-FP8",
        "model_id": "RedHatAI/Meta-Llama-3.1-8B-Instruct-FP8",
        "model_revision": "5bbe28ab517619a8766527ab71c5df1f6f162f1d",
        "runtime_image_digest": "973042980684.dkr.ecr.us-east-1.amazonaws.com/papers/vllm-openai:v0.35.0",
        "default_inference_options": {
            "temperature": 0.3,
            "max_tokens": 1024,
            "top_p": 0.9,
            "gateway_model": "ailab-llama31-8b-fp8",
            "deployment_name": "vllm-ailab-llama8b",
        },
    },
    {
        "id": "00000000-0000-4000-8000-000000000004",
        "display_name": "Qwen3-4B-Instruct-FP8",
        "model_id": "Qwen/Qwen3-4B-Instruct-2507-FP8",
        "model_revision": "8591804019c8b22094c3b5b4454e0edc05dffc98",
        "runtime_image_digest": "973042980684.dkr.ecr.us-east-1.amazonaws.com/papers/vllm-openai:v0.35.0",
        "default_inference_options": {
            "temperature": 0.3,
            "max_tokens": 1024,
            "top_p": 0.9,
            "gateway_model": "ailab-qwen3-4b-fp8",
            "deployment_name": "vllm-ailab-qwen4b",
        },
    },
]

SQLITE_DDL = """
CREATE TABLE IF NOT EXISTS candidate_model (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    model_id TEXT NOT NULL,
    model_revision TEXT NOT NULL,
    runtime_image_digest TEXT NOT NULL,
    default_inference_options TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS prompt_dataset (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL,
    prompt_count INTEGER NOT NULL,
    storage_location TEXT NOT NULL,
    created_by TEXT NULL,
    uploaded_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lab_run (
    id TEXT PRIMARY KEY,
    dataset_id TEXT NOT NULL,
    guardrail INTEGER NOT NULL,
    rps INTEGER NOT NULL,
    context_mode TEXT NOT NULL,
    status TEXT NOT NULL,
    created_by TEXT NOT NULL UNIQUE,
    dept_key TEXT NOT NULL,
    is_simulation INTEGER NOT NULL DEFAULT 0,
    started_at TEXT NOT NULL,
    finished_at TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lab_run_slot (
    id TEXT PRIMARY KEY,
    lab_run_id TEXT NOT NULL,
    slot_order INTEGER NOT NULL,
    candidate_model_id TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at TEXT NULL,
    finished_at TEXT NULL,
    exec_model_id TEXT NULL,
    exec_model_revision TEXT NULL,
    exec_runtime_image_digest TEXT NULL,
    exec_inference_options TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (lab_run_id, slot_order)
);
CREATE TABLE IF NOT EXISTS model_load_record (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id TEXT NOT NULL,
    load_attempt_no INTEGER NOT NULL,
    model_loading_sec REAL NOT NULL,
    warmup_sec REAL NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS lab_response (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id TEXT NOT NULL,
    prompt_no INTEGER NOT NULL,
    prompt_text TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    turn_no INTEGER NOT NULL,
    response_text TEXT NOT NULL,
    response_ms INTEGER NOT NULL,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    guardrail_result TEXT NULL,
    error_code TEXT NULL,
    score REAL NULL,
    created_at TEXT NOT NULL,
    UNIQUE (slot_id, prompt_no)
);
CREATE TABLE IF NOT EXISTS metric_result (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id TEXT NOT NULL,
    metric_name TEXT NOT NULL,
    metric_group TEXT NOT NULL,
    value REAL NOT NULL,
    unit TEXT NOT NULL,
    direction TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (slot_id, metric_name)
);
CREATE TABLE IF NOT EXISTS lab_owner_lock (
    created_by TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS report_request (
    id TEXT PRIMARY KEY,
    lab_run_id TEXT NOT NULL,
    scope TEXT NOT NULL,
    created_by TEXT NOT NULL,
    author_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (lab_run_id, scope)
);
CREATE TABLE IF NOT EXISTS ailab_outbox (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    envelope_version INTEGER NOT NULL,
    occurred_at TEXT NOT NULL,
    producer TEXT NOT NULL,
    traceparent TEXT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    aggregate_version INTEGER NULL,
    source_updated_at TEXT NULL,
    publish_status TEXT NOT NULL DEFAULT 'pending',
    publish_attempts INTEGER NOT NULL DEFAULT 0,
    published_at TEXT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS idempotency_record (
    actor_user_id TEXT NOT NULL,
    operation TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    status TEXT NOT NULL,
    response_status INTEGER NULL,
    response_reference TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    PRIMARY KEY (actor_user_id, operation, idempotency_key)
);
"""


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def utc_after_hours(hours: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def utc_before_seconds(seconds: float) -> str:
    return (datetime.now(timezone.utc) - timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def _mysql_dt(iso: str | None) -> str | None:
    if not iso:
        return None
    return iso.replace("T", " ").rstrip("Z")


def _iso_str(val: Any) -> str | None:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
    s = str(val)
    if " " in s and not s.endswith("Z"):
        return s.replace(" ", "T") + "Z"
    return s


class RunCancelled(Exception):
    """Durable cancellation checkpoint; never treat as a model failure."""


class RunAlreadyRunningError(Exception):
    pass


class ReportInProgressError(Exception):
    pass


class IdempotencyConflictError(Exception):
    pass


class ReportStatusUnavailableError(Exception):
    pass


class AiLabRepository:
    def __init__(self, settings: DbSettings):
        self.settings = settings
        self.is_sqlite = settings.backend == "sqlite"
        self._sqlite_lock = threading.RLock()
        self._sqlite_conn: sqlite3.Connection | None = None
        if self.is_sqlite:
            self._sqlite_conn = sqlite3.connect(settings.sqlite_path, check_same_thread=False)
            self._sqlite_conn.row_factory = sqlite3.Row
            self._sqlite_conn.executescript(SQLITE_DDL)
            columns = {r[1] for r in self._sqlite_conn.execute("PRAGMA table_info(lab_run)")}
            for column in ("cancel_requested_at", "cancelled_at"):
                if column not in columns:
                    self._sqlite_conn.execute(f"ALTER TABLE lab_run ADD COLUMN {column} TEXT NULL")
            self._sqlite_conn.commit()

    def _sql(self, query: str) -> str:
        return query.replace("%s", "?") if self.is_sqlite else query

    def _dt(self, iso: str | None) -> str | None:
        return iso if self.is_sqlite else _mysql_dt(iso)

    @contextmanager
    def _tx(self):
        if self.is_sqlite:
            with self._sqlite_lock:
                assert self._sqlite_conn is not None
                cur = self._sqlite_conn.cursor()
                try:
                    yield cur
                    self._sqlite_conn.commit()
                except Exception:
                    self._sqlite_conn.rollback()
                    raise
                finally:
                    cur.close()
        else:
            kwargs: dict[str, Any] = {
                "host": self.settings.host,
                "port": self.settings.port,
                "user": self.settings.user,
                "password": self.settings.password,
                "database": self.settings.database,
                "charset": "utf8mb4",
                "cursorclass": DictCursor,
                "autocommit": False,
                "connect_timeout": 5,
            }
            if self.settings.ssl:
                kwargs["ssl"] = ssl.create_default_context(cafile=self.settings.ca_file or None)
            conn = pymysql.connect(**kwargs)
            cur = conn.cursor()
            try:
                yield cur
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                cur.close()
                conn.close()

    def _row(self, row: Any) -> dict[str, Any] | None:
        if row is None:
            return None
        return dict(row)

    def _rows(self, rows: list[Any]) -> list[dict[str, Any]]:
        return [dict(r) for r in rows]

    def ping(self) -> bool:
        try:
            with self._tx() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
            return True
        except Exception:
            return False

    # ---- Seed models & prepared datasets ----

    def seed_defaults(self, datasets_dir: Path | None = None) -> None:
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM candidate_model")
            row = self._row(cur.fetchone())
            if row and int(row["cnt"]) == 0:
                for m in DEFAULT_CANDIDATE_MODELS:
                    cur.execute(
                        self._sql(
                            "INSERT INTO candidate_model "
                            "(id, display_name, model_id, model_revision, runtime_image_digest, "
                            "default_inference_options, is_active, created_at, updated_at) "
                            "VALUES (%s, %s, %s, %s, %s, %s, 1, %s, %s)"
                        ),
                        (
                            m["id"],
                            m["display_name"],
                            m["model_id"],
                            m["model_revision"],
                            m["runtime_image_digest"],
                            json.dumps(m["default_inference_options"], ensure_ascii=False),
                            now,
                            now,
                        ),
                    )
            if datasets_dir and datasets_dir.exists():
                for csv_path in sorted(datasets_dir.glob("*.csv")):
                    cur.execute(
                        self._sql("SELECT id FROM prompt_dataset WHERE source = 'prepared' AND file_name = %s"),
                        (csv_path.name,),
                    )
                    if cur.fetchone():
                        continue
                    raw = csv_path.read_bytes()
                    items = parse_prompt_csv(raw)
                    ds_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"papers-ailab-prepared:{csv_path.name}"))
                    cur.execute(
                        self._sql(
                            "INSERT INTO prompt_dataset "
                            "(id, source, file_name, file_size_bytes, prompt_count, storage_location, "
                            "created_by, uploaded_at, created_at) "
                            "VALUES (%s, 'prepared', %s, %s, %s, %s, NULL, %s, %s)"
                        ),
                        (ds_id, csv_path.name, len(raw), len(items), str(csv_path), now, now),
                    )

    # ---- Models ----

    def list_active_models(self) -> list[dict[str, Any]]:
        with self._tx() as cur:
            cur.execute(
                "SELECT id, display_name, model_id, model_revision, runtime_image_digest, "
                "default_inference_options, is_active FROM candidate_model WHERE is_active = 1 ORDER BY id"
            )
            return self._rows(cur.fetchall())

    def get_models_by_ids(self, model_ids: list[str]) -> dict[str, dict[str, Any]]:
        unique = list(dict.fromkeys(model_ids))
        if not unique:
            return {}
        placeholders = ", ".join(["%s"] * len(unique))
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    f"SELECT id, display_name, model_id, model_revision, runtime_image_digest, "
                    f"default_inference_options, is_active FROM candidate_model WHERE id IN ({placeholders})"
                ),
                tuple(unique),
            )
            return {r["id"]: r for r in self._rows(cur.fetchall())}

    # ---- Datasets ----

    def list_datasets_for_user(self, user_id: str) -> list[dict[str, Any]]:
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "SELECT id, source, file_name, file_size_bytes, prompt_count, storage_location, "
                    "created_by, uploaded_at, created_at FROM prompt_dataset "
                    "WHERE source = 'prepared' OR created_by = %s ORDER BY created_at DESC"
                ),
                (user_id,),
            )
            rows = self._rows(cur.fetchall())
            for r in rows:
                r["created_at"] = _iso_str(r["created_at"])
            return rows

    def get_dataset_for_user(self, dataset_id: str, user_id: str) -> dict[str, Any] | None:
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "SELECT id, source, file_name, file_size_bytes, prompt_count, storage_location, "
                    "created_by, uploaded_at, created_at FROM prompt_dataset "
                    "WHERE id = %s AND (source = 'prepared' OR created_by = %s)"
                ),
                (dataset_id, user_id),
            )
            row = self._row(cur.fetchone())
            if row:
                row["created_at"] = _iso_str(row["created_at"])
            return row

    def create_uploaded_dataset(
        self,
        *,
        user_id: str,
        file_name: str,
        file_size_bytes: int,
        prompt_count: int,
        storage_location: str,
    ) -> dict[str, Any]:
        ds_id = str(uuid.uuid4())
        iso = utc_now()
        now = self._dt(iso)
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "INSERT INTO prompt_dataset "
                    "(id, source, file_name, file_size_bytes, prompt_count, storage_location, "
                    "created_by, uploaded_at, created_at) "
                    "VALUES (%s, 'uploaded', %s, %s, %s, %s, %s, %s, %s)"
                ),
                (ds_id, file_name, file_size_bytes, prompt_count, storage_location, user_id, now, now),
            )
        return {
            "id": ds_id,
            "source": "uploaded",
            "file_name": file_name,
            "file_size_bytes": file_size_bytes,
            "prompt_count": prompt_count,
            "storage_location": storage_location,
            "created_by": user_id,
            "created_at": iso,
        }

    # ---- Runs & Slots ----

    def create_run_replacing_previous(
        self,
        *,
        user_id: str,
        dept_key: str,
        dataset_id: str,
        model_ids: list[str],
        guardrail: bool,
        rps: int,
        context_mode: str,
        is_simulation: bool,
        idempotency_key: str | None = None,
        request_hash: str | None = None,
        report_status_checker: Callable[[list[str]], dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        run_id = str(uuid.uuid4())
        iso = utc_now()
        now = self._dt(iso)
        expires = self._dt(utc_after_hours(24))
        with self._tx() as cur:
            # 사용자별 잠금(lab_owner_lock) 보장
            cur.execute(
                self._sql("SELECT created_by FROM lab_owner_lock WHERE created_by = %s"),
                (user_id,),
            )
            if not cur.fetchone():
                cur.execute(
                    self._sql("INSERT INTO lab_owner_lock (created_by, created_at) VALUES (%s, %s)"),
                    (user_id, now),
                )
            if not self.is_sqlite:
                cur.execute("SELECT created_by FROM lab_owner_lock WHERE created_by = %s FOR UPDATE", (user_id,))
                cur.fetchone()

            if idempotency_key and request_hash:
                cur.execute(
                    self._sql(
                        "SELECT request_hash, status, response_reference, expires_at "
                        "FROM idempotency_record "
                        "WHERE actor_user_id = %s AND operation = 'POST /v1/runs' AND idempotency_key = %s"
                    ),
                    (user_id, idempotency_key),
                )
                idem = self._row(cur.fetchone())
                if idem:
                    exp_iso = _iso_str(idem["expires_at"]) or ""
                    if exp_iso > iso:
                        if idem["request_hash"] != request_hash:
                            raise IdempotencyConflictError("같은 Idempotency-Key에 다른 요청 본문이 전달되었어요.")
                        if idem["response_reference"]:
                            return {
                                "run_id": idem["response_reference"],
                                "slots": [],
                                "started_at": iso,
                                "idempotent_replay": True,
                            }
                    else:
                        cur.execute(
                            self._sql(
                                "DELETE FROM idempotency_record "
                                "WHERE actor_user_id = %s AND operation = 'POST /v1/runs' AND idempotency_key = %s"
                            ),
                            (user_id, idempotency_key),
                        )

            cur.execute(self._sql("SELECT id, status FROM lab_run WHERE created_by = %s"), (user_id,))
            existing = self._row(cur.fetchone())
            if existing:
                if existing["status"] == "running":
                    raise RunAlreadyRunningError("이미 실행 중인 실험이 있어요.")
                old_run_id = existing["id"]
                if report_status_checker is not None:
                    cur.execute(
                        self._sql("SELECT id FROM report_request WHERE lab_run_id = %s"),
                        (old_run_id,),
                    )
                    req_ids = [r["id"] for r in self._rows(cur.fetchall())]
                    if req_ids:
                        try:
                            statuses = report_status_checker(req_ids)
                        except Exception:
                            raise ReportInProgressError(
                                "보고서 생성 상태를 확인할 수 없어 새 실행을 시작할 수 없어요."
                            ) from None
                        for rid in req_ids:
                            st = statuses.get(rid)
                            if st not in ("completed", "cancelled"):
                                raise ReportInProgressError(
                                    "처리 중이거나 미확정된 보고서 요청이 있어 새 실행을 시작할 수 없어요."
                                )
                cur.execute(self._sql("SELECT id FROM lab_run_slot WHERE lab_run_id = %s"), (old_run_id,))
                slot_ids = [r["id"] for r in self._rows(cur.fetchall())]
                if slot_ids:
                    ph = ", ".join(["%s"] * len(slot_ids))
                    cur.execute(self._sql(f"DELETE FROM metric_result WHERE slot_id IN ({ph})"), tuple(slot_ids))
                    cur.execute(self._sql(f"DELETE FROM lab_response WHERE slot_id IN ({ph})"), tuple(slot_ids))
                    cur.execute(self._sql(f"DELETE FROM model_load_record WHERE slot_id IN ({ph})"), tuple(slot_ids))
                cur.execute(self._sql("DELETE FROM lab_run_slot WHERE lab_run_id = %s"), (old_run_id,))
                cur.execute(self._sql("DELETE FROM report_request WHERE lab_run_id = %s"), (old_run_id,))
                cur.execute(self._sql("DELETE FROM lab_run WHERE id = %s"), (old_run_id,))

            cur.execute(
                self._sql(
                    "INSERT INTO lab_run "
                    "(id, dataset_id, guardrail, rps, context_mode, status, created_by, dept_key, "
                    "is_simulation, started_at, finished_at, created_at, updated_at) "
                    "VALUES (%s, %s, %s, %s, %s, 'running', %s, %s, %s, %s, NULL, %s, %s)"
                ),
                (
                    run_id,
                    dataset_id,
                    1 if guardrail else 0,
                    rps,
                    context_mode,
                    user_id,
                    dept_key,
                    1 if is_simulation else 0,
                    now,
                    now,
                    now,
                ),
            )
            slots = []
            for order, mid in enumerate(model_ids):
                slot_id = str(uuid.uuid4())
                cur.execute(
                    self._sql(
                        "INSERT INTO lab_run_slot "
                        "(id, lab_run_id, slot_order, candidate_model_id, status, started_at, finished_at, "
                        "created_at, updated_at) "
                        "VALUES (%s, %s, %s, %s, 'waiting', NULL, NULL, %s, %s)"
                    ),
                    (slot_id, run_id, order, mid, now, now),
                )
                slots.append({"id": slot_id, "slot_order": order, "candidate_model_id": mid})

            if idempotency_key and request_hash:
                cur.execute(
                    self._sql(
                        "INSERT INTO idempotency_record "
                        "(actor_user_id, operation, idempotency_key, request_hash, status, "
                        "response_status, response_reference, created_at, updated_at, expires_at) "
                        "VALUES (%s, 'POST /v1/runs', %s, %s, 'completed', 201, %s, %s, %s, %s)"
                    ),
                    (user_id, idempotency_key, request_hash, run_id, now, now, expires),
                )
        return {"run_id": run_id, "slots": slots, "started_at": iso, "idempotent_replay": False}

    def get_run_for_user(self, user_id: str, run_id: str | None = None) -> dict[str, Any] | None:
        with self._tx() as cur:
            if run_id:
                cur.execute(
                    self._sql(
                        "SELECT r.*, d.file_name, d.source AS dataset_source, d.prompt_count, d.storage_location "
                        "FROM lab_run r JOIN prompt_dataset d ON d.id = r.dataset_id "
                        "WHERE r.id = %s AND r.created_by = %s"
                    ),
                    (run_id, user_id),
                )
            else:
                cur.execute(
                    self._sql(
                        "SELECT r.*, d.file_name, d.source AS dataset_source, d.prompt_count, d.storage_location "
                        "FROM lab_run r JOIN prompt_dataset d ON d.id = r.dataset_id "
                        "WHERE r.created_by = %s"
                    ),
                    (user_id,),
                )
            run = self._row(cur.fetchone())
            if not run:
                return None
            if run.get("cancelled_at"):
                run["status"] = "cancelled"
            elif run.get("cancel_requested_at"):
                run["status"] = "cancelling"
            run["started_at"] = _iso_str(run["started_at"])
            run["finished_at"] = _iso_str(run["finished_at"])
            cur.execute(
                self._sql(
                    "SELECT s.*, m.display_name, "
                    "(SELECT COUNT(*) FROM lab_response lr WHERE lr.slot_id = s.id) AS done_count "
                    "FROM lab_run_slot s JOIN candidate_model m ON m.id = s.candidate_model_id "
                    "WHERE s.lab_run_id = %s ORDER BY s.slot_order ASC"
                ),
                (run["id"],),
            )
            slots = self._rows(cur.fetchall())
            for s in slots:
                s["started_at"] = _iso_str(s["started_at"])
                s["finished_at"] = _iso_str(s["finished_at"])
            run["slots"] = slots
            return run

    def request_cancel_run(self, run_id: str, user_id: str) -> str:
        """Serialize with completion; ownership is checked before exposing state."""
        with self._tx() as cur:
            lock = "" if self.is_sqlite else " FOR UPDATE"
            cur.execute(self._sql("SELECT * FROM lab_run WHERE id = %s AND created_by = %s" + lock),
                        (run_id, user_id))
            run = self._row(cur.fetchone())
            if not run:
                return "missing"
            if run.get("cancel_requested_at"):
                return "accepted"
            if run["status"] != "running":
                return "finished"
            now = self._dt(utc_now())
            cur.execute(self._sql("UPDATE lab_run SET cancel_requested_at = %s WHERE id = %s"), (now, run_id))
            return "accepted"

    def check_cancelled(self, run_id: str) -> None:
        with self._tx() as cur:
            cur.execute(self._sql("SELECT status, cancel_requested_at FROM lab_run WHERE id = %s"), (run_id,))
            run = self._row(cur.fetchone())
            if not run or run.get("cancel_requested_at"):
                raise RunCancelled()

    def finish_cancelled(self, run_id: str) -> None:
        """Called only after all in-flight work and candidate cleanup have stopped."""
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute(self._sql("UPDATE lab_run SET status = 'failed', cancelled_at = %s, "
                                 "finished_at = %s, updated_at = %s WHERE id = %s AND cancel_requested_at IS NOT NULL"),
                        (now, now, now, run_id))
            cur.execute(self._sql("UPDATE lab_run_slot SET status = 'failed', finished_at = %s, updated_at = %s "
                                 "WHERE lab_run_id = %s AND status != 'done'"), (now, now, run_id))

    def _guard_slot_write(self, cur, slot_id: str) -> None:
        lock = "" if self.is_sqlite else " FOR UPDATE"
        cur.execute(self._sql("SELECT r.cancel_requested_at FROM lab_run r JOIN lab_run_slot s "
                             "ON r.id = s.lab_run_id WHERE s.id = %s" + lock), (slot_id,))
        run = self._row(cur.fetchone())
        if not run or run.get("cancel_requested_at"):
            raise RunCancelled()

    def update_slot_status(
        self,
        slot_id: str,
        status: str,
        *,
        exec_model_id: str | None = None,
        exec_model_revision: str | None = None,
        exec_runtime_image_digest: str | None = None,
        exec_inference_options: dict | None = None,
        mark_started: bool = False,
        mark_finished: bool = False,
    ) -> None:
        now = self._dt(utc_now())
        sets = ["status = %s", "updated_at = %s"]
        params: list[Any] = [status, now]
        if mark_started:
            sets.append("started_at = COALESCE(started_at, %s)")
            params.append(now)
        if mark_finished:
            sets.append("finished_at = %s")
            params.append(now)
        if exec_model_id is not None:
            sets.append("exec_model_id = %s")
            params.append(exec_model_id)
        if exec_model_revision is not None:
            sets.append("exec_model_revision = %s")
            params.append(exec_model_revision)
        if exec_runtime_image_digest is not None:
            sets.append("exec_runtime_image_digest = %s")
            params.append(exec_runtime_image_digest)
        if exec_inference_options is not None:
            sets.append("exec_inference_options = %s")
            params.append(json.dumps(exec_inference_options, ensure_ascii=False))
        params.append(slot_id)
        with self._tx() as cur:
            if status in ("running", "done"):
                self._guard_slot_write(cur, slot_id)
            cur.execute(self._sql(f"UPDATE lab_run_slot SET {', '.join(sets)} WHERE id = %s"), tuple(params))

    def record_model_load(self, slot_id: str, attempt_no: int, loading_sec: float, warmup_sec: float) -> None:
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "INSERT INTO model_load_record (slot_id, load_attempt_no, model_loading_sec, warmup_sec, created_at) "
                    "VALUES (%s, %s, %s, %s, %s)"
                ),
                (slot_id, attempt_no, loading_sec, warmup_sec, now),
            )

    def save_response(
        self,
        *,
        slot_id: str,
        prompt_no: int,
        prompt_text: str,
        conversation_id: str,
        turn_no: int,
        response_text: str,
        response_ms: int,
        input_tokens: int,
        output_tokens: int,
        guardrail_result: str | None,
        error_code: str | None,
        score: float | None,
    ) -> None:
        now = self._dt(utc_now())
        with self._tx() as cur:
            self._guard_slot_write(cur, slot_id)
            cur.execute(
                self._sql(
                    "INSERT INTO lab_response "
                    "(slot_id, prompt_no, prompt_text, conversation_id, turn_no, response_text, "
                    "response_ms, input_tokens, output_tokens, guardrail_result, error_code, score, created_at) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
                ),
                (
                    slot_id,
                    prompt_no,
                    prompt_text,
                    conversation_id,
                    turn_no,
                    response_text,
                    response_ms,
                    input_tokens,
                    output_tokens,
                    guardrail_result,
                    error_code,
                    score,
                    now,
                ),
            )

    def get_completed_prompt_nos(self, slot_id: str) -> set[int]:
        with self._tx() as cur:
            cur.execute(self._sql("SELECT prompt_no FROM lab_response WHERE slot_id = %s"), (slot_id,))
            return {int(r["prompt_no"]) for r in self._rows(cur.fetchall())}

    def get_slot_responses(self, slot_id: str) -> list[dict[str, Any]]:
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "SELECT prompt_no, response_text, response_ms, guardrail_result, error_code, score "
                    "FROM lab_response WHERE slot_id = %s ORDER BY prompt_no ASC"
                ),
                (slot_id,),
            )
            return self._rows(cur.fetchall())

    def update_response_scores(self, slot_id: str, scores: dict[int, float | None]) -> None:
        """블라인드 LLM Judge 최종 채점 결과를 문항별 lab_response.score에도 동기화한다."""
        if not scores:
            return
        with self._tx() as cur:
            self._guard_slot_write(cur, slot_id)
            for prompt_no, score in scores.items():
                cur.execute(
                    self._sql("UPDATE lab_response SET score = %s WHERE slot_id = %s AND prompt_no = %s"),
                    (score, slot_id, int(prompt_no)),
                )

    def touch_run_heartbeat(self, run_id: str, slot_id: str | None = None) -> None:
        """정상 실행 중인 run/slot의 updated_at heartbeat를 갱신해 롤링 업데이트 시 고아 오인을 막는다."""
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute(
                self._sql("UPDATE lab_run SET updated_at = %s WHERE id = %s AND status = 'running'"),
                (now, run_id),
            )
            if slot_id:
                cur.execute(
                    self._sql("UPDATE lab_run_slot SET updated_at = %s WHERE id = %s AND status = 'running'"),
                    (now, slot_id),
                )

    def recover_orphaned_runs(self, *, stale_after_sec: float = 120.0) -> int:
        """heartbeat(updated_at)가 stale_after_sec 이상 끊긴 실제 고아 running 실행만 복구한다.
        정상 실행 중인 Run과 GPU는 건드리지 않는다. Run은 기존 상태 계약(failed) 유지, Slot만 interrupted 표시.
        """
        now = self._dt(utc_now())
        cutoff = self._dt(utc_before_seconds(stale_after_sec))
        with self._tx() as cur:
            cur.execute(
                self._sql("SELECT id FROM lab_run WHERE status = 'running' AND cancel_requested_at IS NULL AND updated_at < %s"),
                (cutoff,),
            )
            orphan_ids = [r["id"] for r in self._rows(cur.fetchall())]
            if not orphan_ids:
                return 0
            ph = ", ".join(["%s"] * len(orphan_ids))
            cur.execute(
                self._sql(
                    f"UPDATE lab_run_slot SET status = 'interrupted', updated_at = %s "
                    f"WHERE lab_run_id IN ({ph}) AND status = 'running'"
                ),
                (now, *orphan_ids),
            )
            cur.execute(
                self._sql(
                    f"UPDATE lab_run SET status = 'failed', finished_at = %s, updated_at = %s "
                    f"WHERE id IN ({ph}) AND status = 'running'"
                ),
                (now, now, *orphan_ids),
            )
            return len(orphan_ids)

    def mark_run_resuming(self, run_id: str, user_id: str) -> bool:
        """interrupted/waiting 슬롯이 남은 이전 실행을 이어하기 위해 running으로 전환한다."""
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute(
                self._sql("SELECT id, status, cancel_requested_at FROM lab_run WHERE id = %s AND created_by = %s"),
                (run_id, user_id),
            )
            run = self._row(cur.fetchone())
            if not run or run["status"] == "running" or run.get("cancel_requested_at"):
                return False
            cur.execute(
                self._sql(
                    "SELECT COUNT(*) AS cnt FROM lab_run_slot "
                    "WHERE lab_run_id = %s AND status IN ('interrupted', 'waiting', 'failed')"
                ),
                (run_id,),
            )
            cnt = int((self._row(cur.fetchone()) or {}).get("cnt") or 0)
            if cnt == 0:
                return False
            cur.execute(
                self._sql("UPDATE lab_run SET status = 'running', finished_at = NULL, updated_at = %s WHERE id = %s"),
                (now, run_id),
            )
            return True

    def save_metrics(self, slot_id: str, metrics: list[dict[str, Any]]) -> None:
        now = self._dt(utc_now())
        with self._tx() as cur:
            self._guard_slot_write(cur, slot_id)
            cur.execute(self._sql("DELETE FROM metric_result WHERE slot_id = %s"), (slot_id,))
            for m in metrics:
                if m.get("value") is None:
                    continue
                cur.execute(
                    self._sql(
                        "INSERT INTO metric_result "
                        "(slot_id, metric_name, metric_group, value, unit, direction, created_at, updated_at) "
                        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)"
                    ),
                    (slot_id, m["name"], m["group"], float(m["value"]), m["unit"], m.get("direction"), now, now),
                )

    def finish_run(self, run_id: str, status: str) -> None:
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute(
                self._sql("UPDATE lab_run SET status = %s, finished_at = %s, updated_at = %s WHERE id = %s AND cancel_requested_at IS NULL"),
                (status, now, now, run_id),
            )

    # ---- Results & Responses ----

    def get_run_results(self, run_id: str, user_id: str) -> list[dict[str, Any]] | None:
        run = self.get_run_for_user(user_id, run_id)
        if not run:
            return None
        out = []
        with self._tx() as cur:
            for slot in run["slots"]:
                cur.execute(
                    self._sql(
                        "SELECT model_loading_sec, warmup_sec FROM model_load_record "
                        "WHERE slot_id = %s ORDER BY load_attempt_no DESC, id DESC LIMIT 1"
                    ),
                    (slot["id"],),
                )
                load_row = self._row(cur.fetchone())
                cur.execute(
                    self._sql(
                        "SELECT metric_name, metric_group, value, unit, direction "
                        "FROM metric_result WHERE slot_id = %s ORDER BY id ASC"
                    ),
                    (slot["id"],),
                )
                metrics = [
                    {
                        "name": r["metric_name"],
                        "group": r["metric_group"],
                        "value": float(r["value"]),
                        "unit": r["unit"],
                        "direction": r["direction"],
                    }
                    for r in self._rows(cur.fetchall())
                ]
                out.append(
                    {
                        "slot": int(slot["slot_order"]),
                        "slot_id": slot["id"],
                        "status": slot["status"],
                        "display_name": slot["display_name"],
                        "executed": (
                            {
                                "model_id": slot["exec_model_id"],
                                "model_revision": slot["exec_model_revision"] or "",
                                "runtime_image_digest": slot["exec_runtime_image_digest"] or "",
                            }
                            if slot.get("exec_model_id")
                            else None
                        ),
                        "loading": (
                            {
                                "model_loading_sec": float(load_row["model_loading_sec"]),
                                "warmup_sec": float(load_row["warmup_sec"]),
                            }
                            if load_row
                            else None
                        ),
                        "metrics": metrics,
                    }
                )
        return out

    def list_slot_responses(
        self,
        *,
        run_id: str,
        user_id: str,
        slot_order: int,
        guardrail_result: str | None = None,
        has_error: bool | None = None,
        cursor: int = 0,
        limit: int = 50,
    ) -> tuple[list[dict[str, Any]], str | None] | None:
        run = self.get_run_for_user(user_id, run_id)
        if not run:
            return None
        slot = next((s for s in run["slots"] if int(s["slot_order"]) == slot_order), None)
        if not slot:
            return None
        where = ["slot_id = %s", "prompt_no > %s"]
        params: list[Any] = [slot["id"], cursor]
        if guardrail_result in ("passed", "blocked"):
            where.append("guardrail_result = %s")
            params.append(guardrail_result)
        if has_error is True:
            where.append("error_code IS NOT NULL")
        elif has_error is False:
            where.append("error_code IS NULL")
        params.append(limit + 1)
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    f"SELECT prompt_no, conversation_id, turn_no, prompt_text, response_text, "
                    f"response_ms, input_tokens, output_tokens, guardrail_result, error_code, score "
                    f"FROM lab_response WHERE {' AND '.join(where)} ORDER BY prompt_no ASC LIMIT %s"
                ),
                tuple(params),
            )
            rows = self._rows(cur.fetchall())
        next_cursor = None
        if len(rows) > limit:
            rows = rows[:limit]
            next_cursor = str(rows[-1]["prompt_no"])
        items = [
            {
                "prompt_no": int(r["prompt_no"]),
                "conversation_id": r["conversation_id"],
                "turn_no": int(r["turn_no"]),
                "prompt": r["prompt_text"],
                "response": r["response_text"],
                "response_ms": int(r["response_ms"]),
                "input_tokens": int(r["input_tokens"]),
                "output_tokens": int(r["output_tokens"]),
                "guardrail_result": r["guardrail_result"],
                "error_code": r["error_code"],
                "score": float(r["score"]) if r["score"] is not None else None,
            }
            for r in rows
        ]
        return items, next_cursor

    # ---- Reports & Outbox ----

    def _build_report_data(self, cur, run: dict[str, Any], scope: str, author_name: str) -> dict[str, Any]:
        target_slots = (
            run["slots"] if scope == "all" else [s for s in run["slots"] if str(s["slot_order"]) == scope]
        )
        slot_summaries = []
        for s in target_slots:
            cur.execute(
                self._sql(
                    "SELECT metric_name, metric_group, value, unit, direction "
                    "FROM metric_result WHERE slot_id = %s ORDER BY id ASC"
                ),
                (s["id"],),
            )
            metrics = [
                {
                    "name": r["metric_name"],
                    "group": r["metric_group"],
                    "value": float(r["value"]),
                    "unit": r["unit"],
                    "direction": r["direction"],
                }
                for r in self._rows(cur.fetchall())
            ]
            # 대표 응답 최대 3건 (SNS/SQS 256KB 한도 준수)
            cur.execute(
                self._sql(
                    "SELECT prompt_no, prompt_text, response_text, response_ms, guardrail_result, error_code, score "
                    "FROM lab_response WHERE slot_id = %s ORDER BY prompt_no ASC LIMIT 3"
                ),
                (s["id"],),
            )
            samples = [
                {
                    "prompt_no": int(r["prompt_no"]),
                    "prompt": r["prompt_text"][:500],
                    "response": r["response_text"][:1000],
                    "response_ms": int(r["response_ms"]),
                    "guardrail_result": r["guardrail_result"],
                    "error_code": r["error_code"],
                    "score": float(r["score"]) if r["score"] is not None else None,
                }
                for r in self._rows(cur.fetchall())
            ]
            cur.execute(
                self._sql(
                    "SELECT model_loading_sec, warmup_sec FROM model_load_record "
                    "WHERE slot_id = %s ORDER BY load_attempt_no DESC LIMIT 1"
                ),
                (s["id"],),
            )
            load_row = self._row(cur.fetchone())
            loading = (
                {
                    "model_loading_sec": float(load_row["model_loading_sec"]),
                    "warmup_sec": float(load_row["warmup_sec"]),
                }
                if load_row
                else None
            )
            slot_summaries.append(
                {
                    "slot": int(s["slot_order"]),
                    "display_name": s["display_name"],
                    "model_id": s.get("exec_model_id") or "",
                    "model_revision": s.get("exec_model_revision") or "",
                    "loading": loading,
                    "metrics": metrics,
                    "samples": samples,
                }
            )
        return {
            "version": 1,
            "generated_at": utc_now(),
            "run": {
                "started_at": run["started_at"],
                "finished_at": run["finished_at"],
                "dataset": {
                    "file_name": run["file_name"],
                    "source": run["dataset_source"],
                    "prompt_count": int(run["prompt_count"]),
                },
                "guardrail": bool(run["guardrail"]),
                "requests_per_second": int(run["rps"]),
                "context_mode": run["context_mode"],
                "simulation": bool(run["is_simulation"]),
            },
            "author_name": author_name,
            "models": slot_summaries,
        }

    def create_report_request(
        self,
        *,
        run: dict[str, Any],
        scope: str,
        user_id: str,
        author_name: str,
        traceparent: str | None = None,
    ) -> tuple[dict[str, Any], bool]:
        iso = utc_now()
        now = self._dt(iso)
        with self._tx() as cur:
            cur.execute(
                self._sql("SELECT id, scope, created_at FROM report_request WHERE lab_run_id = %s AND scope = %s"),
                (run["id"], scope),
            )
            existing = self._row(cur.fetchone())
            if existing:
                return (
                    {
                        "request_id": existing["id"],
                        "scope": existing["scope"],
                        "created_at": _iso_str(existing["created_at"]),
                    },
                    False,
                )

            req_id = str(uuid.uuid4())
            event_id = str(uuid.uuid4())
            report_data = self._build_report_data(cur, run, scope, author_name)
            payload = {
                "request_id": req_id,
                "lab_run_id": run["id"],
                "scope": scope,
                "created_by": {"id": user_id, "name": author_name},
                "report_data": report_data,
            }
            cur.execute(
                self._sql(
                    "INSERT INTO report_request (id, lab_run_id, scope, created_by, author_name, created_at) "
                    "VALUES (%s, %s, %s, %s, %s, %s)"
                ),
                (req_id, run["id"], scope, user_id, author_name, now),
            )
            cur.execute(
                self._sql(
                    "INSERT INTO ailab_outbox "
                    "(event_id, event_type, envelope_version, occurred_at, producer, traceparent, "
                    "aggregate_type, aggregate_id, payload, aggregate_version, source_updated_at, "
                    "publish_status, publish_attempts, published_at, created_at) "
                    "VALUES (%s, 'ailab.report.requested', 1, %s, 'ailab', %s, 'report_request', %s, %s, 1, %s, "
                    "'pending', 0, NULL, %s)"
                ),
                (event_id, now, traceparent, req_id, json.dumps(payload, ensure_ascii=False), now, now),
            )
        return {"request_id": req_id, "scope": scope, "created_at": iso}, True

    def list_report_requests(self, run_id: str, user_id: str) -> list[dict[str, Any]] | None:
        run = self.get_run_for_user(user_id, run_id)
        if not run:
            return None
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "SELECT id, scope, created_at FROM report_request "
                    "WHERE lab_run_id = %s AND created_by = %s ORDER BY created_at ASC"
                ),
                (run_id, user_id),
            )
            return [
                {"request_id": r["id"], "scope": r["scope"], "created_at": _iso_str(r["created_at"])}
                for r in self._rows(cur.fetchall())
            ]

    def retry_report_request(
        self,
        *,
        run: dict[str, Any],
        request_id: str,
        user_id: str,
        traceparent: str | None = None,
    ) -> dict[str, Any] | None:
        iso = utc_now()
        now = self._dt(iso)
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "SELECT id, scope, author_name FROM report_request "
                    "WHERE id = %s AND lab_run_id = %s AND created_by = %s"
                ),
                (request_id, run["id"], user_id),
            )
            req = self._row(cur.fetchone())
            if not req:
                return None
            event_id = str(uuid.uuid4())
            report_data = self._build_report_data(cur, run, req["scope"], req["author_name"])
            payload = {
                "request_id": request_id,
                "lab_run_id": run["id"],
                "scope": req["scope"],
                "created_by": {"id": user_id, "name": req["author_name"]},
                "report_data": report_data,
            }
            cur.execute(
                self._sql(
                    "INSERT INTO ailab_outbox "
                    "(event_id, event_type, envelope_version, occurred_at, producer, traceparent, "
                    "aggregate_type, aggregate_id, payload, aggregate_version, source_updated_at, "
                    "publish_status, publish_attempts, published_at, created_at) "
                    "VALUES (%s, 'ailab.report.requested', 1, %s, 'ailab', %s, 'report_request', %s, %s, 1, %s, "
                    "'pending', 0, NULL, %s)"
                ),
                (event_id, now, traceparent, request_id, json.dumps(payload, ensure_ascii=False), now, now),
            )
        return {"request_id": request_id}

    def list_pending_outbox(self, limit: int = 50) -> list[dict[str, Any]]:
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "SELECT event_id, event_type, envelope_version, occurred_at, producer, traceparent, "
                    "aggregate_type, aggregate_id, payload, publish_attempts "
                    "FROM ailab_outbox WHERE publish_status = 'pending' ORDER BY created_at ASC LIMIT %s"
                ),
                (limit,),
            )
            rows = self._rows(cur.fetchall())
            for r in rows:
                r["occurred_at"] = _iso_str(r["occurred_at"])
                if isinstance(r["payload"], str):
                    r["payload"] = json.loads(r["payload"])
            return rows

    def mark_outbox_published(self, event_id: str) -> None:
        now = self._dt(utc_now())
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "UPDATE ailab_outbox "
                    "SET publish_status = 'published', publish_attempts = publish_attempts + 1, published_at = %s "
                    "WHERE event_id = %s"
                ),
                (now, event_id),
            )

    def record_outbox_failure(self, event_id: str) -> None:
        with self._tx() as cur:
            cur.execute(
                self._sql(
                    "UPDATE ailab_outbox SET publish_attempts = publish_attempts + 1 WHERE event_id = %s"
                ),
                (event_id,),
            )

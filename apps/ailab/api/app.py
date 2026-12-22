"""AI Lab HTTP API (contracts/specs/ailab.md v1).

- GET  /v1/models
- GET  /v1/datasets
- POST /v1/datasets
- POST /v1/runs
- GET  /v1/runs/current
- GET  /v1/runs/{run_id}/results
- GET  /v1/runs/{run_id}/slots/{slot}/responses
- POST /v1/runs/{run_id}/reports
- GET  /v1/runs/{run_id}/reports
- POST /v1/runs/{run_id}/reports/{request_id}/retry
- GET  /healthz, GET /readyz
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import uuid
from collections.abc import Callable
from pathlib import Path

import httpx
from fastapi import FastAPI, File, Query, Request, UploadFile
from fastapi.responses import JSONResponse

from common.config import Settings, load_settings
from common.tracing import setup_tracing
from common.contracts import (
    Actor,
    CandidateModelItem,
    CandidateModelListResponse,
    CreatedBy,
    CreateReportRequest,
    CreateRunRequest,
    DatasetItem,
    DatasetListResponse,
    ExecutedRuntime,
    LoadingStats,
    MetricItem,
    ReportRequestItem,
    ReportRequestListResponse,
    ResponseDetailItem,
    RetryReportResponse,
    RunDatasetSummary,
    RunResponse,
    RunResultsResponse,
    RunSlotSummary,
    SlotModelSummary,
    SlotProgress,
    SlotResponsesPage,
    SlotResultItem,
)
from common.csv_parser import CsvValidationError, parse_prompt_csv
from db.repository import (
    AiLabRepository,
    IdempotencyConflictError,
    ReportInProgressError,
    ReportStatusUnavailableError,
    RunAlreadyRunningError,
)
from runner.adapters import ModelRunner, OpenAICompatRunner, SimulationRunner, VllmSwapRunner
from runner.executor import RunExecutor


class AuthError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(code)


def _error(status_code: int, code: str, message: str, *, field_errors: list[dict] | None = None) -> JSONResponse:
    body: dict = {"error": {"code": code, "message": message}}
    if field_errors:
        body["error"]["field_errors"] = field_errors
    return JSONResponse(status_code=status_code, content=body)


def make_actor_resolver(
    identity_url: str,
    *,
    allow_user_header: bool = False,
    timeout: float = 3.0,
    transport: httpx.BaseTransport | None = None,
) -> Callable[[Request], Actor]:
    """Identity /v2/auth/me로 사용자를 검증하고 LAB팀 권한을 확인한다."""
    client = httpx.Client(transport=transport, timeout=timeout, follow_redirects=False, trust_env=False)
    me_url = f"{identity_url.rstrip('/')}/v2/auth/me"

    def resolve(request: Request) -> Actor:
        cookie = request.headers.get("cookie", "").strip()
        if cookie:
            try:
                res = client.get(me_url, headers={"cookie": cookie})
            except httpx.HTTPError:
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 서버에 연결할 수 없어요.") from None
            if res.status_code in (401, 403):
                raise AuthError(401, "UNAUTHORIZED", "로그인이 필요해요.")
            if res.status_code != 200:
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 서버 응답이 올바르지 않아요.")
            try:
                body = res.json()
            except ValueError:
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 응답을 읽을 수 없어요.") from None
            user_obj = body.get("user") if isinstance(body, dict) and isinstance(body.get("user"), dict) else body
            if not isinstance(user_obj, dict):
                raise AuthError(503, "IDENTITY_UNAVAILABLE", "인증 응답 형식이 올바르지 않아요.")
            uid = (user_obj.get("id") or user_obj.get("user_id") or "").strip()
            if not uid or user_obj.get("is_active") is False:
                raise AuthError(401, "UNAUTHORIZED", "로그인이 필요해요.")
            request.state.csrf_token = body.get("csrf_token") if isinstance(body, dict) else None
            return Actor(
                id=uid,
                name=str(user_obj.get("name") or uid),
                role=user_obj.get("role") or "STAFF",
                department_key=user_obj.get("department_key"),
                is_active=True,
            )

        if allow_user_header:
            uid = request.headers.get("x-ailab-user-id", "").strip()
            if uid:
                return Actor(
                    id=uid,
                    name=request.headers.get("x-ailab-user-name", uid).strip() or uid,
                    role=(request.headers.get("x-ailab-user-role", "STAFF").strip() or "STAFF"),  # type: ignore[arg-type]
                    department_key=request.headers.get("x-ailab-department", "lab").strip() or None,
                    is_active=True,
                )
        raise AuthError(401, "UNAUTHORIZED", "로그인이 필요해요.")

    return resolve


def _require_lab_actor(resolver: Callable[[Request], Actor], request: Request) -> Actor:
    actor = resolver(request)
    if actor.role == "ADMIN" or actor.department_key != "lab":
        raise AuthError(403, "FORBIDDEN", "AI Lab은 LAB팀만 사용할 수 있어요.")
    return actor


def make_report_status_checker(
    document_url: str,
    *,
    document_token: str = "",
    timeout: float = 5.0,
    transport: httpx.BaseTransport | None = None,
) -> Callable[[list[str]], dict[str, str]]:
    """Document POST /internal/v2/lab-reports/status로 보고서 생성 상태를 조회한다."""
    client = httpx.Client(transport=transport, timeout=timeout, follow_redirects=False, trust_env=False)
    url = f"{document_url.rstrip('/')}/internal/v2/lab-reports/status"
    token = document_token.strip()
    headers = {"Authorization": f"Bearer {token}"} if token else {}

    def check(request_ids: list[str]) -> dict[str, str]:
        if not request_ids:
            return {}
        try:
            res = client.post(url, json={"request_ids": request_ids}, headers=headers)
        except httpx.HTTPError as exc:
            raise ReportStatusUnavailableError("Document 상태 API에 연결할 수 없어요.") from exc
        if res.status_code != 200:
            raise ReportStatusUnavailableError(f"Document 상태 API가 비정상 응답({res.status_code})을 반환했어요.")
        try:
            body = res.json()
        except ValueError as exc:
            raise ReportStatusUnavailableError("Document 상태 API 응답을 읽을 수 없어요.") from exc
        statuses = body.get("statuses") if isinstance(body, dict) else None
        if not isinstance(statuses, dict):
            raise ReportStatusUnavailableError("Document 상태 API 응답 형식이 올바르지 않아요.")
        return statuses

    return check


def _to_run_response(run: dict, actor: Actor) -> RunResponse:
    total = int(run["prompt_count"])
    slots = [
        RunSlotSummary(
            slot=int(s["slot_order"]),  # type: ignore[arg-type]
            model=SlotModelSummary(candidate_model_id=s["candidate_model_id"], display_name=s["display_name"]),
            status=s["status"],
            progress=SlotProgress(done=int(s.get("done_count") or 0), total=total),
            started_at=s.get("started_at"),
            finished_at=s.get("finished_at"),
            error=None,
        )
        for s in run["slots"]
    ]
    return RunResponse(
        run_id=run["id"],
        dataset=RunDatasetSummary(
            dataset_id=run["dataset_id"],
            file_name=run["file_name"],
            source=run["dataset_source"],
            prompt_count=total,
        ),
        guardrail=bool(run["guardrail"]),
        requests_per_second=int(run["rps"]),
        context_mode=run["context_mode"],
        simulation=bool(run["is_simulation"]),
        status=run["status"],
        slots=slots,
        started_at=run.get("started_at"),
        finished_at=run.get("finished_at"),
        created_by=CreatedBy(id=actor.id, name=actor.name),
    )


def create_app(
    *,
    repo: AiLabRepository,
    executor: RunExecutor,
    actor_resolver: Callable[[Request], Actor],
    upload_dir: Path,
    max_upload_bytes: int = 10 * 1024 * 1024,
    report_status_checker: Callable[[list[str]], dict[str, str]] | None = None,
    reports_enabled: bool = True,
) -> FastAPI:
    app = FastAPI(title="Papers AI Lab API", version="1.0.0", docs_url=None, redoc_url=None)
    setup_tracing(app, "ailab-api")
    upload_dir.mkdir(parents=True, exist_ok=True)

    @app.get("/healthz")
    def healthz():
        return {"status": "ok"}

    @app.get("/readyz")
    def readyz():
        db_ok = repo.ping()
        if db_ok:
            return {"status": "ready", "checks": {"database": True}}
        return JSONResponse(status_code=503, content={"status": "not_ready", "checks": {"database": False}})

    @app.get("/v1/models", response_model=CandidateModelListResponse)
    def list_models(request: Request):
        try:
            _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        rows = repo.list_active_models()
        return CandidateModelListResponse(
            items=[
                CandidateModelItem(candidate_model_id=r["id"], display_name=r["display_name"], available=True)
                for r in rows
            ]
        )

    @app.get("/v1/datasets", response_model=DatasetListResponse)
    def list_datasets(request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        rows = repo.list_datasets_for_user(actor.id)
        return DatasetListResponse(
            items=[
                DatasetItem(
                    dataset_id=r["id"],
                    file_name=r["file_name"],
                    source=r["source"],
                    prompt_count=int(r["prompt_count"]),
                    created_at=r["created_at"],
                )
                for r in rows
            ]
        )

    @app.post("/v1/datasets", status_code=201, response_model=DatasetItem)
    async def upload_dataset(request: Request, file: UploadFile = File(...)):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)

        file_name = os.path.basename(file.filename or "dataset.csv")
        if not file_name.lower().endswith(".csv"):
            return _error(400, "INVALID_CSV", ".csv 파일만 업로드할 수 있어요.")

        raw = await file.read()
        if len(raw) == 0:
            return _error(400, "INVALID_CSV", "비어 있는 파일은 업로드할 수 없어요.")
        if len(raw) > max_upload_bytes:
            return _error(413, "FILE_TOO_LARGE", "파일 크기가 허용 한도를 초과했어요.")

        try:
            items = parse_prompt_csv(raw)
        except CsvValidationError as err:
            return _error(400, "INVALID_CSV", str(err), field_errors=err.field_errors)

        stored_path = upload_dir / f"{uuid.uuid4().hex}_{file_name}"
        stored_path.write_bytes(raw)
        created = repo.create_uploaded_dataset(
            user_id=actor.id,
            file_name=file_name,
            file_size_bytes=len(raw),
            prompt_count=len(items),
            storage_location=str(stored_path),
        )
        return DatasetItem(
            dataset_id=created["id"],
            file_name=created["file_name"],
            source="uploaded",
            prompt_count=created["prompt_count"],
            created_at=created["created_at"],
        )

    @app.post("/v1/runs", status_code=201, response_model=RunResponse)
    def create_run(body: CreateRunRequest, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)

        raw_idem_key = (request.headers.get("idempotency-key") or "").strip()
        idempotency_key: str | None = None
        request_hash: str | None = None
        if raw_idem_key:
            try:
                idempotency_key = str(uuid.UUID(raw_idem_key))
            except ValueError:
                return _error(400, "INVALID_INPUT", "Idempotency-Key 헤더는 UUID 형식이어야 해요.")
            canonical = json.dumps(body.model_dump(), sort_keys=True, ensure_ascii=False)
            request_hash = hashlib.sha256(canonical.encode("utf-8")).hexdigest()

        dataset = repo.get_dataset_for_user(body.dataset_id, actor.id)
        if not dataset:
            return _error(404, "DATASET_NOT_FOUND", "데이터셋을 찾을 수 없어요.")

        models = repo.get_models_by_ids(body.model_ids)
        for mid in body.model_ids:
            m = models.get(mid)
            if not m or not int(m["is_active"]):
                return _error(400, "INVALID_INPUT", f"사용할 수 없는 모델이에요: {mid}")

        try:
            created = repo.create_run_replacing_previous(
                user_id=actor.id,
                dept_key=actor.department_key or "lab",
                dataset_id=body.dataset_id,
                model_ids=body.model_ids,
                guardrail=body.guardrail,
                rps=body.requests_per_second,
                context_mode=body.context_mode,
                is_simulation=executor.runner.is_simulation,
                idempotency_key=idempotency_key,
                request_hash=request_hash,
                report_status_checker=report_status_checker if reports_enabled else None,
            )
        except IdempotencyConflictError as err:
            return _error(409, "IDEMPOTENCY_CONFLICT", str(err))
        except ReportInProgressError as err:
            return _error(409, "REPORT_IN_PROGRESS", str(err))
        except RunAlreadyRunningError as err:
            return _error(409, "RUN_ALREADY_RUNNING", str(err))

        if not created.get("idempotent_replay"):
            executor.submit(created["run_id"], actor.id)
        run = repo.get_run_for_user(actor.id, created["run_id"])
        if not run:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        return _to_run_response(run, actor)

    @app.get("/v1/runs/current", response_model=RunResponse)
    def get_current_run(request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        run = repo.get_run_for_user(actor.id)
        if not run:
            return _error(404, "RUN_NOT_FOUND", "실행 기록이 없어요.")
        return _to_run_response(run, actor)

    @app.post("/v1/runs/{run_id}/cancel", status_code=202, response_model=RunResponse)
    def cancel_run(run_id: str, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        expected = getattr(request.state, "csrf_token", None)
        supplied = request.headers.get("x-csrf-token", "")
        if not expected or not hmac.compare_digest(expected.encode(), supplied.encode()):
            return _error(403, "CSRF_INVALID", "페이지를 새로고침한 뒤 다시 시도해 주세요.")
        outcome = repo.request_cancel_run(run_id, actor.id)
        if outcome == "missing":
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        if outcome == "finished":
            return _error(409, "RUN_ALREADY_FINISHED", "이미 종료된 평가예요.")
        run = repo.get_run_for_user(actor.id, run_id)
        if not run:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        return _to_run_response(run, actor)

    @app.post("/v1/runs/{run_id}/resume", status_code=202, response_model=RunResponse)
    def resume_run(run_id: str, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        if not repo.mark_run_resuming(run_id, actor.id):
            return _error(409, "RUN_NOT_RESUMABLE", "이어서 실행할 수 있는 중단된 슬롯이 없어요.")
        executor.submit(run_id, actor.id)
        run = repo.get_run_for_user(actor.id, run_id)
        if not run:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        return _to_run_response(run, actor)

    @app.get("/v1/runs/{run_id}/results", response_model=RunResultsResponse)
    def get_run_results(run_id: str, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        slots = repo.get_run_results(run_id, actor.id)
        if slots is None:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        return RunResultsResponse(
            run_id=run_id,
            slots=[
                SlotResultItem(
                    slot=s["slot"],
                    status=s["status"],
                    executed=ExecutedRuntime(**s["executed"]) if s["executed"] else None,
                    loading=LoadingStats(**s["loading"]) if s["loading"] else None,
                    metrics=[MetricItem(**m) for m in s["metrics"]],
                )
                for s in slots
            ],
        )

    @app.get("/v1/runs/{run_id}/slots/{slot}/responses", response_model=SlotResponsesPage)
    def list_slot_responses(
        run_id: str,
        slot: int,
        request: Request,
        guardrail_result: str | None = Query(default=None),
        has_error: bool | None = Query(default=None),
        cursor: int = Query(default=0, ge=0),
        limit: int = Query(default=50, ge=1, le=200),
    ):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        if slot not in (0, 1, 2):
            return _error(404, "RUN_NOT_FOUND", "슬롯을 찾을 수 없어요.")
        result = repo.list_slot_responses(
            run_id=run_id,
            user_id=actor.id,
            slot_order=slot,
            guardrail_result=guardrail_result,
            has_error=has_error,
            cursor=cursor,
            limit=limit,
        )
        if result is None:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        items, next_cursor = result
        return SlotResponsesPage(items=[ResponseDetailItem(**i) for i in items], next_cursor=next_cursor)

    @app.post("/v1/runs/{run_id}/reports", response_model=ReportRequestItem)
    def create_report(run_id: str, body: CreateReportRequest, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        if not reports_enabled:
            return _error(503, "REPORT_FEATURE_DISABLED", "Document 보고서 연동이 아직 활성화되지 않았어요.")
        run = repo.get_run_for_user(actor.id, run_id)
        if not run:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        if run["status"] != "done":
            return _error(409, "RUN_NOT_FINISHED", "완료된 실행으로만 보고서를 요청할 수 있어요.")
        traceparent = (request.headers.get("traceparent") or "").strip() or None
        item, created = repo.create_report_request(
            run=run,
            scope=body.scope,
            user_id=actor.id,
            author_name=actor.name,
            traceparent=traceparent,
        )
        return JSONResponse(status_code=202 if created else 200, content=item)

    @app.get("/v1/runs/{run_id}/reports", response_model=ReportRequestListResponse)
    def list_reports(run_id: str, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        items = repo.list_report_requests(run_id, actor.id)
        if items is None:
            return _error(404, "RUN_NOT_FOUND", "실행 기록을 찾을 수 없어요.")
        return ReportRequestListResponse(items=[ReportRequestItem(**i) for i in items])

    @app.post("/v1/runs/{run_id}/reports/{request_id}/retry", status_code=202, response_model=RetryReportResponse)
    def retry_report(run_id: str, request_id: str, request: Request):
        try:
            actor = _require_lab_actor(actor_resolver, request)
        except AuthError as err:
            return _error(err.status_code, err.code, err.message)
        if not reports_enabled:
            return _error(503, "REPORT_FEATURE_DISABLED", "Document 보고서 연동이 아직 활성화되지 않았어요.")
        run = repo.get_run_for_user(actor.id, run_id)
        if not run:
            return _error(409, "RUN_NOT_FOUND", "이전 실행이 이미 지워졌어요.")
        if report_status_checker is not None:
            try:
                statuses = report_status_checker([request_id])
            except ReportStatusUnavailableError as err:
                return _error(503, "DOCUMENT_UNAVAILABLE", str(err))
            doc_status = statuses.get(request_id)
            if doc_status != "failed":
                return _error(409, "REPORT_NOT_FAILED", "실패한 보고서만 다시 만들 수 있어요.")
        traceparent = (request.headers.get("traceparent") or "").strip() or None
        retried = repo.retry_report_request(
            run=run,
            request_id=request_id,
            user_id=actor.id,
            traceparent=traceparent,
        )
        if not retried:
            return _error(404, "REPORT_NOT_FOUND", "보고서 요청을 찾을 수 없어요.")
        return RetryReportResponse(**retried)

    return app


def create_default_app(settings: Settings | None = None) -> FastAPI:
    from eval.judge import BlindBatchJudge

    cfg = settings or load_settings()
    repo = AiLabRepository(cfg.db)
    repo.seed_defaults(cfg.datasets_dir)
    if cfg.runner_mode == "vllm_swap":
        runner: ModelRunner = VllmSwapRunner(
            cfg.answer_llm,
            cfg.guard_llm,
            namespace=cfg.k8s_namespace,
            swap_timeout_sec=cfg.swap_timeout_sec,
            node_wait_timeout_sec=cfg.node_wait_timeout_sec,
        )
    elif cfg.runner_mode == "openai_compat":
        runner = OpenAICompatRunner(cfg.answer_llm, cfg.guard_llm)
    else:
        runner = SimulationRunner()

    # heartbeat(updated_at)가 stale_after_sec 이상 끊긴 실제 고아 running 실행만 복구한다.
    recovered = repo.recover_orphaned_runs(stale_after_sec=cfg.orphan_stale_sec)
    if recovered > 0 and cfg.runner_mode == "vllm_swap":
        runner.release()

    judge = BlindBatchJudge(cfg.judge_llm) if cfg.judge_llm is not None else None
    executor = RunExecutor(
        repo,
        runner,
        sync=False,
        judge=judge,
        max_concurrent_requests=cfg.max_concurrent_requests,
        saturation_concurrency=cfg.saturation_concurrency,
        saturation_prompts=cfg.saturation_prompts,
    )
    resolver = make_actor_resolver(cfg.identity_url, allow_user_header=cfg.allow_user_header)
    checker = make_report_status_checker(cfg.document_url, document_token=cfg.document_token)
    return create_app(
        repo=repo,
        executor=executor,
        actor_resolver=resolver,
        upload_dir=cfg.upload_dir,
        max_upload_bytes=cfg.max_upload_bytes,
        report_status_checker=checker,
        reports_enabled=cfg.reports_enabled,
    )

"""AI Lab API·이벤트 Pydantic 계약 (contracts/specs/ailab.md, contracts/specs/events.md)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SlotIndex = Literal[0, 1, 2]
RunStatus = Literal["running", "cancelling", "cancelled", "done", "failed"]
SlotStatus = Literal["waiting", "running", "interrupted", "done", "failed"]
ContextMode = Literal["keep", "none"]
DatasetSource = Literal["prepared", "uploaded"]
MetricGroup = Literal["core", "detail"]
MetricDirection = Literal["higher_better", "lower_better"]
GuardrailResult = Literal["passed", "blocked"]
ReportScope = Literal["all", "0", "1", "2"]


class Actor(BaseModel):
    """Identity /v2/auth/me로 확인된 LAB팀 사용자."""
    id: str
    name: str
    role: Literal["STAFF", "LEAD", "ADMIN"]
    department_key: str | None = None
    is_active: bool = True


class CandidateModelItem(BaseModel):
    candidate_model_id: str
    display_name: str
    available: bool = True


class CandidateModelListResponse(BaseModel):
    items: list[CandidateModelItem]


class DatasetItem(BaseModel):
    dataset_id: str
    file_name: str
    source: DatasetSource
    prompt_count: int
    created_at: str


class DatasetListResponse(BaseModel):
    items: list[DatasetItem]


class CreateRunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    dataset_id: str = Field(min_length=1, max_length=64)
    model_ids: list[str] = Field(min_length=3, max_length=3)
    guardrail: bool = False
    requests_per_second: int = Field(default=5, ge=1, le=100)
    context_mode: ContextMode = "none"


class RunDatasetSummary(BaseModel):
    dataset_id: str
    file_name: str
    source: DatasetSource
    prompt_count: int


class SlotModelSummary(BaseModel):
    candidate_model_id: str
    display_name: str


class SlotProgress(BaseModel):
    done: int
    total: int


class SlotError(BaseModel):
    code: str
    message: str


class RunSlotSummary(BaseModel):
    slot: SlotIndex
    model: SlotModelSummary
    status: SlotStatus
    progress: SlotProgress
    started_at: str | None = None
    finished_at: str | None = None
    error: SlotError | None = None


class CreatedBy(BaseModel):
    id: str
    name: str


class RunResponse(BaseModel):
    run_id: str
    dataset: RunDatasetSummary
    guardrail: bool
    requests_per_second: int
    context_mode: ContextMode
    simulation: bool
    status: RunStatus
    slots: list[RunSlotSummary]
    started_at: str | None = None
    finished_at: str | None = None
    created_by: CreatedBy


class MetricItem(BaseModel):
    name: str
    group: MetricGroup
    value: float | None = None
    unit: str
    direction: MetricDirection | None = None


class ExecutedRuntime(BaseModel):
    model_id: str
    model_revision: str
    runtime_image_digest: str


class LoadingStats(BaseModel):
    model_loading_sec: float
    warmup_sec: float


class SlotResultItem(BaseModel):
    slot: SlotIndex
    status: SlotStatus
    executed: ExecutedRuntime | None = None
    loading: LoadingStats | None = None
    metrics: list[MetricItem] = Field(default_factory=list)


class RunResultsResponse(BaseModel):
    run_id: str
    slots: list[SlotResultItem]


class ResponseDetailItem(BaseModel):
    prompt_no: int
    conversation_id: str
    turn_no: int
    prompt: str
    response: str
    response_ms: int
    input_tokens: int
    output_tokens: int
    guardrail_result: GuardrailResult | None = None
    error_code: str | None = None
    score: float | None = None


class SlotResponsesPage(BaseModel):
    items: list[ResponseDetailItem]
    next_cursor: str | None = None


class CreateReportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scope: ReportScope


class ReportRequestItem(BaseModel):
    request_id: str
    scope: ReportScope
    created_at: str


class ReportRequestListResponse(BaseModel):
    items: list[ReportRequestItem]


class RetryReportResponse(BaseModel):
    request_id: str

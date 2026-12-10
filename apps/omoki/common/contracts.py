"""로컬 오목이의 내부 데이터 계약.

팀의 공개 API·이벤트 계약이 아니다(그건 contracts/ 소관).
모든 모델은 모르는 필드와 타입 변환을 거부하므로, 모델 출력과 대역 응답은
여기 선언한 형태 그대로일 때만 받아들인다.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, strict=True)


# papers_web(features/department/model/identity.ts)과 같은 키.
Role = Literal["STAFF", "LEAD", "CEO"]
Department = Literal["service", "lab"]
# DEFAULT: v8에 칸반 5단계(작성중 → 작성완료 → 검토대기 → 검토중 → 확정)의 영문 키가 아직 없다.
# Document 계약이 정해지면 바꾼다.
DocumentStatus = Literal["writing", "written", "review_waiting", "reviewing", "confirmed"]
APPROVED_STATUS: DocumentStatus = "confirmed"
DocumentKind = Literal["general", "lms_summary", "lms_parent", "lab_report"]

Id = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9._:-]{1,80}$")]
Name = Annotated[str, StringConstraints(min_length=1, max_length=80)]
Title = Annotated[str, StringConstraints(min_length=1, max_length=200)]
Sha256 = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]
ReasonCode = Annotated[str, StringConstraints(pattern=r"^[A-Z][A-Z0-9_]{1,63}$")]


# ---- Identity(사용자) -------------------------------------------------------------

class AuthContext(Contract):
    """신뢰할 수 있는 진입점이 인증된 사용자 ID로 만든다. 모델 출력으로 만들지 않는다."""
    request_id: Id
    user_id: Id


class UserFacts(Contract):
    """Identity가 알려 주는 사용자 정보. 부서는 요청에서 받지 않는다."""
    user_id: Id
    name: Name
    role: Role
    department: Department | None
    active: bool

    @model_validator(mode="after")
    def department_matches_role(self):
        if self.role == "CEO" and self.department is not None:
            raise ValueError("CEO has no department")
        if self.role != "CEO" and self.department is None:
            raise ValueError("STAFF and LEAD need a department")
        return self


# ---- 입력 가드레일 ---------------------------------------------------------

class GuardVerdict(Contract):
    status: Literal["normal", "attack", "inappropriate", "check_failed"]
    reason_code: ReasonCode


# ---- Planner --------------------------------------------------------------

Classification = Literal["answer", "metadata", "small_talk", "clarify", "unsupported"]
AnswerTask = Literal["answer", "summary", "compare"]
SmallTalkKind = Literal["greeting", "thanks", "farewell"]
RelativePeriod = Literal["today", "yesterday", "this_week", "last_week", "this_month"]


class MetadataQuery(Contract):
    """구조화된 조건만 담는다. 조회 범위는 이 필드가 아니라 Document가 적용한다."""
    operation: Literal["list", "count"]
    title: Title | None = None
    author: Name | None = None  # "me" 또는 사람 이름
    status: DocumentStatus | None = None
    kind: DocumentKind | None = None
    relative_period: RelativePeriod | None = None
    date_from: str | None = None  # 포함, YYYY-MM-DD (KST)
    date_to: str | None = None  # 제외, YYYY-MM-DD (KST)

    @model_validator(mode="after")
    def dates(self):
        if self.relative_period and (self.date_from or self.date_to):
            raise ValueError("Use either a relative period or explicit dates")
        if bool(self.date_from) != bool(self.date_to):
            raise ValueError("Both date endpoints are required")
        if self.date_from:
            start, end = date.fromisoformat(self.date_from), date.fromisoformat(self.date_to)
            if start.isoformat() != self.date_from or end.isoformat() != self.date_to:
                raise ValueError("Dates must be YYYY-MM-DD")
            if start >= end:
                raise ValueError("date_from must be before date_to")
        return self


class Plan(Contract):
    """Planner 출력. 사용자·부서·권한 필드는 일부러 두지 않았다."""
    classification: Classification
    task: AnswerTask | None = None
    titles: list[Title] = Field(default_factory=list, max_length=2)
    query: Annotated[str, StringConstraints(max_length=500)] = ""
    small_talk_kind: SmallTalkKind | None = None
    metadata: MetadataQuery | None = None

    @model_validator(mode="after")
    def fields_match_classification(self):
        is_answer = self.classification == "answer"
        if is_answer != (self.task is not None):
            raise ValueError("task is required for answer and only for answer")
        if not is_answer and (self.titles or self.query):
            raise ValueError("titles and query are only for answer")
        if (self.classification == "metadata") != (self.metadata is not None):
            raise ValueError("metadata is required for metadata and only for metadata")
        if (self.classification == "small_talk") != (self.small_talk_kind is not None):
            raise ValueError("small_talk_kind is required for small_talk and only for small_talk")
        if self.task == "answer":
            if len(self.titles) > 1:
                raise ValueError("answer takes at most one title")
            if not self.titles and not self.query.strip():
                raise ValueError("answer without a title needs a query")
        if self.task == "summary" and len(self.titles) != 1:
            raise ValueError("summary needs exactly one title")
        if self.task == "compare" and (len(self.titles) != 2 or self.titles[0] == self.titles[1]):
            raise ValueError("compare needs two different titles")
        return self


# ---- 문서 권한 확인 --------------------------------------------------------

MAX_BATCH_IDS = 128


class AccessDecision(Contract):
    """문서 한 개의 현재 권한. 거부 응답에는 버전도 해시도 넣지 않는다."""
    allowed: bool
    version: int | None = Field(default=None, ge=1)
    content_hash: Sha256 | None = None

    @model_validator(mode="after")
    def shape(self):
        if self.allowed and (self.version is None or self.content_hash is None):
            raise ValueError("Allowed needs version and content_hash")
        if not self.allowed and (self.version is not None or self.content_hash is not None):
            raise ValueError("Denied must not carry version or content_hash")
        return self


class BatchAccessRequest(Contract):
    auth: AuthContext
    document_ids: list[Id] = Field(min_length=1, max_length=MAX_BATCH_IDS)

    @field_validator("document_ids")
    @classmethod
    def unique(cls, ids: list[str]) -> list[str]:
        return list(dict.fromkeys(ids))  # 중복 제거, 순서 유지


class BatchAccessResult(Contract):
    results: dict[Id, AccessDecision]

    def for_request(self, document_ids: list[str]) -> dict[str, AccessDecision]:
        """빠지거나 남는 ID가 있으면 응답 전체를 믿을 수 없다."""
        if set(self.results) != set(document_ids):
            raise ValueError("Access result IDs do not match the request")
        return dict(self.results)


# ---- 검색과 근거 -----------------------------------------------------------

class ChunkRef(Contract):
    document_id: Id
    version: int = Field(ge=1)
    chunk_id: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9._:-]{1,120}$")]


class SearchCandidate(ChunkRef):
    score: float


class Evidence(ChunkRef):
    """답변 모델에 보내는 허용된 본문. 권한 확인을 통과한 뒤에만 만든다."""
    title: Title
    content: Annotated[str, StringConstraints(min_length=1)]
    source_hash: Sha256


class DraftAnswer(Contract):
    """검사 전 답변 모델 출력. 그대로 사용자에게 반환하지 않는다."""
    sufficiency: Literal["supported", "insufficient"]
    answer: str = ""
    cited_chunk_ids: list[str] = Field(default_factory=list, max_length=16)

    @model_validator(mode="after")
    def supported_needs_answer_and_citations(self):
        if self.sufficiency == "supported" and (not self.answer.strip() or not self.cited_chunk_ids):
            raise ValueError("Supported answers need text and citations")
        if len(set(self.cited_chunk_ids)) != len(self.cited_chunk_ids):
            raise ValueError("Duplicate citations")
        return self


# ---- 최종 응답과 감사 기록 -------------------------------------------------

ResponseStatus = Literal[
    "answered", "metadata", "small_talk", "clarify", "unsupported",
    "no_evidence", "insufficient_evidence", "blocked", "unauthorized", "unavailable",
]


class SourceChip(Contract):
    document_id: Id
    version: int = Field(ge=1)
    title: Title


class CheckedResponse(Contract):
    """사용자에게 반환하는 유일한 형태: 검사를 통과한 답변과 출처 칩, 문서 본문은 없다."""
    request_id: Id
    status: ResponseStatus
    text: str
    sources: list[SourceChip] = Field(default_factory=list)

    @model_validator(mode="after")
    def sources_only_for_answers(self):
        if self.status != "answered" and self.sources:
            raise ValueError("Only answered responses carry sources")
        if self.status == "answered" and (not self.sources or not self.text.strip()):
            raise ValueError("Answered responses need text and sources")
        return self


AuditEventType = Literal[
    "auth_failed", "input_attack", "input_inappropriate", "input_check_failed", "planner_invalid",
    "access_excluded", "access_check_failed", "output_blocked", "llm_unavailable",
]


class AuditEvent(Contract):
    """메타데이터만 담는다. 질문·본문·답변 텍스트 필드는 일부러 두지 않았다."""
    request_id: Id
    user_id: Id
    timestamp: datetime
    event_type: AuditEventType
    reason_code: ReasonCode
    document_id: Id | None = None

    @field_validator("timestamp")
    @classmethod
    def aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("Timezone-aware timestamp required")
        return value


# ---- Document 대역 인터페이스 (로컬 전용, 실제 API 계약은 [설계 필요]) ----

class DocumentText(Contract):
    """호출자가 볼 수 있는 현재 문서 전체."""
    document_id: Id
    version: int = Field(ge=1)
    title: Title
    content: Annotated[str, StringConstraints(min_length=1)]
    content_hash: Sha256


class ContentRequest(Contract):
    auth: AuthContext
    titles: list[Title] = Field(min_length=1, max_length=2)


class ContentResult(Contract):
    """호출자가 볼 수 있는 문서 안에서만 찾으므로, 권한 없는 제목은 '일치 없음'과 똑같이 보인다."""
    status: Literal["ready", "no_match", "ambiguous"]
    documents: list[DocumentText] = Field(default_factory=list, max_length=2)

    @model_validator(mode="after")
    def documents_only_when_ready(self):
        if (self.status == "ready") != bool(self.documents):
            raise ValueError("Documents are returned only and always when ready")
        return self


class MetadataRequest(Contract):
    auth: AuthContext
    query: MetadataQuery


class MetadataRecord(Contract):
    document_id: Id
    title: Title
    kind: DocumentKind
    status: DocumentStatus
    author: Name
    created_at: str


class MetadataResult(Contract):
    status: Literal["ok", "clarify"]
    count: int = Field(default=0, ge=0)
    records: list[MetadataRecord] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def clarify_is_empty(self):
        if self.status == "clarify" and (self.count or self.records):
            raise ValueError("clarify carries no results")
        return self


class IndexSource(Contract):
    """Document가 인덱서에 주는 문서 한 개의 내부 정보. 권한으로 걸러지지 않는다."""
    document_id: Id
    version: int = Field(ge=1)
    deleted: bool
    department: Department | None = None
    status: DocumentStatus | None = None
    kind: DocumentKind | None = None
    title: Title | None = None
    content: str = ""
    content_hash: Sha256 | None = None

    @model_validator(mode="after")
    def shape(self):
        live = (self.department, self.status, self.kind, self.title, self.content_hash)
        if self.deleted and (any(v is not None for v in live) or self.content):
            raise ValueError("Deleted sources carry only ID and version")
        if not self.deleted and (any(v is None for v in live) or not self.content):
            raise ValueError("Live sources need every field")
        return self


class OutboxEvent(Contract):
    event_id: int = Field(ge=1)
    document_id: Id
    version: int = Field(ge=1)
    event_type: Literal["upserted", "deleted"]

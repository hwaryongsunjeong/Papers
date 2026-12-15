"""Document 대역 로직. 사용자에게 가는 모든 응답은 standins.policy.can_view를 거친다.

권한 없는 문서를 보이지 않게 하는 규칙:
- 권한 없는 문서와 없는 문서는 같은 응답을 받는다(denied, no_match, 건수에서 제외).
- 이름 검색은 호출자가 볼 수 있는 문서의 작성자만 대상으로 한다.
- 호출자 정보는 요청마다 Identity에서 새로 조회한다. 캐시하지 않고 입력값도 믿지 않는다.
"""

from __future__ import annotations

import unicodedata
from collections.abc import Callable
from datetime import date, datetime, timedelta, timezone
from typing import Protocol

from common.contracts import (
    AccessDecision,
    AuthContext,
    BatchAccessRequest,
    BatchAccessResult,
    ContentRequest,
    ContentResult,
    APPROVED_STATUS,
    DocumentListItem,
    DocumentListPage,
    DocumentText,
    IndexContent,
    MetadataQuery,
    MetadataRecord,
    MetadataRequest,
    MetadataResult,
    UserFacts,
)
from standins.events import OutboxRow, to_utc
from standins.policy import can_view
from standins.records import DocumentRecord
from standins.store import StoredDocument, content_hash

KST = timezone(timedelta(hours=9), "Asia/Seoul")
MAX_LIST_RECORDS = 100


class Unauthorized(Exception):
    """없는 사용자 또는 비활성 사용자."""


class IdentityUnavailable(Exception):
    """Identity가 응답하지 못했다. 요청은 일시적 오류로 거부한다."""


class IdentityLookup(Protocol):
    def get(self, user_id: str) -> UserFacts | None: ...
    def get_many(self, user_ids) -> list[UserFacts]: ...


class DocumentRepo(Protocol):
    def get_any(self, document_id: str) -> StoredDocument | None: ...
    def get_many(self, document_ids) -> list[DocumentRecord]: ...
    def list_active(self) -> list[DocumentRecord]: ...
    def list_all(self) -> list[StoredDocument]: ...
    def pending_events(self, after_seq: int, limit: int = 100) -> list[OutboxRow]: ...


def normalize_title(text: str) -> str:
    return "".join(unicodedata.normalize("NFKC", text).casefold().split())


def date_range(query: MetadataQuery, now: datetime) -> tuple[date, date] | None:
    """KST 기준 [시작, 끝) 구간."""
    if query.date_from:
        return date.fromisoformat(query.date_from), date.fromisoformat(query.date_to)
    if not query.relative_period:
        return None
    today = now.astimezone(KST).date()
    monday = today - timedelta(days=today.weekday())
    first = today.replace(day=1)
    next_month = (first + timedelta(days=32)).replace(day=1)
    return {
        "today": (today, today + timedelta(days=1)),
        "yesterday": (today - timedelta(days=1), today),
        "this_week": (monday, monday + timedelta(days=7)),
        "last_week": (monday - timedelta(days=7), monday),
        "this_month": (first, next_month),
    }[query.relative_period]


class DocumentService:
    def __init__(self, documents: DocumentRepo, identity: IdentityLookup,
                 clock: Callable[[], datetime] = lambda: datetime.now(KST)):
        self.documents = documents
        self.identity = identity
        self.clock = clock

    def _viewer(self, auth: AuthContext) -> UserFacts:
        user = self.identity.get(auth.user_id)  # IdentityUnavailable이 날 수 있다
        if user is None or not user.active:
            raise Unauthorized
        return user

    def _visible(self, user: UserFacts) -> list[DocumentRecord]:
        return [doc for doc in self.documents.list_active() if can_view(user, doc)]

    # -- 사용자 응답용 ----------------------------------------------------------

    def check_many(self, request: BatchAccessRequest) -> BatchAccessResult:
        user = self._viewer(request.auth)
        found = {doc.document_id: doc for doc in self.documents.get_many(request.document_ids)}
        results = {}
        for document_id in request.document_ids:
            doc = found.get(document_id)
            if doc is not None and can_view(user, doc):
                results[document_id] = AccessDecision(allowed=True, version=doc.version,
                                                      content_hash=content_hash(doc.content))
            else:
                results[document_id] = AccessDecision(allowed=False)
        return BatchAccessResult(results=results)

    def content_by_titles(self, request: ContentRequest) -> ContentResult:
        visible = self._visible(self._viewer(request.auth))
        chosen: list[DocumentRecord] = []
        for title in request.titles:
            wanted = normalize_title(title)
            exact = [d for d in visible if normalize_title(d.title) == wanted]
            matches = exact or [d for d in visible if wanted in normalize_title(d.title)]
            if not matches:
                return ContentResult(status="no_match")
            if len(matches) > 1:
                return ContentResult(status="ambiguous")
            chosen.append(matches[0])
        if len({d.document_id for d in chosen}) != len(chosen):
            return ContentResult(status="ambiguous")
        return ContentResult(status="ready", documents=[
            DocumentText(document_id=d.document_id, version=d.version, title=d.title,
                         content=d.content, content_hash=content_hash(d.content),
                         department_key=d.department) for d in chosen])

    def metadata(self, request: MetadataRequest) -> MetadataResult:
        user = self._viewer(request.auth)
        query = request.query
        visible = self._visible(user)
        names = {u.user_id: u.name for u in self.identity.get_many({d.author_id for d in visible})}
        author_ids: set[str] | None = None
        if query.author == "me":
            author_ids = {user.user_id}
        elif query.author:
            # 볼 수 있는 문서의 작성자만 후보로 삼으므로, 이름 검색으로 새로 알게 되는 것이 없다.
            author_ids = {uid for uid, name in names.items() if name == query.author}
            if len(author_ids) > 1:
                return MetadataResult(status="clarify")
        bounds = date_range(query, self.clock())
        wanted_title = normalize_title(query.title) if query.title else None
        selected = []
        for doc in visible:
            if wanted_title and wanted_title not in normalize_title(doc.title):
                continue
            if author_ids is not None and doc.author_id not in author_ids:
                continue
            if query.status and doc.status != query.status:
                continue
            if query.kind and doc.kind != query.kind:
                continue
            if bounds:
                day = datetime.fromisoformat(doc.created_at).astimezone(KST).date()
                if not bounds[0] <= day < bounds[1]:
                    continue
            selected.append(doc)
        if query.operation == "count":
            return MetadataResult(status="ok", count=len(selected))
        if len(selected) > MAX_LIST_RECORDS:
            return MetadataResult(status="clarify")  # 몰래 잘라낸 목록은 절대 반환하지 않는다
        selected.sort(key=lambda d: (d.created_at, d.document_id), reverse=True)
        return MetadataResult(status="ok", count=len(selected), records=[
            MetadataRecord(document_id=d.document_id, title=d.title, kind=d.kind, status=d.status,
                           author=names.get(d.author_id, "알 수 없음"), created_at=d.created_at)
            for d in selected])

    # -- 내부용, 인덱서 전용 (서비스 간 호출, 인가 방식은 [설계 필요]) --

    def index_content(self, document_id: str) -> IndexContent | None:
        """GET /internal/v2/documents/{id}/index-content. 삭제된 문서는 deletedAt과 빈 본문을 준다."""
        stored = self.documents.get_any(document_id)
        if stored is None:
            return None
        record = stored.record
        return IndexContent(
            id=record.document_id, version=record.version, department_key=record.department, kind=record.kind,
            status=record.status, approved=record.status == APPROVED_STATUS, title=record.title,
            text="" if stored.deleted else record.content, updated_at=to_utc(record.updated_at),
            deleted_at=stored.deleted_at if stored.deleted else None)

    def document_list(self, updated_after: str | None = None, include_deleted: bool = True,
                      cursor: str | None = None, limit: int = 500) -> DocumentListPage:
        """GET /internal/v2/documents. 재색인용 전체 목록(본문 없음). cursor는 대역에서 건너뛸 개수다."""
        limit = min(max(limit, 1), 500)
        start = int(cursor) if cursor else 0
        after = datetime.fromisoformat(updated_after) if updated_after else None
        items = []
        for stored in sorted(self.documents.list_all(), key=lambda s: s.record.document_id):
            if stored.deleted and not include_deleted:
                continue
            record = stored.record
            updated = stored.deleted_at if stored.deleted and stored.deleted_at else to_utc(record.updated_at)
            if after and datetime.fromisoformat(updated) <= after:
                continue
            items.append(DocumentListItem(
                id=record.document_id, version=record.version, department_key=record.department,
                status=record.status, approved=record.status == APPROVED_STATUS, updated_at=updated,
                deleted_at=stored.deleted_at if stored.deleted else None))
        page = items[start:start + limit]
        more = start + limit < len(items)
        return DocumentListPage(items=page, next_cursor=str(start + limit) if more else None)

    def events(self, after_seq: int, limit: int = 100) -> list[OutboxRow]:
        """Outbox → SNS → SQS 전달의 로컬 대역. 대역 순번 이후의 봉투를 준다."""
        return self.documents.pending_events(after_seq, min(max(limit, 1), 100))

"""Document에서 변경 이벤트와 문서의 현재 상태를 읽는다.

이벤트와 본문은 계약 모양(contracts/specs/events.md, document.md)으로 받는다.
- 이벤트: document.document.changed 봉투. 로컬은 Document 대역의 /internal/outbox/events를 폴링한다.
- 본문: GET /internal/v2/documents/{id}/index-content

지금 인덱서는 아직 정수 순번(OutboxEvent)과 IndexSource로 동작한다. 아래 변환 함수가 계약 모양을
그 형태로 바꾼다. SQS·rag_inbox 전환(인덱서 v8 계획 4~7단계)에서 변환을 없앤다.
"""

from __future__ import annotations

import hashlib
from urllib.parse import quote

import httpx
from pydantic import ValidationError

from common.contracts import DocumentChangedEvent, IndexContent, IndexSource, OutboxEvent


class SourceUnavailable(Exception):
    """Document에 닿지 못했거나 응답이 이상하다. 나중에 다시 시도해도 안전하다."""


def to_outbox_event(seq: int, event: DocumentChangedEvent) -> OutboxEvent:
    payload = event.payload
    return OutboxEvent(event_id=seq, document_id=payload.document_id, version=payload.version,
                       event_type="deleted" if payload.deleted else "upserted")


def to_index_source(content: IndexContent) -> IndexSource:
    if content.deleted_at is not None:
        return IndexSource(document_id=content.id, version=content.version, deleted=True)
    return IndexSource(document_id=content.id, version=content.version, deleted=False,
                       department=content.department_key, status=content.status, kind=content.kind,
                       title=content.title, content=content.text,
                       # 계약 응답에는 해시가 없어 오목이가 받은 본문으로 계산한다.
                       content_hash=hashlib.sha256(content.text.encode("utf-8")).hexdigest())


class HttpDocumentSource:
    def __init__(self, base_url: str, timeout: float = 5.0):
        self.base_url = base_url
        self.client = httpx.Client(timeout=timeout)  # 재사용: 호출마다 만들면 약 200ms가 든다

    def _send(self, method: str, path: str, payload: dict | None = None, ok=(200,)) -> httpx.Response:
        try:
            response = self.client.request(method, f"{self.base_url}{path}", json=payload)
        except httpx.HTTPError as error:
            raise SourceUnavailable(type(error).__name__) from error
        if response.status_code not in ok:
            raise SourceUnavailable(f"HTTP {response.status_code}")
        return response

    def events(self, after_event_id: int, limit: int = 100) -> list[OutboxEvent]:
        data = self._send("POST", "/internal/outbox/events", {"after_seq": after_event_id, "limit": limit}).json()
        try:
            rows = [(row["seq"], DocumentChangedEvent.model_validate(row["message"])) for row in data["events"]]
        except (KeyError, TypeError, ValidationError) as error:
            raise SourceUnavailable("malformed events") from error
        seqs = [seq for seq, _ in rows]
        if not all(isinstance(s, int) for s in seqs) or seqs != sorted(set(seqs)) or (seqs and seqs[0] <= after_event_id):
            raise SourceUnavailable("events out of order")
        return [to_outbox_event(seq, event) for seq, event in rows]

    def index_source(self, document_id: str) -> IndexSource | None:
        path = f"/internal/v2/documents/{quote(document_id, safe='')}/index-content"
        response = self._send("GET", path, ok=(200, 404))
        if response.status_code == 404:
            return None
        try:
            content = IndexContent.model_validate(response.json())
            source = to_index_source(content)
        except (ValueError, ValidationError) as error:
            raise SourceUnavailable("malformed source") from error
        if source.document_id != document_id:
            raise SourceUnavailable("wrong document")
        return source

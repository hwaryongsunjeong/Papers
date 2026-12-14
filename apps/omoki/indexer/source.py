"""Document에서 변경 이벤트와 문서의 현재 상태를 읽는다.

이벤트와 본문은 계약 모양(contracts/specs/events.md, document.md)으로 받는다.
- 이벤트: document.document.changed 봉투. 로컬은 Document 대역의 /internal/outbox/events를 폴링한다.
- 본문: GET /internal/v2/documents/{id}/index-content

본문은 아직 IndexSource로 바꿔 쓴다(인덱서 v8 계획 5단계에서 없앤다).
로컬 대역 큐의 위치(position)는 대역 outbox 순번이다. 운영 SQS(6단계)에는 순번이 없다.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from urllib.parse import quote

import httpx
from pydantic import ValidationError

from common.contracts import DocumentChangedEvent, IndexContent, IndexSource


class SourceUnavailable(Exception):
    """Document에 닿지 못했거나 응답이 이상하다. 나중에 다시 시도해도 안전하다."""


@dataclass(frozen=True)
class QueueMessage:
    """큐에서 받은 메시지 한 건. position은 로컬 대역 큐의 읽기 위치다."""
    position: int
    event: DocumentChangedEvent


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

    def events(self, after_position: int, limit: int = 100) -> list[QueueMessage]:
        data = self._send("POST", "/internal/outbox/events", {"after_seq": after_position, "limit": limit}).json()
        try:
            rows = [(row["seq"], DocumentChangedEvent.model_validate(row["message"])) for row in data["events"]]
        except (KeyError, TypeError, ValidationError) as error:
            raise SourceUnavailable("malformed events") from error
        seqs = [seq for seq, _ in rows]
        if not all(isinstance(s, int) for s in seqs) or seqs != sorted(set(seqs)) or (seqs and seqs[0] <= after_position):
            raise SourceUnavailable("events out of order")
        return [QueueMessage(seq, event) for seq, event in rows]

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

"""Document에서 변경 이벤트와 문서의 현재 상태를 읽는다.

이벤트와 본문은 계약 모양(contracts/specs/events.md, document.md)으로 받는다.
- 이벤트: document.document.changed 봉투. 로컬은 Document 대역의 /internal/outbox/events를 폴링한다.
- 본문: GET /internal/v2/documents/{id}/index-content
- 재색인 목록: GET /internal/v2/documents

로컬 대역 큐의 위치(position)는 대역 outbox 순번이다. 운영 SQS(6단계)에는 순번이 없다.
"""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import quote, urlencode

import httpx
from pydantic import ValidationError

from common.contracts import DocumentChangedEvent, DocumentListPage, IndexContent


class SourceUnavailable(Exception):
    """Document에 닿지 못했거나 응답이 이상하다. 나중에 다시 시도해도 안전하다."""


@dataclass(frozen=True)
class QueueMessage:
    """큐에서 받은 메시지 한 건. position은 로컬 대역 큐의 읽기 위치다."""
    position: int
    event: DocumentChangedEvent


class HttpDocumentSource:
    def __init__(self, base_url: str, timeout: float = 5.0, bearer_token: str = ""):
        self.base_url = base_url
        token = bearer_token.strip()
        headers = {"Authorization": f"Bearer {token}"} if token else None
        self.client = httpx.Client(timeout=timeout, headers=headers)  # 재사용: 호출마다 만들면 약 200ms가 든다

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

    def documents(self, cursor: str | None = None, limit: int = 500) -> DocumentListPage:
        """재색인용 문서 목록 한 페이지. 삭제된 문서는 받지 않는다."""
        query = {"include_deleted": "false", "limit": str(limit)}
        if cursor:
            query["cursor"] = cursor
        response = self._send("GET", f"/internal/v2/documents?{urlencode(query)}")
        try:
            return DocumentListPage.model_validate(response.json())
        except (ValueError, ValidationError) as error:
            raise SourceUnavailable("malformed document list") from error

    def index_content(self, document_id: str) -> IndexContent | None:
        path = f"/internal/v2/documents/{quote(document_id, safe='')}/index-content"
        response = self._send("GET", path, ok=(200, 404))
        if response.status_code == 404:
            return None
        try:
            content = IndexContent.model_validate(response.json())
        except (ValueError, ValidationError) as error:
            raise SourceUnavailable("malformed source") from error
        if content.id != document_id:
            raise SourceUnavailable("wrong document")
        return content

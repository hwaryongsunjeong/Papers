"""Document에서 변경 이벤트와 문서의 현재 상태를 읽는다.

로컬은 Document 대역의 /internal/outbox/events를 폴링한다(SNS → SQS 대역).
AWS에서는 이벤트 수신이 SQS 소비자로 바뀌고, index_source는 Document 내부 호출로 남는다.
"""

from __future__ import annotations

import httpx
from pydantic import ValidationError

from common.contracts import IndexSource, OutboxEvent


class SourceUnavailable(Exception):
    """Document에 닿지 못했거나 응답이 이상하다. 나중에 다시 시도해도 안전하다."""


class HttpDocumentSource:
    def __init__(self, base_url: str, timeout: float = 5.0):
        self.base_url = base_url
        self.client = httpx.Client(timeout=timeout)  # 재사용: 호출마다 만들면 약 200ms가 든다

    def _post(self, path: str, payload: dict, ok=(200,)) -> httpx.Response:
        try:
            response = self.client.post(f"{self.base_url}{path}", json=payload)
        except httpx.HTTPError as error:
            raise SourceUnavailable(type(error).__name__) from error
        if response.status_code not in ok:
            raise SourceUnavailable(f"HTTP {response.status_code}")
        return response

    def events(self, after_event_id: int, limit: int = 100) -> list[OutboxEvent]:
        data = self._post("/internal/outbox/events", {"after_event_id": after_event_id, "limit": limit}).json()
        try:
            events = [OutboxEvent.model_validate(e, strict=False) for e in data["events"]]
        except (KeyError, TypeError, ValidationError) as error:
            raise SourceUnavailable("malformed events") from error
        ids = [e.event_id for e in events]
        if ids != sorted(set(ids)) or (ids and ids[0] <= after_event_id):
            raise SourceUnavailable("events out of order")
        return events

    def index_source(self, document_id: str) -> IndexSource | None:
        response = self._post("/internal/documents/index-source", {"document_id": document_id}, ok=(200, 404))
        if response.status_code == 404:
            return None
        try:
            source = IndexSource.model_validate(response.json(), strict=False)
        except (ValueError, ValidationError) as error:
            raise SourceUnavailable("malformed source") from error
        if source.document_id != document_id:
            raise SourceUnavailable("wrong document")
        return source

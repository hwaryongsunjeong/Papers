"""대역 Document가 Outbox에 쌓는 document.document.changed 이벤트.

계약(contracts/specs/events.md)의 봉투와 payload를 그대로 만든다.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from common.contracts import (
    DOCUMENT_CHANGED,
    DOCUMENT_PRODUCER,
    DocumentChange,
    DocumentChanged,
    DocumentChangedEvent,
)
from standins.records import DocumentRecord


@dataclass(frozen=True)
class OutboxRow:
    """대역 outbox 한 행. seq는 로컬 큐가 읽은 위치를 기억하는 데만 쓰는 대역 전용 순번이다."""
    seq: int
    event: DocumentChangedEvent


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def to_utc(value: str) -> str:
    """대역 레코드의 KST 시각을 계약의 UTC 표기로 바꾼다."""
    return datetime.fromisoformat(value).astimezone(timezone.utc).isoformat(timespec="milliseconds").replace(
        "+00:00", "Z")


def change_of(previous: DocumentRecord | None, record: DocumentRecord, deleted: bool = False) -> DocumentChange:
    if deleted:
        return "deleted"
    if previous is None:
        return "created"
    same_body = (previous.title, previous.content) == (record.title, record.content)
    if same_body and previous.status != record.status:
        return "status_changed"
    return "updated"


def document_event(record: DocumentRecord, change: DocumentChange, occurred_at: str | None = None) -> DocumentChangedEvent:
    return DocumentChangedEvent(
        event_id=str(uuid.uuid4()),
        type=DOCUMENT_CHANGED,
        version=1,
        occurred_at=occurred_at or utc_now(),
        producer=DOCUMENT_PRODUCER,
        payload=DocumentChanged(
            document_id=record.document_id,
            version=record.version,
            change=change,
            department_key=record.department,
            kind=record.kind,
            status=record.status,
            deleted=change == "deleted",
        ),
    )

"""Document 변경 이벤트를 Qdrant 청크로 바꾼다.

이벤트는 "문서가 바뀌었다"는 신호로만 쓴다. 인덱서는 항상 문서의 현재 상태를 조회해 색인한다.
그래서 중복·지연·순서 뒤바뀜 이벤트가 인덱스를 되돌리지 못한다.

이벤트 한 건의 처리 순서:
1. rag_inbox: 이미 완료한 이벤트면 건너뛴다(중복 전달).
2. index_state: 마지막 수신 version 이하면 무시한다(R28.3). 아니면 수신 version을 기록하고 pending.
3. Document에서 현재 본문(index-content)을 조회해 Qdrant를 맞추고 index_state를 indexed/removed로 바꾼다.
   본문 해시와 제목이 지금 색인과 같으면 다시 임베딩하지 않고 페이로드만 고친다(인프라 답 7).
4. rag_inbox를 completed로 바꾼다.

실패 처리:
- Document·Qdrant·임베딩 사용 불가: 위치를 옮기지 않고 배치를 멈춘다(다음 폴링에 재시도). 실패 횟수는 세지 않는다.
- 그 외(잘못된 데이터, 너무 긴 문서): rag_inbox에 실패 횟수를 센다. MAX_ATTEMPTS에 닿으면 실패 목록(DLQ)에
  남기고 넘어간다. 로컬 `redrive`가 실패 목록을 재처리한다. 운영 DLQ 재처리는 SQS 전환(6단계)에서 붙인다.
"""

from __future__ import annotations

import hashlib
from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol

from common.contracts import APPROVED_STATUS, DocumentChangedEvent, DocumentListPage, IndexContent
from common.embedding import Embedder, EmbeddingUnavailable
from common.chunking import chunk_text
from indexer.qdrant_index import IndexUnavailable, Point
from indexer.source import QueueMessage, SourceUnavailable

MAX_ATTEMPTS = 3  # DEFAULT: 로컬 대역 DLQ 기준. 운영 SQS는 5회 실패하면 DLQ로 보낸다(인프라 답 2)
BATCH = 100
TRANSIENT = (SourceUnavailable, IndexUnavailable, EmbeddingUnavailable)


class Source(Protocol):
    def events(self, after_position: int, limit: int = BATCH) -> list[QueueMessage]: ...
    def index_content(self, document_id: str) -> IndexContent | None: ...
    def documents(self, cursor: str | None = None, limit: int = 500) -> DocumentListPage: ...


class Index(Protocol):
    def current(self, document_id: str) -> dict | None: ...
    def update_payload(self, document_id: str, fields: dict) -> None: ...
    def replace_document(self, document_id: str, version: int, points: list[Point]) -> None: ...
    def delete_document(self, document_id: str) -> None: ...


@dataclass
class BatchResult:
    indexed: int = 0
    relabeled: int = 0  # 다시 임베딩하지 않고 페이로드만 고쳤다
    deleted: int = 0
    skipped: int = 0
    failed: int = 0
    dead: int = 0
    stopped: bool = False  # 일시적 오류로 배치가 멈췄다

    def __iadd__(self, other: "BatchResult") -> "BatchResult":
        for name in ("indexed", "relabeled", "deleted", "skipped", "failed", "dead"):
            setattr(self, name, getattr(self, name) + getattr(other, name))
        self.stopped = self.stopped or other.stopped
        return self


def chunk_id(document_id: str, number: int) -> str:
    """version을 넣지 않는다. 같은 번호의 청크는 버전이 바뀌어도 같은 point다."""
    return f"{document_id}:{number}"


def text_hash(text: str) -> str:
    """index-content에는 해시가 없어 오목이가 받은 본문으로 계산한다."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def labels(content: IndexContent) -> dict:
    """본문이 같아도 바뀔 수 있는 페이로드 필드."""
    return {"version": content.version, "department": content.department_key,
            "approved": content.status == APPROVED_STATUS, "status": content.status, "kind": content.kind}


class Indexer:
    def __init__(self, source: Source, index: Index, embedder: Embedder, state,
                 chunker: Callable[[str], list[str]] = chunk_text):
        self.source = source
        self.index = index
        self.embedder = embedder
        self.state = state
        self.chunker = chunker
        self.position = 0  # 로컬 대역 큐의 읽기 위치. 재시작하면 처음부터 읽고, rag_inbox가 완료분을 거른다

    # ---- 문서 한 개 -----------------------------------------------------

    def sync(self, document_id: str) -> str:
        """문서 한 개의 청크를 현재 상태로 맞춘다. indexed/relabeled/deleted/skipped 중 하나를 반환한다."""
        current = self.state.document(document_id)
        content = self.source.index_content(document_id)
        if content is None:  # Document에 없는 문서: 남은 청크가 있으면 지운다
            self.index.delete_document(document_id)
            if current:
                self.state.mark_removed(document_id, current.last_received_version)
            return "skipped"
        deleted = content.deleted_at is not None
        indexed = current.last_indexed_version if current else None
        if indexed is not None and content.version <= indexed:
            # Document가 이미 색인한 것보다 새 버전을 주지 않았다. 색인은 그대로 두고 상태만 되돌린다.
            if current.deleted or deleted:
                self.state.mark_removed(document_id, indexed)
            else:
                self.state.mark_indexed(document_id, indexed, content.department_key, content.status)
            return "skipped"
        if deleted:
            self.index.delete_document(document_id)
            self.state.mark_removed(document_id, content.version)
            return "deleted"
        digest = text_hash(content.text)
        existing = self.index.current(document_id)
        if existing and (existing.get("content_hash"), existing.get("title")) == (digest, content.title):
            self.index.update_payload(document_id, labels(content))
            outcome = "relabeled"
        else:
            self.index.replace_document(document_id, content.version, self._points(content, digest))
            outcome = "indexed"
        self.state.mark_indexed(document_id, content.version, content.department_key, content.status)
        return outcome

    def _points(self, content: IndexContent, digest: str) -> list[Point]:
        chunks = self.chunker(content.text)
        if not chunks:
            raise ValueError("Empty document")
        # 제목 단어도 검색에 도움이 되도록 청크마다 제목을 붙여 임베딩한다. 저장하는 본문은 청크뿐이다.
        vectors = self.embedder.embed([f"{content.title}\n{chunk}" for chunk in chunks])
        if len(vectors) != len(chunks):
            raise EmbeddingUnavailable("count mismatch")
        return [
            Point(chunk_id(content.id, n), vector, {
                "document_id": content.id,
                "chunk_id": chunk_id(content.id, n),
                "chunk_no": n,
                "title": content.title,
                "content_hash": digest,
                "text": chunk,
                **labels(content),
            })
            for n, (chunk, vector) in enumerate(zip(chunks, vectors))
        ]

    # ---- 이벤트 처리 -------------------------------------------------------

    def process_event(self, event: DocumentChangedEvent, result: BatchResult, retry_dead: bool = False,
                      use_local_dlq: bool = True) -> str:
        """이벤트 한 건을 처리한다. 'ok' / 'transient' / 'failed' / 'dead' 중 하나를 반환한다.

        SQS 모드(use_local_dlq=False)에서는 로컬 MAX_ATTEMPTS(3)로 메시지를 건너뛰어 ack하지 않고,
        실패 메시지가 SQS maxReceiveCount(5)에 도달해 DLQ로 이동하도록 둔다.
        """
        entry = self.state.inbox(event.event_id)
        if entry and entry.status == "completed":
            result.skipped += 1  # 중복 전달
            return "ok"
        if use_local_dlq and entry and entry.status == "failed" and entry.failure_count >= MAX_ATTEMPTS and not retry_dead:
            result.skipped += 1  # 이미 실패 목록에 있다
            return "ok"
        self.state.inbox_begin(event)
        if not self.state.receive(event.payload):
            self.state.inbox_complete(event.event_id)
            result.skipped += 1  # 오래됐거나 이미 반영한 version
            return "ok"
        try:
            outcome = self.sync(event.payload.document_id)
        except TRANSIENT:
            result.stopped = True
            return "transient"
        except Exception as error:  # 이 문서 하나의 데이터 문제. 본문은 절대 기록하지 않는다
            failures = self.state.inbox_fail(event.event_id, type(error).__name__)
            self.state.mark_failed(event.payload.document_id)
            if not use_local_dlq:
                result.failed += 1
                return "failed"
            if failures < MAX_ATTEMPTS and not retry_dead:
                result.failed += 1
                return "failed"
            result.dead += 1
            return "dead"
        self.state.inbox_complete(event.event_id)
        setattr(result, outcome, getattr(result, outcome) + 1)
        return "ok"

    def _handle(self, message: QueueMessage, result: BatchResult, retry_dead: bool = False) -> bool:
        """이벤트 하나를 처리한다. False는 다시 시도해야 한다는 뜻이다: 위치를 옮기지 않고 멈춘다."""
        status = self.process_event(message.event, result, retry_dead=retry_dead)
        if status == "transient":
            return False
        if status == "failed":
            result.stopped = True
            return False
        return True

    def poll_once(self, limit: int = BATCH, retry_dead: bool = False) -> BatchResult:
        result = BatchResult()
        try:
            messages = self.source.events(self.position, limit)
        except TRANSIENT:
            result.stopped = True
            return result
        for message in messages:
            if not self._handle(message, result, retry_dead):
                break
            self.position = message.position
        return result

    def drain(self, max_batches: int = 1000, retry_dead: bool = False) -> BatchResult:
        """이벤트가 바닥나거나 배치가 오류로 멈출 때까지 읽는다."""
        total = BatchResult()
        for _ in range(max_batches):
            before = self.position
            result = self.poll_once(retry_dead=retry_dead)
            total += result
            if result.stopped or self.position == before:
                break
        return total

    def reindex(self, page_size: int = 500) -> BatchResult:
        """Document 문서 목록을 기준으로 전체를 다시 색인한다(사람이 직접 실행, 인프라 답 11).

        outbox는 지난 이벤트를 모두 남기지 않으므로 재색인에 쓰지 않는다. 목록에서 받은 문서마다
        현재 본문을 조회해 맞춘다. 끝난 뒤 큐에 남은 이벤트는 이미 반영한 version이라 건너뛴다.
        """
        result, cursor = BatchResult(), None
        while True:
            try:
                page = self.source.documents(cursor, page_size)
            except TRANSIENT:
                result.stopped = True
                return result
            for item in page.items:
                try:
                    outcome = self.sync(item.id)
                except TRANSIENT:
                    result.stopped = True
                    return result
                except Exception:  # 이 문서 하나의 데이터 문제. 나머지는 계속 색인한다
                    self.state.mark_failed(item.id)
                    result.failed += 1
                    continue
                setattr(result, outcome, getattr(result, outcome) + 1)
            if page.next_cursor is None:
                return result
            cursor = page.next_cursor

    def redrive(self) -> BatchResult:
        """로컬 실패 목록을 한 번씩 재처리한다. 처음부터 다시 읽고, 완료된 이벤트는 inbox가 거른다.
        또 실패하면 목록에 남는다."""
        self.position = 0
        return self.drain(retry_dead=True)

"""Document 변경 이벤트를 Qdrant 청크로 바꾼다.

이벤트는 "문서가 바뀌었다"는 신호로만 쓴다. 인덱서는 항상 문서의 현재 상태를 조회해 색인한다.
그래서 중복·지연·순서 뒤바뀜 이벤트가 인덱스를 되돌리지 못하고, 이미 색인한 버전 이하는 건너뛴다.

실패 처리:
- Document·Qdrant·임베딩 사용 불가: 읽기 위치를 옮기지 않고 배치를 멈춘다(다음 폴링에 재시도).
- 그 외(잘못된 데이터, 너무 긴 문서): 시도 횟수를 센다. MAX_ATTEMPTS에 닿으면 실패 목록(DLQ)으로
  보내고 읽기 위치를 옮긴다. `redrive`가 실패 목록을 재처리한다.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from typing import Protocol

from common.contracts import APPROVED_STATUS, IndexSource, OutboxEvent
from common.embedding import Embedder, EmbeddingUnavailable
from common.chunking import chunk_text
from indexer.qdrant_index import IndexUnavailable, Point
from indexer.source import SourceUnavailable

MAX_ATTEMPTS = 3  # DEFAULT: DLQ로 보내기 전 SQS maxReceiveCount에 해당
BATCH = 100
TRANSIENT = (SourceUnavailable, IndexUnavailable, EmbeddingUnavailable)


class Source(Protocol):
    def events(self, after_event_id: int, limit: int = BATCH) -> list[OutboxEvent]: ...
    def index_source(self, document_id: str) -> IndexSource | None: ...


class Index(Protocol):
    def replace_document(self, document_id: str, version: int, points: list[Point]) -> None: ...
    def delete_document(self, document_id: str) -> None: ...


@dataclass
class BatchResult:
    indexed: int = 0
    deleted: int = 0
    skipped: int = 0
    failed: int = 0
    dead: int = 0
    stopped: bool = False  # 일시적 오류로 배치가 멈췄다

    def __iadd__(self, other: "BatchResult") -> "BatchResult":
        for name in ("indexed", "deleted", "skipped", "failed", "dead"):
            setattr(self, name, getattr(self, name) + getattr(other, name))
        self.stopped = self.stopped or other.stopped
        return self


def chunk_id(document_id: str, version: int, number: int) -> str:
    return f"{document_id}:v{version}:{number}"


class Indexer:
    def __init__(self, source: Source, index: Index, embedder: Embedder, state):
        self.source = source
        self.index = index
        self.embedder = embedder
        self.state = state

    # ---- 문서 한 개 -----------------------------------------------------

    def sync(self, document_id: str) -> str:
        """문서 한 개의 청크를 현재 상태로 맞춘다. indexed/deleted/skipped 중 하나를 반환한다."""
        current = self.state.get_indexed(document_id)
        source = self.source.index_source(document_id)
        if source is None:  # Document에 처음부터 없던 문서: 남은 청크가 있으면 지운다
            self.index.delete_document(document_id)
            return "skipped"
        if current and source.version <= current.version:
            return "skipped"
        if source.deleted:
            self.index.delete_document(document_id)
            self.state.set_indexed(document_id, source.version, True, 0)
            return "deleted"
        points = self._points(source)
        self.index.replace_document(document_id, source.version, points)
        self.state.set_indexed(document_id, source.version, False, len(points))
        return "indexed"

    def _points(self, source: IndexSource) -> list[Point]:
        if hashlib.sha256(source.content.encode("utf-8")).hexdigest() != source.content_hash:
            raise ValueError("Content hash mismatch")
        chunks = chunk_text(source.content)
        if not chunks:
            raise ValueError("Empty document")
        # 제목 단어도 검색에 도움이 되도록 청크마다 제목을 붙여 임베딩한다. 저장하는 본문은 청크뿐이다.
        vectors = self.embedder.embed([f"{source.title}\n{chunk}" for chunk in chunks])
        if len(vectors) != len(chunks):
            raise EmbeddingUnavailable("count mismatch")
        return [
            Point(chunk_id(source.document_id, source.version, n), vector, {
                "document_id": source.document_id,
                "version": source.version,
                "chunk_id": chunk_id(source.document_id, source.version, n),
                "chunk_no": n,
                "department": source.department,
                "approved": source.status == APPROVED_STATUS,
                "status": source.status,
                "kind": source.kind,
                "title": source.title,
                "content_hash": source.content_hash,
                "text": chunk,
            })
            for n, (chunk, vector) in enumerate(zip(chunks, vectors))
        ]

    # ---- 이벤트 처리 -------------------------------------------------------

    def _handle(self, event: OutboxEvent, result: BatchResult) -> bool:
        """이벤트 하나를 처리한다. False는 일시적 오류라는 뜻이다: 멈추고 나중에 재시도한다."""
        indexed = self.state.get_indexed(event.document_id)
        if indexed and event.version <= indexed.version:
            result.skipped += 1  # 오래됐거나 중복된 이벤트: 조회할 필요 없음
            self.state.clear_failure(event.event_id)
            return True
        try:
            outcome = self.sync(event.document_id)
        except TRANSIENT:
            result.stopped = True
            return False
        except Exception as error:  # 이 문서 하나의 데이터 문제. 본문은 절대 기록하지 않는다
            failure = self.state.record_failure(event, type(error).__name__[:64], MAX_ATTEMPTS)
            if not failure.dead:
                result.failed += 1
                result.stopped = True
                return False
            result.dead += 1
            return True
        self.state.clear_failure(event.event_id)
        setattr(result, outcome, getattr(result, outcome) + 1)
        return True

    def poll_once(self, limit: int = BATCH) -> BatchResult:
        result = BatchResult()
        try:
            events = self.source.events(self.state.get_offset(), limit)
        except TRANSIENT:
            result.stopped = True
            return result
        for event in events:
            if not self._handle(event, result):
                break
            self.state.set_offset(event.event_id)
        return result

    def drain(self, max_batches: int = 1000) -> BatchResult:
        """이벤트가 바닥나거나 배치가 오류로 멈출 때까지 읽는다."""
        total = BatchResult()
        for _ in range(max_batches):
            before = self.state.get_offset()
            result = self.poll_once()
            total += result
            if result.stopped or self.state.get_offset() == before:
                break
        return total

    def redrive(self) -> BatchResult:
        """실패 목록을 한 번씩 재처리한다. 또 실패하면 목록에 남는다."""
        result = BatchResult()
        for failure in self.state.dead_letters():
            try:
                outcome = self.sync(failure.event.document_id)
            except TRANSIENT:
                result.stopped = True
                break
            except Exception as error:
                self.state.record_failure(failure.event, type(error).__name__[:64], 1)
                result.dead += 1
                continue
            self.state.clear_failure(failure.event.event_id)
            setattr(result, outcome, getattr(result, outcome) + 1)
        return result

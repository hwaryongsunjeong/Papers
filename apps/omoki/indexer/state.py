"""rag 스키마의 인덱서 기록(docs/product/db-schema-v8.md "rag 스키마").

- index_state: Document ID당 1행. 마지막 수신·색인 version, 부서, 상태(계약 값), 삭제 여부, 색인 상태.
  dept_key·doc_status는 검색 후보를 거르는 사본이다. 최종 권한은 Document가 판정한다(R28.5).
- rag_inbox: 받은 이벤트 1건당 1행(consumer_name = Omoki_Service). 중복 처리를 막고 실패 횟수를 센다.

임베딩 모델은 바뀌지 않으므로(인프라 답 4) 컬렉션 구분 컬럼을 두지 않는다.
큐 읽기 위치는 여기 두지 않는다. 운영은 SQS가 관리하고, 로컬 대역 큐는 인덱서가 메모리에 둔다.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import datetime, timezone

from common.config import DatabaseSettings
from common.contracts import DocumentChanged, DocumentChangedEvent
from common.db import connect

CONSUMER = "Omoki_Service"

RAG_TABLES = [
    """CREATE TABLE IF NOT EXISTS index_state (
        document_id CHAR(36) NOT NULL PRIMARY KEY,
        last_received_version INT NOT NULL,
        last_indexed_version INT NULL,
        dept_key VARCHAR(20) NOT NULL,
        doc_status VARCHAR(10) NOT NULL,
        deletion_flag TINYINT(1) NOT NULL DEFAULT 0,
        index_status VARCHAR(10) NOT NULL,
        indexed_at DATETIME(3) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        CHECK (index_status IN ('pending','indexed','failed','removed'))
    ) DEFAULT CHARSET=utf8mb4""",
    """CREATE TABLE IF NOT EXISTS rag_inbox (
        event_id CHAR(36) NOT NULL,
        consumer_name VARCHAR(30) NOT NULL,
        event_type VARCHAR(50) NOT NULL,
        source_service VARCHAR(30) NOT NULL,
        status VARCHAR(10) NOT NULL,
        failure_count INT NOT NULL DEFAULT 0,
        last_error_code VARCHAR(50) NULL,
        aggregate_version BIGINT NULL,
        source_updated_at DATETIME(3) NULL,
        received_at DATETIME(3) NOT NULL,
        processed_at DATETIME(3) NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (event_id, consumer_name),
        CHECK (status IN ('processing','completed','failed'))
    ) DEFAULT CHARSET=utf8mb4""",
]

# 이전 로컬 인덱서가 만든 테이블. 스키마에 없으므로 migrate가 지운다(로컬 기록일 뿐, 재색인으로 복구된다).
LEGACY_TABLES = ("index_offsets", "index_failures")

# 스키마 문서가 doc_status를 VARCHAR(4)로 두던 때 로컬 인덱서가 저장한 한글 값. migrate가 계약 값으로 바꾼다.
LEGACY_DOC_STATUS = {"작성": "draft", "검토": "review", "확정": "confirmed", "반려": "rejected"}


def _utc_naive(value: str | None) -> datetime | None:
    """계약의 UTC 문자열을 DATETIME(3)에 넣을 오프셋 없는 UTC 시각으로 바꾼다."""
    if value is None:
        return None
    return datetime.fromisoformat(value).astimezone(timezone.utc).replace(tzinfo=None)


@dataclass(frozen=True)
class DocState:
    """index_state 한 행. status는 계약 값으로 다룬다."""
    document_id: str
    last_received_version: int
    last_indexed_version: int | None
    department: str
    status: str
    deleted: bool
    index_status: str


@dataclass(frozen=True)
class InboxEntry:
    """rag_inbox 한 행."""
    event_id: str
    event_type: str
    source_service: str
    status: str
    failure_count: int
    last_error_code: str | None
    aggregate_version: int | None


def accepts(current: DocState | None, version: int) -> bool:
    """R28.3: 마지막 수신 version 이하는 무시한다.

    같은 version은 아직 색인이 끝나지 않았을 때(pending·failed)만 다시 받는다. 처리 도중 실패한
    이벤트가 재전달됐을 때 자기 자신 때문에 무시되지 않게 하기 위해서다.
    """
    if current is None or version > current.last_received_version:
        return True
    return version == current.last_received_version and current.index_status in ("pending", "failed")


class MemoryState:
    """테스트용. MysqlState와 같은 규칙으로 동작한다."""

    def __init__(self):
        self.documents: dict[str, DocState] = {}
        self.entries: dict[str, InboxEntry] = {}

    # ---- index_state ---------------------------------------------------

    def document(self, document_id: str) -> DocState | None:
        return self.documents.get(document_id)

    def receive(self, payload: DocumentChanged) -> bool:
        current = self.documents.get(payload.document_id)
        if not accepts(current, payload.version):
            return False
        self.documents[payload.document_id] = DocState(
            payload.document_id, payload.version, current.last_indexed_version if current else None,
            payload.department_key, payload.status, current.deleted if current else False, "pending")
        return True

    def mark_indexed(self, document_id: str, version: int, department: str, status: str) -> None:
        current = self.documents.get(document_id)
        received = max(version, current.last_received_version) if current else version
        self.documents[document_id] = DocState(document_id, received, version, department, status, False, "indexed")

    def mark_removed(self, document_id: str, version: int) -> None:
        current = self.documents[document_id]
        self.documents[document_id] = replace(
            current, last_received_version=max(version, current.last_received_version),
            last_indexed_version=version, deleted=True, index_status="removed")

    def mark_failed(self, document_id: str) -> None:
        if document_id in self.documents:
            self.documents[document_id] = replace(self.documents[document_id], index_status="failed")

    # ---- rag_inbox -----------------------------------------------------

    def inbox(self, event_id: str) -> InboxEntry | None:
        return self.entries.get(event_id)

    def inbox_begin(self, event: DocumentChangedEvent) -> None:
        current = self.entries.get(event.event_id)
        if current:
            self.entries[event.event_id] = replace(current, status="processing")
        else:
            self.entries[event.event_id] = InboxEntry(event.event_id, event.type, event.producer, "processing", 0,
                                                      None, event.payload.version)

    def inbox_complete(self, event_id: str) -> None:
        self.entries[event_id] = replace(self.entries[event_id], status="completed")

    def inbox_fail(self, event_id: str, error_code: str) -> int:
        current = self.entries[event_id]
        self.entries[event_id] = replace(current, status="failed", failure_count=current.failure_count + 1,
                                         last_error_code=error_code[:50])
        return current.failure_count + 1

    def dead_letters(self, max_attempts: int) -> list[InboxEntry]:
        return [e for e in self.entries.values() if e.status == "failed" and e.failure_count >= max_attempts]

    def reset(self) -> None:
        self.__init__()


@dataclass
class MysqlState:
    database: DatabaseSettings

    def _run(self, sql: str, args=(), fetch: bool = False):
        with connect(self.database, "rag") as connection, connection.cursor() as cursor:
            cursor.execute(sql, args)
            rows = cursor.fetchall() if fetch else None
            connection.commit()
            return rows

    def migrate(self) -> list[str]:
        """rag 테이블을 만든다. 이전 로컬 인덱서의 테이블이 있으면 지운다. 한 일을 돌려준다."""
        done = []
        for table in LEGACY_TABLES:
            if self._exists(table):
                self._run(f"DROP TABLE {table}")
                done.append(f"dropped {table}")
        if self._exists("index_state") and self._has_column("index_state", "collection"):
            self._run("DROP TABLE index_state")  # 이전 로컬 형식(collection, version, deleted, chunks)
            done.append("dropped old index_state")
        for statement in RAG_TABLES:
            self._run(statement)
        if self._column_length("index_state", "doc_status") < 10:  # 한글 VARCHAR(4) 형식
            self._run("ALTER TABLE index_state MODIFY doc_status VARCHAR(10) NOT NULL")
            for old, new in LEGACY_DOC_STATUS.items():
                self._run("UPDATE index_state SET doc_status=%s WHERE doc_status=%s", (new, old))
            done.append("doc_status -> contract values")
        done.append("rag tables ready")
        return done

    def _exists(self, table: str) -> bool:
        return bool(self._run("SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() "
                              "AND table_name=%s", (table,), True))

    def _column_length(self, table: str, column: str) -> int:
        rows = self._run("SELECT character_maximum_length AS n FROM information_schema.columns "
                         "WHERE table_schema=DATABASE() AND table_name=%s AND column_name=%s", (table, column), True)
        return int(rows[0]["n"]) if rows else 0

    def _has_column(self, table: str, column: str) -> bool:
        return bool(self._run("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() "
                              "AND table_name=%s AND column_name=%s", (table, column), True))

    # ---- index_state ---------------------------------------------------

    def document(self, document_id: str) -> DocState | None:
        rows = self._run("SELECT * FROM index_state WHERE document_id=%s", (document_id,), True)
        if not rows:
            return None
        r = rows[0]
        return DocState(r["document_id"], r["last_received_version"], r["last_indexed_version"], r["dept_key"],
                        r["doc_status"], bool(r["deletion_flag"]), r["index_status"])

    def receive(self, payload: DocumentChanged) -> bool:
        with connect(self.database, "rag") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT * FROM index_state WHERE document_id=%s FOR UPDATE", (payload.document_id,))
            row = cursor.fetchone()
            current = None if row is None else DocState(
                row["document_id"], row["last_received_version"], row["last_indexed_version"], row["dept_key"],
                row["doc_status"], bool(row["deletion_flag"]), row["index_status"])
            if not accepts(current, payload.version):
                connection.rollback()
                return False
            cursor.execute(
                "INSERT INTO index_state (document_id, last_received_version, dept_key, doc_status, index_status) "
                "VALUES (%s,%s,%s,%s,'pending') ON DUPLICATE KEY UPDATE last_received_version=VALUES("
                "last_received_version), dept_key=VALUES(dept_key), doc_status=VALUES(doc_status), "
                "index_status='pending'",
                (payload.document_id, payload.version, payload.department_key, payload.status))
            connection.commit()
            return True

    def mark_indexed(self, document_id: str, version: int, department: str, status: str) -> None:
        self._run(
            "INSERT INTO index_state (document_id, last_received_version, last_indexed_version, dept_key, doc_status, "
            "deletion_flag, index_status, indexed_at) VALUES (%s,%s,%s,%s,%s,0,'indexed',UTC_TIMESTAMP(3)) "
            "ON DUPLICATE KEY UPDATE last_received_version=GREATEST(last_received_version, VALUES("
            "last_received_version)), last_indexed_version=VALUES(last_indexed_version), dept_key=VALUES(dept_key), "
            "doc_status=VALUES(doc_status), deletion_flag=0, index_status='indexed', indexed_at=UTC_TIMESTAMP(3)",
            (document_id, version, version, department, status))

    def mark_removed(self, document_id: str, version: int) -> None:
        self._run("UPDATE index_state SET last_received_version=GREATEST(last_received_version, %s), "
                  "last_indexed_version=%s, deletion_flag=1, index_status='removed', indexed_at=UTC_TIMESTAMP(3) "
                  "WHERE document_id=%s", (version, version, document_id))

    def mark_failed(self, document_id: str) -> None:
        self._run("UPDATE index_state SET index_status='failed' WHERE document_id=%s", (document_id,))

    # ---- rag_inbox -----------------------------------------------------

    def inbox(self, event_id: str) -> InboxEntry | None:
        rows = self._run("SELECT * FROM rag_inbox WHERE event_id=%s AND consumer_name=%s",
                         (event_id, CONSUMER), True)
        return _entry(rows[0]) if rows else None

    def inbox_begin(self, event: DocumentChangedEvent) -> None:
        self._run(
            "INSERT INTO rag_inbox (event_id, consumer_name, event_type, source_service, status, aggregate_version, "
            "source_updated_at, received_at) VALUES (%s,%s,%s,%s,'processing',%s,%s,UTC_TIMESTAMP(3)) "
            "ON DUPLICATE KEY UPDATE status='processing'",
            (event.event_id, CONSUMER, event.type, event.producer, event.payload.version,
             _utc_naive(event.occurred_at)))

    def inbox_complete(self, event_id: str) -> None:
        self._run("UPDATE rag_inbox SET status='completed', processed_at=UTC_TIMESTAMP(3) "
                  "WHERE event_id=%s AND consumer_name=%s", (event_id, CONSUMER))

    def inbox_fail(self, event_id: str, error_code: str) -> int:
        self._run("UPDATE rag_inbox SET status='failed', failure_count=failure_count+1, last_error_code=%s, "
                  "processed_at=UTC_TIMESTAMP(3) WHERE event_id=%s AND consumer_name=%s",
                  (error_code[:50], event_id, CONSUMER))
        return self.inbox(event_id).failure_count

    def dead_letters(self, max_attempts: int) -> list[InboxEntry]:
        rows = self._run("SELECT * FROM rag_inbox WHERE consumer_name=%s AND status='failed' AND failure_count>=%s "
                         "ORDER BY received_at", (CONSUMER, max_attempts), True)
        return [_entry(r) for r in rows]

    def counts(self) -> dict[str, int]:
        rows = self._run("SELECT index_status, COUNT(*) AS n FROM index_state GROUP BY index_status", (), True)
        return {r["index_status"]: r["n"] for r in rows}

    def reset(self) -> None:
        """재색인 전에 비운다. 운영에서는 사람이 직접 실행한다(인프라 답 11)."""
        self._run("DELETE FROM index_state")
        self._run("DELETE FROM rag_inbox WHERE consumer_name=%s", (CONSUMER,))


def _entry(row) -> InboxEntry:
    return InboxEntry(row["event_id"], row["event_type"], row["source_service"], row["status"],
                      row["failure_count"], row["last_error_code"], row["aggregate_version"])

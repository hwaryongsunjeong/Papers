"""rag 스키마에 두는 인덱서 기록: 읽기 위치, 문서별 마지막 색인 버전, 실패 이벤트(로컬 DLQ 대역).
모두 컬렉션별로 저장하므로 새 임베딩 모델은 자기 컬렉션에서 처음부터 시작한다.
"""

from __future__ import annotations

from dataclasses import dataclass

from common.config import DatabaseSettings
from common.contracts import OutboxEvent
from common.db import connect

RAG_TABLES = [
    """CREATE TABLE IF NOT EXISTS index_offsets (
        collection VARCHAR(120) PRIMARY KEY,
        last_event_id BIGINT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS index_state (
        collection VARCHAR(120) NOT NULL,
        document_id VARCHAR(80) NOT NULL,
        version INT NOT NULL,
        deleted BOOLEAN NOT NULL,
        chunks INT NOT NULL,
        indexed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (collection, document_id))""",
    """CREATE TABLE IF NOT EXISTS index_failures (
        collection VARCHAR(120) NOT NULL,
        event_id BIGINT NOT NULL,
        document_id VARCHAR(80) NOT NULL,
        version INT NOT NULL,
        event_type VARCHAR(20) NOT NULL,
        attempts INT NOT NULL,
        error_code VARCHAR(64) NOT NULL,
        dead BOOLEAN NOT NULL,
        updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (collection, event_id))""",
]


@dataclass(frozen=True)
class Indexed:
    version: int
    deleted: bool


@dataclass(frozen=True)
class Failure:
    event: OutboxEvent
    attempts: int
    error_code: str
    dead: bool


class MemoryState:
    def __init__(self):
        self.offset = 0
        self.indexed: dict[str, Indexed] = {}
        self.failures: dict[int, Failure] = {}

    def get_offset(self) -> int:
        return self.offset

    def set_offset(self, event_id: int) -> None:
        self.offset = event_id

    def get_indexed(self, document_id: str) -> Indexed | None:
        return self.indexed.get(document_id)

    def set_indexed(self, document_id: str, version: int, deleted: bool, chunks: int) -> None:
        self.indexed[document_id] = Indexed(version, deleted)

    def record_failure(self, event: OutboxEvent, error_code: str, max_attempts: int) -> Failure:
        previous = self.failures.get(event.event_id)
        attempts = (previous.attempts if previous else 0) + 1
        failure = Failure(event, attempts, error_code, attempts >= max_attempts)
        self.failures[event.event_id] = failure
        return failure

    def clear_failure(self, event_id: int) -> None:
        self.failures.pop(event_id, None)

    def dead_letters(self) -> list[Failure]:
        return sorted((f for f in self.failures.values() if f.dead), key=lambda f: f.event.event_id)

    def reset(self) -> None:
        self.__init__()


@dataclass
class MysqlState:
    database: DatabaseSettings
    collection: str

    def _run(self, sql: str, args=(), fetch: bool = False):
        with connect(self.database, "rag") as connection, connection.cursor() as cursor:
            cursor.execute(sql, args)
            rows = cursor.fetchall() if fetch else None
            connection.commit()
            return rows

    def create_tables(self) -> None:
        for statement in RAG_TABLES:
            self._run(statement)

    def get_offset(self) -> int:
        rows = self._run("SELECT last_event_id FROM index_offsets WHERE collection=%s", (self.collection,), True)
        return rows[0]["last_event_id"] if rows else 0

    def set_offset(self, event_id: int) -> None:
        self._run("INSERT INTO index_offsets (collection, last_event_id) VALUES (%s,%s) "
                  "ON DUPLICATE KEY UPDATE last_event_id=VALUES(last_event_id)", (self.collection, event_id))

    def get_indexed(self, document_id: str) -> Indexed | None:
        rows = self._run("SELECT version, deleted FROM index_state WHERE collection=%s AND document_id=%s",
                         (self.collection, document_id), True)
        return Indexed(rows[0]["version"], bool(rows[0]["deleted"])) if rows else None

    def set_indexed(self, document_id: str, version: int, deleted: bool, chunks: int) -> None:
        self._run("INSERT INTO index_state (collection, document_id, version, deleted, chunks) VALUES (%s,%s,%s,%s,%s) "
                  "ON DUPLICATE KEY UPDATE version=VALUES(version), deleted=VALUES(deleted), chunks=VALUES(chunks)",
                  (self.collection, document_id, version, deleted, chunks))

    def record_failure(self, event: OutboxEvent, error_code: str, max_attempts: int) -> Failure:
        self._run("INSERT INTO index_failures (collection, event_id, document_id, version, event_type, attempts, "
                  "error_code, dead) VALUES (%s,%s,%s,%s,%s,1,%s,%s) ON DUPLICATE KEY UPDATE "
                  "attempts=attempts+1, error_code=VALUES(error_code), dead=(attempts>=%s)",
                  (self.collection, event.event_id, event.document_id, event.version, event.event_type,
                   error_code, max_attempts <= 1, max_attempts))
        row = self._run("SELECT attempts, dead FROM index_failures WHERE collection=%s AND event_id=%s",
                        (self.collection, event.event_id), True)[0]
        return Failure(event, row["attempts"], error_code, bool(row["dead"]))

    def clear_failure(self, event_id: int) -> None:
        self._run("DELETE FROM index_failures WHERE collection=%s AND event_id=%s", (self.collection, event_id))

    def dead_letters(self) -> list[Failure]:
        rows = self._run("SELECT event_id, document_id, version, event_type, attempts, error_code FROM index_failures "
                         "WHERE collection=%s AND dead ORDER BY event_id", (self.collection,), True)
        return [Failure(OutboxEvent(event_id=r["event_id"], document_id=r["document_id"], version=r["version"],
                                    event_type=r["event_type"]), r["attempts"], r["error_code"], True) for r in rows]

    def reset(self) -> None:
        for table in ("index_offsets", "index_state", "index_failures"):
            self._run(f"DELETE FROM {table} WHERE collection=%s", (self.collection,))

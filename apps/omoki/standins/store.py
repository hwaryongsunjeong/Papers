"""대역 저장소: MySQL(서비스마다 자기 스키마·계정)과 메모리(테스트용).

운영 Document 서비스처럼 문서 변경과 Outbox 이벤트를 한 트랜잭션에 기록한다.
Outbox에는 계약의 document.document.changed 봉투를 그대로 쌓는다.
삭제된 문서는 tombstone으로 남겨 버전이 계속 올라가게 한다(soft delete, deleted_at).
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Iterable
from dataclasses import dataclass

from common.config import DatabaseSettings
from common.contracts import DocumentChangedEvent, UserFacts
from common.db import connect
from standins.events import OutboxRow, change_of, document_event, utc_now
from standins.records import DocumentRecord


def content_hash(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class StoredDocument:
    record: DocumentRecord
    deleted: bool = False
    deleted_at: str | None = None  # UTC, 삭제된 문서만

    @property
    def content_hash(self) -> str:
        return content_hash(self.record.content)


# ---- 메모리 -----------------------------------------------------------------

class MemoryUserRepo:
    def __init__(self, users: Iterable[UserFacts]):
        self.users = {u.user_id: u for u in users}

    def get(self, user_id: str) -> UserFacts | None:
        return self.users.get(user_id)

    def get_many(self, user_ids: Iterable[str]) -> list[UserFacts]:
        return [self.users[i] for i in dict.fromkeys(user_ids) if i in self.users]


class MemoryDocumentRepo:
    def __init__(self, records: Iterable[DocumentRecord] = ()):
        self.rows: dict[str, StoredDocument] = {}
        self.outbox: list[OutboxRow] = []
        for record in records:
            self.save(record)

    def get_any(self, document_id: str) -> StoredDocument | None:
        return self.rows.get(document_id)

    def get_many(self, document_ids: Iterable[str]) -> list[DocumentRecord]:
        return [row.record for i in document_ids if (row := self.rows.get(i)) and not row.deleted]

    def list_active(self) -> list[DocumentRecord]:
        return [row.record for row in self.rows.values() if not row.deleted]

    def list_all(self) -> list[StoredDocument]:
        return list(self.rows.values())

    def save(self, record: DocumentRecord) -> None:
        current = self.rows.get(record.document_id)
        if current and record.version <= current.record.version:
            raise ValueError("Version must increase")
        previous = current.record if current and not current.deleted else None
        self.rows[record.document_id] = StoredDocument(record)
        self._event(record, change_of(previous, record))

    def delete(self, document_id: str) -> int:
        current = self.rows.get(document_id)
        if current is None or current.deleted:
            raise KeyError(document_id)
        version = current.record.version + 1
        record = current.record.model_copy(update={"version": version})
        self.rows[document_id] = StoredDocument(record, deleted=True, deleted_at=utc_now())
        self._event(record, "deleted")
        return version

    def pending_events(self, after_seq: int, limit: int = 100) -> list[OutboxRow]:
        return [row for row in self.outbox if row.seq > after_seq][:limit]

    def _event(self, record: DocumentRecord, change: str) -> None:
        self.outbox.append(OutboxRow(len(self.outbox) + 1, document_event(record, change)))


# ---- MySQL ----------------------------------------------------------------

IDENTITY_TABLES = [
    """CREATE TABLE IF NOT EXISTS users (
        user_id VARCHAR(80) PRIMARY KEY,
        name VARCHAR(80) NOT NULL,
        role VARCHAR(10) NOT NULL,
        department VARCHAR(20) NULL,
        active BOOLEAN NOT NULL)""",
]

DOCUMENT_TABLES = [
    """CREATE TABLE IF NOT EXISTS documents (
        document_id VARCHAR(80) PRIMARY KEY,
        department VARCHAR(20) NOT NULL,
        kind VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL,
        title VARCHAR(200) NOT NULL,
        author_id VARCHAR(80) NOT NULL,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        version INT NOT NULL,
        content MEDIUMTEXT NOT NULL,
        content_hash CHAR(64) NOT NULL,
        deleted BOOLEAN NOT NULL DEFAULT FALSE,
        deleted_at VARCHAR(40) NULL)""",
    # 스키마 v8 document_outbox를 흉내 낸 대역 테이블. seq는 로컬 큐의 읽기 위치용(대역 전용),
    # message는 계약 봉투 전체다. 발행 상태 컬럼은 SNS가 없으므로 두지 않는다.
    """CREATE TABLE IF NOT EXISTS document_outbox (
        seq BIGINT AUTO_INCREMENT PRIMARY KEY,
        event_id CHAR(36) NOT NULL UNIQUE,
        event_type VARCHAR(50) NOT NULL,
        aggregate_id VARCHAR(80) NOT NULL,
        aggregate_version BIGINT NOT NULL,
        message JSON NOT NULL,
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3))""",
]

# 이전 대역 DB에 없는 컬럼을 더한다. 옛 outbox 테이블은 더 쓰지 않는다.
DOCUMENT_UPGRADES = [("documents", "deleted_at", "ALTER TABLE documents ADD COLUMN deleted_at VARCHAR(40) NULL")]

# 계약 값으로 바꾸기 전의 로컬 대역 상태 값. 남아 있으면 행을 읽을 때 검증에 걸리므로 시드 전에 바꾼다.
# 반려(rejected)는 예전 값에 없었다. 픽스처의 반려 문서는 시드가 새 버전으로 맞춘다.
LEGACY_STATUS = {"writing": "draft", "written": "draft", "review_waiting": "review",
                 "reviewing": "review", "approved": "confirmed"}


def create_tables(database: DatabaseSettings) -> None:
    for schema, statements in (("identity", IDENTITY_TABLES), ("document", DOCUMENT_TABLES)):
        with connect(database, schema) as connection, connection.cursor() as cursor:
            for statement in statements:
                cursor.execute(statement)
            if schema == "document":
                for table, column, statement in DOCUMENT_UPGRADES:
                    cursor.execute("SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() "
                                   "AND table_name=%s AND column_name=%s", (table, column))
                    if cursor.fetchone() is None:
                        cursor.execute(statement)
                for old, new in LEGACY_STATUS.items():
                    cursor.execute("UPDATE documents SET status=%s WHERE status=%s", (new, old))
            connection.commit()


class MysqlUserRepo:
    def __init__(self, database: DatabaseSettings):
        self.database = database

    def _rows(self, sql: str, args) -> list[UserFacts]:
        with connect(self.database, "identity") as connection, connection.cursor() as cursor:
            cursor.execute(sql, args)
            return [UserFacts(user_id=r["user_id"], name=r["name"], role=r["role"],
                              department=r["department"], active=bool(r["active"])) for r in cursor.fetchall()]

    def get(self, user_id: str) -> UserFacts | None:
        rows = self._rows("SELECT * FROM users WHERE user_id=%s", (user_id,))
        return rows[0] if rows else None

    def get_many(self, user_ids: Iterable[str]) -> list[UserFacts]:
        ids = list(dict.fromkeys(user_ids))
        if not ids:
            return []
        return self._rows(f"SELECT * FROM users WHERE user_id IN ({','.join(['%s'] * len(ids))})", ids)

    def replace_all(self, users: Iterable[UserFacts]) -> None:
        with connect(self.database, "identity") as connection, connection.cursor() as cursor:
            cursor.execute("DELETE FROM users")
            for u in users:
                cursor.execute("INSERT INTO users VALUES (%s,%s,%s,%s,%s)",
                               (u.user_id, u.name, u.role, u.department, u.active))
            connection.commit()


def _record(row: dict) -> DocumentRecord:
    return DocumentRecord(**{k: row[k] for k in ("document_id", "department", "kind", "status", "title",
                                                 "author_id", "created_at", "updated_at", "version", "content")})


class MysqlDocumentRepo:
    def __init__(self, database: DatabaseSettings):
        self.database = database

    def _select(self, where: str, args) -> list[dict]:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute(f"SELECT * FROM documents WHERE {where}", args)
            return cursor.fetchall()

    def get_any(self, document_id: str) -> StoredDocument | None:
        rows = self._select("document_id=%s", (document_id,))
        return StoredDocument(_record(rows[0]), bool(rows[0]["deleted"]), rows[0]["deleted_at"]) if rows else None

    def get_many(self, document_ids: Iterable[str]) -> list[DocumentRecord]:
        ids = list(dict.fromkeys(document_ids))
        if not ids:
            return []
        return [_record(r) for r in self._select(f"deleted=FALSE AND document_id IN ({','.join(['%s'] * len(ids))})", ids)]

    def list_active(self) -> list[DocumentRecord]:
        return [_record(r) for r in self._select("deleted=FALSE", ())]

    def list_all(self) -> list[StoredDocument]:
        return [StoredDocument(_record(r), bool(r["deleted"]), r["deleted_at"]) for r in self._select("TRUE", ())]

    def save(self, record: DocumentRecord) -> None:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT * FROM documents WHERE document_id=%s FOR UPDATE", (record.document_id,))
            current = cursor.fetchone()
            if current and record.version <= current["version"]:
                connection.rollback()
                raise ValueError("Version must increase")
            previous = _record(current) if current and not current["deleted"] else None
            cursor.execute(
                "REPLACE INTO documents (document_id, department, kind, status, title, author_id, created_at, "
                "updated_at, version, content, content_hash, deleted, deleted_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,FALSE,NULL)",
                (record.document_id, record.department, record.kind, record.status, record.title, record.author_id,
                 record.created_at, record.updated_at, record.version, record.content, content_hash(record.content)))
            _insert_event(cursor, document_event(record, change_of(previous, record)))
            connection.commit()

    def delete(self, document_id: str) -> int:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT * FROM documents WHERE document_id=%s FOR UPDATE", (document_id,))
            current = cursor.fetchone()
            if current is None or current["deleted"]:
                connection.rollback()
                raise KeyError(document_id)
            version = current["version"] + 1
            cursor.execute("UPDATE documents SET deleted=TRUE, deleted_at=%s, version=%s WHERE document_id=%s",
                           (utc_now(), version, document_id))
            record = _record(current).model_copy(update={"version": version})
            _insert_event(cursor, document_event(record, "deleted"))
            connection.commit()
            return version

    def pending_events(self, after_seq: int, limit: int = 100) -> list[OutboxRow]:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT seq, message FROM document_outbox WHERE seq > %s ORDER BY seq LIMIT %s",
                           (after_seq, limit))
            return [OutboxRow(row["seq"], DocumentChangedEvent.model_validate(json.loads(row["message"])))
                    for row in cursor.fetchall()]


def _insert_event(cursor, event: DocumentChangedEvent) -> None:
    cursor.execute("INSERT INTO document_outbox (event_id, event_type, aggregate_id, aggregate_version, message) "
                   "VALUES (%s,%s,%s,%s,%s)",
                   (event.event_id, event.type, event.payload.document_id, event.payload.version,
                    json.dumps(event.model_dump(by_alias=True), ensure_ascii=False)))

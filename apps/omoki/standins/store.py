"""대역 저장소: MySQL(서비스마다 자기 스키마·계정)과 메모리(테스트용).

운영 Document 서비스처럼 문서 변경과 Outbox 이벤트를 한 트랜잭션에 기록한다.
삭제된 문서는 tombstone으로 남겨 버전이 계속 올라가게 한다.
"""

from __future__ import annotations

import hashlib
from collections.abc import Iterable
from dataclasses import dataclass

from common.config import DatabaseSettings
from common.contracts import OutboxEvent, UserFacts
from common.db import connect
from standins.records import DocumentRecord


def content_hash(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class StoredDocument:
    record: DocumentRecord
    deleted: bool = False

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
        self.outbox: list[OutboxEvent] = []
        for record in records:
            self.save(record)

    def get_any(self, document_id: str) -> StoredDocument | None:
        return self.rows.get(document_id)

    def get_many(self, document_ids: Iterable[str]) -> list[DocumentRecord]:
        return [row.record for i in document_ids if (row := self.rows.get(i)) and not row.deleted]

    def list_active(self) -> list[DocumentRecord]:
        return [row.record for row in self.rows.values() if not row.deleted]

    def save(self, record: DocumentRecord) -> None:
        current = self.rows.get(record.document_id)
        if current and record.version <= current.record.version:
            raise ValueError("Version must increase")
        self.rows[record.document_id] = StoredDocument(record)
        self._event(record.document_id, record.version, "upserted")

    def delete(self, document_id: str) -> int:
        current = self.rows.get(document_id)
        if current is None or current.deleted:
            raise KeyError(document_id)
        version = current.record.version + 1
        self.rows[document_id] = StoredDocument(current.record.model_copy(update={"version": version}), deleted=True)
        self._event(document_id, version, "deleted")
        return version

    def pending_events(self, after_event_id: int, limit: int = 100) -> list[OutboxEvent]:
        return [e for e in self.outbox if e.event_id > after_event_id][:limit]

    def _event(self, document_id: str, version: int, event_type: str) -> None:
        self.outbox.append(OutboxEvent(event_id=len(self.outbox) + 1, document_id=document_id,
                                       version=version, event_type=event_type))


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
        deleted BOOLEAN NOT NULL DEFAULT FALSE)""",
    """CREATE TABLE IF NOT EXISTS outbox (
        event_id BIGINT AUTO_INCREMENT PRIMARY KEY,
        document_id VARCHAR(80) NOT NULL,
        version INT NOT NULL,
        event_type VARCHAR(20) NOT NULL,
        occurred_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6))""",
]


def create_tables(database: DatabaseSettings) -> None:
    for schema, statements in (("identity", IDENTITY_TABLES), ("document", DOCUMENT_TABLES)):
        with connect(database, schema) as connection, connection.cursor() as cursor:
            for statement in statements:
                cursor.execute(statement)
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
        return StoredDocument(_record(rows[0]), bool(rows[0]["deleted"])) if rows else None

    def get_many(self, document_ids: Iterable[str]) -> list[DocumentRecord]:
        ids = list(dict.fromkeys(document_ids))
        if not ids:
            return []
        return [_record(r) for r in self._select(f"deleted=FALSE AND document_id IN ({','.join(['%s'] * len(ids))})", ids)]

    def list_active(self) -> list[DocumentRecord]:
        return [_record(r) for r in self._select("deleted=FALSE", ())]

    def save(self, record: DocumentRecord) -> None:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT version FROM documents WHERE document_id=%s FOR UPDATE", (record.document_id,))
            current = cursor.fetchone()
            if current and record.version <= current["version"]:
                connection.rollback()
                raise ValueError("Version must increase")
            cursor.execute(
                "REPLACE INTO documents VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,FALSE)",
                (record.document_id, record.department, record.kind, record.status, record.title, record.author_id,
                 record.created_at, record.updated_at, record.version, record.content, content_hash(record.content)))
            cursor.execute("INSERT INTO outbox (document_id, version, event_type) VALUES (%s,%s,'upserted')",
                           (record.document_id, record.version))
            connection.commit()

    def delete(self, document_id: str) -> int:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT version, deleted FROM documents WHERE document_id=%s FOR UPDATE", (document_id,))
            current = cursor.fetchone()
            if current is None or current["deleted"]:
                connection.rollback()
                raise KeyError(document_id)
            version = current["version"] + 1
            cursor.execute("UPDATE documents SET deleted=TRUE, version=%s WHERE document_id=%s", (version, document_id))
            cursor.execute("INSERT INTO outbox (document_id, version, event_type) VALUES (%s,%s,'deleted')",
                           (document_id, version))
            connection.commit()
            return version

    def pending_events(self, after_event_id: int, limit: int = 100) -> list[OutboxEvent]:
        with connect(self.database, "document") as connection, connection.cursor() as cursor:
            cursor.execute("SELECT event_id, document_id, version, event_type FROM outbox "
                           "WHERE event_id > %s ORDER BY event_id LIMIT %s", (after_event_id, limit))
            return [OutboxEvent(**row) for row in cursor.fetchall()]

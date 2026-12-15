"""로컬 Identity·Document 대역이 가진 레코드.

실제 Identity·Document 서비스가 소유하는 데이터를 대신한다. 오목이 코드는 이 패키지를
직접 import하지 않고, 실제 서비스처럼 HTTP로만 대역에 접근한다.
"""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Annotated

from pydantic import Field, StringConstraints, model_validator

from common.contracts import (
    APPROVED_STATUS,
    Contract,
    Department,
    DocumentKind,
    DocumentStatus,
    Id,
    Title,
    UserFacts,
)

FIXTURE_DIR = Path(__file__).resolve().parent / "fixtures"

# 정형 문서는 한 부서의 기능이 만들고, 만들어지는 즉시 승인된다.
STRUCTURED_KIND_DEPARTMENT: dict[str, str] = {
    "lms_summary": "service",
    "lms_parent": "service",
    "lms_course": "service",
    "lab_report": "lab",
}


class DocumentRecord(Contract):
    document_id: Id
    department: Department
    kind: DocumentKind
    status: DocumentStatus
    title: Title
    author_id: Id
    created_at: str
    updated_at: str
    version: int = Field(ge=1)
    content: Annotated[str, StringConstraints(min_length=1)]

    @model_validator(mode="after")
    def rules(self):
        if self.kind != "general":
            if self.status != APPROVED_STATUS:
                raise ValueError(f"{self.document_id}: structured documents are approved on creation")
            if STRUCTURED_KIND_DEPARTMENT[self.kind] != self.department:
                raise ValueError(f"{self.document_id}: {self.kind} belongs to {STRUCTURED_KIND_DEPARTMENT[self.kind]}")
        created, updated = datetime.fromisoformat(self.created_at), datetime.fromisoformat(self.updated_at)
        if created.tzinfo is None or updated.tzinfo is None:
            raise ValueError(f"{self.document_id}: timestamps need a timezone")
        if updated < created:
            raise ValueError(f"{self.document_id}: updated_at before created_at")
        return self


class FixtureSet(Contract):
    users: list[UserFacts]
    documents: list[DocumentRecord]

    @model_validator(mode="after")
    def references(self):
        users = {user.user_id: user for user in self.users}
        if len(users) != len(self.users):
            raise ValueError("Duplicate user IDs")
        if len({doc.document_id for doc in self.documents}) != len(self.documents):
            raise ValueError("Duplicate document IDs")
        if sum(user.role == "ADMIN" for user in self.users) != 1:
            raise ValueError("Exactly one ADMIN")
        for doc in self.documents:
            author = users.get(doc.author_id)
            if author is None:
                raise ValueError(f"{doc.document_id}: unknown author")
            if author.role == "ADMIN":
                raise ValueError(f"{doc.document_id}: ADMIN does not write documents")
            if author.department != doc.department:
                raise ValueError(f"{doc.document_id}: author is in another department")
        return self


def load_fixtures(directory: Path = FIXTURE_DIR) -> FixtureSet:
    data = {name: json.loads((directory / f"{name}.json").read_text(encoding="utf-8"))
            for name in ("users", "documents")}
    return FixtureSet.model_validate(data, strict=False)

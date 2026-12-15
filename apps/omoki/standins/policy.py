"""Document 서비스가 적용할 v8 문서 조회 정책. [확정] 기획서 v8 §계정·권한

- STAFF·LEAD는 자기 부서 문서를 승인 여부와 상관없이 모두 본다.
- ADMIN은 전 부서의 승인 문서만 본다.
- 비활성 사용자는 아무것도 보지 못한다.

본문, 검색 근거, 메타데이터 목록·건수에 같은 규칙을 적용하므로 어떤 경로로도
대표에게 미승인 문서가, 다른 부서원에게 그 부서 문서가 드러나지 않는다.
"""

from __future__ import annotations

from common.contracts import APPROVED_STATUS, UserFacts
from standins.records import DocumentRecord


def can_view(user: UserFacts, doc: DocumentRecord) -> bool:
    if not user.active:
        return False
    if user.role == "ADMIN":
        return doc.status == APPROVED_STATUS
    return user.department == doc.department


def visible_documents(user: UserFacts, documents: list[DocumentRecord]) -> list[DocumentRecord]:
    return [doc for doc in documents if can_view(user, doc)]

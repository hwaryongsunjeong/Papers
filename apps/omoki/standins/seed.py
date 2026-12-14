"""로컬 Identity·Document 데이터를 픽스처 상태로 맞춘다.

    python -m standins.seed

지난 시드 이후 바뀌었거나 없어진 문서는 더 높은 새 버전과 Outbox 이벤트를 받으므로
인덱서는 평소의 변경처럼 처리한다. 픽스처에 없는 문서도 같은 방식으로 삭제(tombstone)한다.
스키마와 볼륨은 지우지 않는다.
"""

from __future__ import annotations

import sys
from datetime import datetime

from common.config import load_settings
from standins.document_service import KST
from standins.records import load_fixtures
from standins.store import MysqlDocumentRepo, MysqlUserRepo, create_tables


def seed(settings) -> dict[str, int]:
    fixtures = load_fixtures()
    create_tables(settings.database)
    MysqlUserRepo(settings.database).replace_all(fixtures.users)
    repo = MysqlDocumentRepo(settings.database)
    counts = {"unchanged": 0, "written": 0, "deleted": 0}
    wanted = {doc.document_id for doc in fixtures.documents}
    now = datetime.now(KST).isoformat(timespec="seconds")
    for doc in fixtures.documents:
        current = repo.get_any(doc.document_id)
        if current and not current.deleted and current.record == doc:
            counts["unchanged"] += 1
            continue
        if current and current.record.version >= doc.version:
            doc = doc.model_copy(update={"version": current.record.version + 1, "updated_at": now})
        repo.save(doc)
        counts["written"] += 1
    for doc in repo.list_active():
        if doc.document_id not in wanted:
            repo.delete(doc.document_id)
            counts["deleted"] += 1
    return counts


def main() -> int:
    counts = seed(load_settings(require_secrets=False))
    print(f"users reset; documents unchanged={counts['unchanged']} written={counts['written']} "
          f"deleted={counts['deleted']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())


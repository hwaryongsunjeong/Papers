"""인덱싱과 권한 재확인을 시험하려고 로컬 문서를 손으로 바꾼다.

    python -m standins.devtool status <document_id> <status>
    python -m standins.devtool append <document_id> "<text>"
    python -m standins.devtool delete <document_id>

변경할 때마다 같은 트랜잭션에서 버전을 올리고 Outbox 이벤트를 기록한다.
정형 문서는 항상 승인 상태라 여기서 상태를 바꿀 수 없다.
"""

from __future__ import annotations

import argparse
import sys
from datetime import datetime

from pydantic import ValidationError

from common.config import load_settings
from standins.document_service import KST
from standins.store import MysqlDocumentRepo


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("action", choices=["status", "append", "delete"])
    parser.add_argument("document_id")
    parser.add_argument("value", nargs="?")
    args = parser.parse_args()
    repo = MysqlDocumentRepo(load_settings(require_secrets=False).database)
    if args.action == "delete":
        version = repo.delete(args.document_id)
        print(f"{args.document_id} deleted at version {version}")
        return 0
    current = repo.get_any(args.document_id)
    if current is None or current.deleted or not args.value:
        print("Unknown document or missing value")
        return 1
    record = current.record
    update = {"version": record.version + 1, "updated_at": datetime.now(KST).isoformat(timespec="seconds")}
    if args.action == "status":
        update["status"] = args.value
    else:
        update["content"] = f"{record.content}\n\n{args.value}"
    try:
        new = type(record).model_validate({**record.model_dump(), **update})
    except ValidationError as error:
        print(f"Rejected: {error.errors()[0]['msg']}")
        return 1
    repo.save(new)
    print(f"{args.document_id} -> version {new.version} ({new.status})")
    return 0


if __name__ == "__main__":
    sys.exit(main())

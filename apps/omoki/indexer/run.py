"""로컬 인덱서: Document의 Outbox 이벤트를 읽어 Qdrant를 맞춘다.

    python -m indexer.run --migrate   # rag 테이블(index_state, rag_inbox) 만들기. 처음 한 번
    python -m indexer.run             # Ctrl+C까지 2초마다 읽기
    python -m indexer.run --once      # 쌓인 이벤트만 처리하고 종료
    python -m indexer.run --rebuild   # 컬렉션과 rag 기록을 지우고 Document 문서 목록으로 전체 재색인
    python -m indexer.run --redrive   # 실패 목록(DLQ) 재처리
    python -m indexer.run --status    # 색인 상태별 문서 수, 청크 수, 실패 목록

Document 대역(python -m standins.server), MySQL, Qdrant가 필요하다.
건수와 ID만 출력하고 문서 본문은 출력하지 않는다.
"""

from __future__ import annotations

import argparse
import sys
import time

from common.chunking import chunk_markdown, chunk_text
from common.config import load_settings
from common.embedding import make_embedder
from indexer.consumer import MAX_ATTEMPTS, BatchResult, Indexer
from indexer.qdrant_index import QdrantIndex
from indexer.source import HttpDocumentSource
from indexer.sqs import SqsConsumer
from indexer.state import MysqlState

POLL_SECONDS = 2.0


def _line(result: BatchResult) -> str:
    text = (f"indexed={result.indexed} relabeled={result.relabeled} deleted={result.deleted} skipped={result.skipped} "
            f"retrying={result.failed} dead={result.dead}")
    return text + (" (stopped: a service is unavailable or an event failed; will retry)" if result.stopped else "")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group()
    for flag in ("--migrate", "--once", "--rebuild", "--redrive", "--status"):
        mode.add_argument(flag, action="store_true")
    args = parser.parse_args()

    settings = load_settings(require_secrets=False)
    state = MysqlState(settings.database)
    if args.migrate:
        print(", ".join(state.migrate()))
        return 0
    index = QdrantIndex(settings.qdrant.url, settings.qdrant.collection)
    print(f"Collection {settings.qdrant.collection}")

    if args.status:
        print(f"documents={state.counts()} points={index.count() if _exists(index) else 0} "
              f"dead_letters={[e.event_id for e in state.dead_letters(MAX_ATTEMPTS)]}")
        return 0

    embedder = make_embedder(settings.embedding)
    dimensions = len(embedder.embed(["차원 확인"])[0])
    if args.rebuild:
        index.drop()
        state.reset()
    index.ensure(dimensions)
    chunker = chunk_markdown if settings.embedding.provider == "openai" else chunk_text
    indexer = Indexer(
        HttpDocumentSource(settings.services.document_url, bearer_token=settings.services.document_indexer_token),
        index,
        embedder,
        state,
        chunker=chunker,
    )

    if args.redrive:
        print(_line(indexer.redrive()))
        return 0
    if args.rebuild:
        result = indexer.reindex()
        print(_line(result))
        return 1 if result.stopped or result.failed else 0
    if args.once:
        if settings.services.sqs_queue_url:
            result = SqsConsumer(settings.services.sqs_queue_url, indexer, wait_seconds=1).poll_once()
            print(f"{_line(result)} mode=sqs")
        else:
            result = indexer.drain()
            print(f"{_line(result)} position={indexer.position}")
        return 1 if result.stopped else 0

    if settings.services.sqs_queue_url:
        consumer = SqsConsumer(settings.services.sqs_queue_url, indexer)
        print("Polling SQS (Ctrl+C to stop)", flush=True)
        try:
            while True:
                result = consumer.poll_once()
                if result.indexed or result.relabeled or result.deleted or result.failed or result.dead or result.stopped:
                    print(f"{_line(result)} mode=sqs", flush=True)
                if result.stopped:
                    time.sleep(POLL_SECONDS)
        except KeyboardInterrupt:
            return 0

    print("Polling (Ctrl+C to stop)")
    try:
        while True:
            result = indexer.drain()
            if result.indexed or result.relabeled or result.deleted or result.failed or result.dead or result.stopped:
                print(f"{_line(result)} position={indexer.position}", flush=True)
            time.sleep(POLL_SECONDS)
    except KeyboardInterrupt:
        return 0


def _exists(index: QdrantIndex) -> bool:
    try:
        index.count()
        return True
    except Exception:
        return False


if __name__ == "__main__":
    sys.exit(main())

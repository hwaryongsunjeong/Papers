"""로컬 오목이 터미널 채팅. 가상 사용자로만 쓴다.

    python chat.py --user svc-staff1                 # 대화형 (/exit로 종료)
    python chat.py --user ceo --question "질문"      # 한 번 묻고 종료
    python chat.py --user ceo --local                # Identity·Document 대역과 인덱서 폴링을 이 프로세스에서 함께 띄운다
    python chat.py --users                           # 가상 사용자 목록

이전 대화는 다음 질문에 넘기지 않는다(질문마다 독립 처리). 답변·출처만 출력하고 감사 기록은 개수만 보여 준다.
"""

from __future__ import annotations

import argparse
import socket
import sys
import threading
import time
from urllib.parse import urlparse
from uuid import uuid4

from common.config import ConfigError, load_settings
from common.contracts import AuthContext
from search.pipeline import MemoryAudit, build_pipeline

POLL_SECONDS = 2.0


def _port_open(url: str) -> bool:
    parsed = urlparse(url)
    with socket.socket() as sock:
        sock.settimeout(0.3)
        return sock.connect_ex((parsed.hostname, parsed.port)) == 0


def start_local(settings) -> None:
    """대역 서버(이미 떠 있으면 그대로 씀)와 인덱서 폴링 스레드를 띄운다. 로컬 개발 전용."""
    from common.embedding import make_embedder
    from indexer.consumer import Indexer
    from indexer.qdrant_index import QdrantIndex
    from indexer.source import HttpDocumentSource
    from indexer.state import MysqlState
    from standins.server import start

    if not (_port_open(settings.services.identity_url) and _port_open(settings.services.document_url)):
        start(settings)
    state = MysqlState(settings.database)
    state.migrate()  # 로컬 개발 편의: 운영은 indexer.run --migrate를 따로 실행한다
    embedder = make_embedder(settings.embedding)
    index = QdrantIndex(settings.qdrant.url, settings.qdrant.collection)
    index.ensure(len(embedder.embed(["차원 확인"])[0]))
    indexer = Indexer(
        HttpDocumentSource(settings.services.document_url, bearer_token=settings.services.document_indexer_token),
        index,
        embedder,
        state,
    )
    result = indexer.drain()
    print(f"[로컬] 대역 서버 준비, 색인 반영 indexed={result.indexed} deleted={result.deleted}"
          + (" (일부 실패, 폴링 중 재시도)" if result.stopped else ""))

    def poll():
        while True:
            time.sleep(POLL_SECONDS)
            try:
                indexer.drain()
            except Exception:  # 폴링 오류로 채팅을 멈추지 않는다. 다음 주기에 다시 시도한다
                pass

    threading.Thread(target=poll, daemon=True).start()


def print_users() -> None:
    from standins.records import load_fixtures

    for user in load_fixtures().users:
        place = user.department or "전 부서(승인 문서만)"
        state = "" if user.active else " · 비활성"
        print(f"{user.user_id:14} {user.name} · {user.role} · {place}{state}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--user", help="가상 사용자 ID (--users로 목록 확인)")
    parser.add_argument("--question", help="한 번 묻고 종료")
    parser.add_argument("--local", action="store_true", help="대역 서버와 인덱서를 함께 띄운다")
    parser.add_argument("--json", action="store_true", help="CheckedResponse JSON 출력")
    parser.add_argument("--users", action="store_true", help="가상 사용자 목록")
    args = parser.parse_args()
    if args.users:
        print_users()
        return 0
    if not args.user:
        parser.error("--user가 필요해요. 목록은 --users로 확인하세요.")
    try:
        settings = load_settings()
    except ConfigError as error:
        print(f"설정 오류: {error}")
        return 1
    if args.local:
        start_local(settings)
    audit = MemoryAudit()
    pipeline = build_pipeline(settings, audit)
    if args.question is None:
        print(f"로컬 오목이예요. 사용자 {args.user}로 묻습니다. /exit로 종료해요.")
    while True:
        try:
            question = args.question if args.question is not None else input("나 > ")
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if question.strip() == "/exit":
            break
        if not question.strip() and args.question is None:
            continue
        before = len(audit.events)
        started = time.perf_counter()
        response = pipeline.handle(AuthContext(request_id=uuid4().hex, user_id=args.user), question)
        elapsed = time.perf_counter() - started
        if args.json:
            print(response.model_dump_json(indent=2))
        else:
            print(f"오목이 > {response.text}")
            for source in response.sources:
                print(f"  출처: {source.title} (v{source.version})")
            extra = len(audit.events) - before
            print(f"  [{response.status} · {elapsed:.1f}초" + (f" · 감사 기록 {extra}건]" if extra else "]"))
        if args.question is not None:
            return 1 if response.status == "unavailable" else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())

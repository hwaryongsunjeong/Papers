"""Identity·Document의 루프백 HTTP 대역.

    python -m standins.server

운영용 인증이 아니다. 호출자가 본문에 사용자를 적는다. 운영에서는 인증된 사용자 ID가
게이트웨이에서 오고, 서비스 간 인가 방식은 [설계 필요]다.
"""

from __future__ import annotations

import json
import sys
import threading
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from pydantic import TypeAdapter, ValidationError

from common.config import Settings, load_settings
from common.contracts import BatchAccessRequest, ContentRequest, Id, MetadataRequest
from standins.document_service import DocumentService, IdentityUnavailable, Unauthorized
from standins.identity_client import HttpIdentity
from standins.store import MysqlDocumentRepo, MysqlUserRepo

MAX_BODY = 64 * 1024
Route = Callable[[dict], tuple[int, dict]]


class BadRequest(Exception):
    pass


ID_ADAPTER = TypeAdapter(Id)


def _id(value) -> str:
    try:
        return ID_ADAPTER.validate_python(value, strict=True)
    except ValidationError as error:
        raise BadRequest from error


def identity_routes(users) -> dict[str, Route]:
    def get(body):
        if set(body) != {"user_id"}:
            raise BadRequest
        user = users.get(_id(body["user_id"]))
        return 200, {"user": user.model_dump() if user else None}

    def batch(body):
        if set(body) != {"user_ids"} or not isinstance(body["user_ids"], list) or len(body["user_ids"]) > 500:
            raise BadRequest
        return 200, {"users": [u.model_dump() for u in users.get_many(_id(i) for i in body["user_ids"])]}

    return {"/identity/users/get": get, "/identity/users/batch": batch}


def document_routes(service: DocumentService) -> dict[str, Route]:
    def check_many(body):
        return 200, service.check_many(BatchAccessRequest.model_validate(body, strict=False)).model_dump()

    def content(body):
        return 200, service.content_by_titles(ContentRequest.model_validate(body, strict=False)).model_dump()

    def metadata(body):
        return 200, service.metadata(MetadataRequest.model_validate(body, strict=False)).model_dump()

    def index_source(body):
        if set(body) != {"document_id"}:
            raise BadRequest
        source = service.index_source(_id(body["document_id"]))
        return (200, source.model_dump()) if source else (404, {"error": "not_found"})

    def events(body):
        if set(body) - {"after_event_id", "limit"}:
            raise BadRequest
        after, limit = body.get("after_event_id", 0), body.get("limit", 100)
        if not isinstance(after, int) or not isinstance(limit, int) or after < 0:
            raise BadRequest
        return 200, {"events": [e.model_dump() for e in service.events(after, limit)]}

    return {
        "/document/access/check-many": check_many,
        "/document/content/by-titles": content,
        "/document/metadata": metadata,
        "/internal/documents/index-source": index_source,
        "/internal/outbox/events": events,
    }


def make_handler(routes: dict[str, Route]):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):  # 로그에 요청 본문이나 사용자 ID를 남기지 않는다
            pass

        def _send(self, status: int, payload: dict) -> None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self):
            route = routes.get(urlparse(self.path).path)
            if route is None:
                return self._send(404, {"error": "not_found"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= MAX_BODY:
                    raise BadRequest
                body = json.loads(self.rfile.read(length))
                if not isinstance(body, dict):
                    raise BadRequest
                self._send(*route(body))
            except (BadRequest, ValidationError, ValueError):
                self._send(400, {"error": "bad_request"})
            except Unauthorized:
                self._send(403, {"error": "unauthorized"})
            except IdentityUnavailable:
                self._send(503, {"error": "identity_unavailable"})
            except Exception:
                self._send(500, {"error": "internal"})

    return Handler


def _port(url: str) -> int:
    parsed = urlparse(url)
    if parsed.hostname not in ("127.0.0.1", "localhost"):
        raise SystemExit("Stand-ins bind to loopback only")
    return parsed.port


class LoopbackServer(ThreadingHTTPServer):
    # 기본값(SO_REUSEADDR)이면 Windows에서 이미 쓰는 포트에도 조용히 바인딩되어 요청이 다른 프로세스로 갈 수 있다.
    # 포트가 사용 중이면 바로 실패하게 한다.
    allow_reuse_address = False
    allow_reuse_port = False


def start(settings: Settings) -> list[ThreadingHTTPServer]:
    identity = LoopbackServer(("127.0.0.1", _port(settings.services.identity_url)),
                                   make_handler(identity_routes(MysqlUserRepo(settings.database))))
    service = DocumentService(MysqlDocumentRepo(settings.database), HttpIdentity(settings.services.identity_url))
    document = LoopbackServer(("127.0.0.1", _port(settings.services.document_url)),
                                   make_handler(document_routes(service)))
    for server in (identity, document):
        threading.Thread(target=server.serve_forever, daemon=True).start()
    return [identity, document]


def main() -> int:
    settings = load_settings(require_secrets=False)
    servers = start(settings)
    print(f"Identity {settings.services.identity_url}, Document {settings.services.document_url} (Ctrl+C to stop)")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
    finally:
        for server in servers:
            server.shutdown()
    return 0


if __name__ == "__main__":
    sys.exit(main())

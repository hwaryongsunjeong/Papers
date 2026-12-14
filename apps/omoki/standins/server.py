"""Identity·Document의 루프백 HTTP 대역.

    python -m standins.server

운영용 인증이 아니다. 호출자가 본문에 사용자를 적는다. 운영에서는 인증된 사용자 ID가
게이트웨이에서 오고, 서비스 간 인가 방식은 [설계 필요]다.
"""

from __future__ import annotations

import json
import re
import sys
import threading
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from pydantic import TypeAdapter, ValidationError

from common.config import Settings, load_settings
from common.contracts import BatchAccessRequest, ContentRequest, Id, MetadataRequest
from standins.document_service import DocumentService, IdentityUnavailable, Unauthorized
from standins.identity_client import HttpIdentity
from standins.store import MysqlDocumentRepo, MysqlUserRepo

MAX_BODY = 64 * 1024
Route = Callable[[dict], tuple[int, dict]]
# GET 경로와 쿼리를 받아 응답한다. 모르는 경로면 None.
GetRoute = Callable[[str, dict[str, str]], tuple[int, dict] | None]
INDEX_CONTENT = re.compile(r"^/internal/v2/documents/([^/]+)/index-content$")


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

    def events(body):
        # 로컬 큐 전용(SNS → SQS 대역). 운영에는 없는 경로다.
        if set(body) - {"after_seq", "limit"}:
            raise BadRequest
        after, limit = body.get("after_seq", 0), body.get("limit", 100)
        if not isinstance(after, int) or not isinstance(limit, int) or after < 0:
            raise BadRequest
        return 200, {"events": [{"seq": row.seq, "message": row.event.model_dump(by_alias=True)}
                                for row in service.events(after, limit)]}

    return {
        "/document/access/check-many": check_many,
        "/document/content/by-titles": content,
        "/document/metadata": metadata,
        "/internal/outbox/events": events,
    }


def document_get_routes(service: DocumentService) -> GetRoute:
    """계약의 Document 내부 GET API(contracts/specs/document.md "내부 API")."""
    def get(path: str, query: dict[str, str]):
        match = INDEX_CONTENT.match(path)
        if match:
            content = service.index_content(_id(match.group(1)))
            return (200, content.model_dump(by_alias=True)) if content else (404, {"error": "DOCUMENT_NOT_FOUND"})
        if path == "/internal/v2/documents":
            if set(query) - {"updatedAfter", "includeDeleted", "cursor", "limit"}:
                raise BadRequest
            include = query.get("includeDeleted", "true")
            if include not in ("true", "false"):
                raise BadRequest
            page = service.document_list(updated_after=query.get("updatedAfter"), include_deleted=include == "true",
                                         cursor=query.get("cursor"), limit=int(query.get("limit", "500")))
            return 200, page.model_dump(by_alias=True)
        return None
    return get


def make_handler(routes: dict[str, Route], get_route: GetRoute | None = None):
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

        def do_GET(self):
            parsed = urlparse(self.path)
            try:
                query = {k: v[0] for k, v in parse_qs(parsed.query, strict_parsing=False).items()}
                response = get_route(parsed.path, query) if get_route else None
                self._send(*(response or (404, {"error": "not_found"})))
            except (BadRequest, ValidationError, ValueError):
                self._send(400, {"error": "bad_request"})
            except Exception:
                self._send(500, {"error": "internal"})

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
                                   make_handler(document_routes(service), document_get_routes(service)))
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

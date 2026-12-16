import unittest
from datetime import datetime, timedelta, timezone

import httpx
from fastapi.testclient import TestClient

from api.app import AuthError, create_app, make_identity_resolver
from common.contracts import AuditEvent, CheckedResponse, SourceChip

KST = timezone(timedelta(hours=9))


class StubPipeline:
    def __init__(self, response: CheckedResponse, events: list[AuditEvent] | None = None):
        self.response = response
        self.events = events or []
        self.record = lambda e: None
        self.calls: list[tuple] = []

    def handle(self, auth, question, history=()):
        self.calls.append((auth, question, tuple(history)))
        for event in self.events:
            self.record(event)
        return self.response


def _event(event_type: str, reason: str = "TEST") -> AuditEvent:
    return AuditEvent(
        request_id="req-1",
        user_id="svc-staff1",
        timestamp=datetime.now(KST),
        event_type=event_type,
        reason_code=reason,
    )


class ApiTest(unittest.TestCase):
    def _client(self, pipeline, *, user_id: str | None = "svc-staff1", ready: dict[str, bool] | None = None):
        def resolver(_req):
            if user_id is None:
                raise AuthError(401, "UNAUTHORIZED", "로그인이 필요해요.")
            return user_id

        ready_fn = (lambda: ready) if ready is not None else None
        return TestClient(create_app(pipeline=pipeline, user_resolver=resolver, readiness_check=ready_fn))

    def test_healthz_and_readyz(self):
        pipe = StubPipeline(CheckedResponse(request_id="r", status="small_talk", text="안녕하세요."))
        client = self._client(pipe, ready={"qdrant": True})
        self.assertEqual(client.get("/healthz").status_code, 200)
        self.assertEqual(client.get("/readyz").status_code, 200)

        degraded = self._client(pipe, ready={"qdrant": False})
        self.assertEqual(degraded.get("/readyz").status_code, 503)

    def test_answered_message_returns_document_department_even_for_admin_home(self):
        resp = CheckedResponse(
            request_id="r",
            status="answered",
            text="12월 배포 일정은 금요일입니다.",
            sources=[SourceChip(document_id="doc-1", version=2, title="배포 계획", department_key="lab")],
        )
        pipe = StubPipeline(resp)
        client = self._client(pipe)
        res = client.post(
            "/v1/chat/messages",
            json={
                "department_key": None,
                "question": "배포 일정 알려줘",
                "history": [{"role": "user", "text": "안녕"}, {"role": "assistant", "text": "안녕하세요."}],
            },
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["guardrail_result"], "passed")
        self.assertIsNone(body["blocked"])
        self.assertEqual(body["citations"], [{
            "document_id": "doc-1",
            "document_version": 2,
            "title": "배포 계획",
            "snippet": "",
            "department_key": "lab",
        }])
        self.assertEqual(len(pipe.calls[0][2]), 2)

    def test_blocked_input_and_output_return_200_with_reason(self):
        for event_type, expected_reason in (("input_attack", "input_policy"), ("output_blocked", "output_policy")):
            with self.subTest(event_type=event_type):
                resp = CheckedResponse(request_id="r", status="blocked", text="차단되었습니다.")
                pipe = StubPipeline(resp, events=[_event(event_type)])
                res = self._client(pipe).post("/v1/chat/messages", json={"question": "공격"})
                self.assertEqual(res.status_code, 200)
                body = res.json()
                self.assertEqual(body["guardrail_result"], "blocked")
                self.assertEqual(body["blocked"]["reason"], expected_reason)
                self.assertEqual(body["citations"], [])

    def test_unavailable_maps_to_503_document_or_model(self):
        for event_type, expected_code in (("access_check_failed", "DOCUMENT_UNAVAILABLE"),
                                          ("llm_unavailable", "MODEL_UNAVAILABLE")):
            with self.subTest(event_type=event_type):
                resp = CheckedResponse(request_id="r", status="unavailable", text="잠시 후 다시 시도해 주세요.")
                pipe = StubPipeline(resp, events=[_event(event_type)])
                res = self._client(pipe).post("/v1/chat/messages", json={"question": "질문"})
                self.assertEqual(res.status_code, 503)
                self.assertEqual(res.json()["error"]["code"], expected_code)

    def test_missing_auth_returns_401(self):
        pipe = StubPipeline(CheckedResponse(request_id="r", status="small_talk", text="안녕"))
        res = self._client(pipe, user_id=None).post("/v1/chat/messages", json={"question": "안녕"})
        self.assertEqual(res.status_code, 401)
        self.assertEqual(res.json()["error"]["code"], "UNAUTHORIZED")

    def test_history_over_10_turns_rejected(self):
        pipe = StubPipeline(CheckedResponse(request_id="r", status="small_talk", text="안녕"))
        too_many = [{"role": "user", "text": f"m{i}"} for i in range(11)]
        res = self._client(pipe).post("/v1/chat/messages", json={"question": "질문", "history": too_many})
        self.assertEqual(res.status_code, 422)

    def test_identity_resolver_uses_cookie_or_optional_header(self):
        def handler(request: httpx.Request) -> httpx.Response:
            if request.headers.get("cookie") == "sid=valid":
                return httpx.Response(200, json={"user": {"user_id": "lab-lead"}})
            return httpx.Response(401, json={"error": "unauthorized"})

        resolver = make_identity_resolver("http://identity.local", transport=httpx.MockTransport(handler))
        pipe = StubPipeline(CheckedResponse(request_id="r", status="small_talk", text="안녕"))
        client = TestClient(create_app(pipeline=pipe, user_resolver=resolver))

        ok = client.post("/v1/chat/messages", json={"question": "안녕"}, headers={"cookie": "sid=valid"})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(pipe.calls[0][0].user_id, "lab-lead")

        denied = client.post("/v1/chat/messages", json={"question": "안녕"}, headers={"cookie": "sid=bad"})
        self.assertEqual(denied.status_code, 401)

    def test_rate_limit_returns_429_with_retry_after(self):
        from api.app import RateLimiter

        now = [100.0]
        limiter = RateLimiter(limit=2, window_seconds=60.0, clock=lambda: now[0])
        pipe = StubPipeline(CheckedResponse(request_id="r", status="small_talk", text="안녕"))
        client = TestClient(create_app(pipeline=pipe, user_resolver=lambda _: "u-1", rate_limiter=limiter))

        self.assertEqual(client.post("/v1/chat/messages", json={"question": "안녕"}).status_code, 200)
        self.assertEqual(client.post("/v1/chat/messages", json={"question": "안녕"}).status_code, 200)
        blocked = client.post("/v1/chat/messages", json={"question": "안녕"})
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["error"]["code"], "RATE_LIMITED")
        self.assertIn("retry-after", blocked.headers)

        now[0] += 61.0
        self.assertEqual(client.post("/v1/chat/messages", json={"question": "안녕"}).status_code, 200)

    def test_snippet_and_v2_auth_me_user_facts(self):
        from common.contracts import UserFacts

        received: list[UserFacts | None] = []

        class V2StubPipeline(StubPipeline):
            def handle(self, auth, question, history=(), *, user=None):
                received.append(user)
                return super().handle(auth, question, history=history)

        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, json={
                "user": {
                    "id": "u-service-1",
                    "name": "김서비스",
                    "role": "STAFF",
                    "department_key": "service",
                    "is_active": True,
                },
                "csrf_token": "tok",
            })

        resp = CheckedResponse(
            request_id="r",
            status="answered",
            text="확인했어요.",
            sources=[SourceChip(document_id="doc-1", version=2, title="정책", department_key="service", snippet="핵심 요약 문장")],
        )
        pipe = V2StubPipeline(resp)
        resolver = make_identity_resolver("http://identity.local", transport=httpx.MockTransport(handler))
        client = TestClient(create_app(pipeline=pipe, user_resolver=resolver))

        res = client.post("/v1/chat/messages", json={"question": "정책 알려줘"}, headers={"cookie": "pb_session=ok"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["citations"][0]["snippet"], "핵심 요약 문장")
        self.assertIsNotNone(received[0])
        self.assertEqual(received[0].user_id, "u-service-1")
        self.assertEqual(received[0].department, "service")

    def test_v2_document_readable_and_b0(self):
        from common.contracts import AuthContext, IndexContent, UserFacts
        from search.retrieval import IndexedChunk, StaleIndex, b0
        from search.services import DocumentClient

        def handler(request: httpx.Request) -> httpx.Response:
            self.assertEqual(request.url.path, "/internal/v2/documents/readable")
            return httpx.Response(200, json={"readable": [{"id": "doc-ok", "title": "허용 문서", "version": 3}]})

        client = DocumentClient("http://document.local", mode="v2")
        client.client = httpx.Client(transport=httpx.MockTransport(handler))
        user = UserFacts(user_id="u1", name="직원", role="STAFF", department="service", active=True)
        auth = AuthContext(request_id="r1", user_id="u1")
        chunks = [
            IndexedChunk(document_id="doc-ok", version=3, chunk_id="c1", title="허용 문서", text="내용",
                         content_hash="a" * 64, score=0.9, department_key="service"),
            IndexedChunk(document_id="doc-no", version=1, chunk_id="c2", title="비공개", text="비밀",
                         content_hash="b" * 64, score=0.8, department_key="lab"),
        ]
        allowed, excluded = b0(auth, chunks, client, user=user)
        self.assertEqual([c.document_id for c in allowed], ["doc-ok"])
        self.assertEqual(excluded, ["doc-no"])

        stale = [IndexedChunk(document_id="doc-ok", version=2, chunk_id="c1", title="허용 문서", text="구버전",
                              content_hash="a" * 64, score=0.9, department_key="service")]
        with self.assertRaises(StaleIndex):
            b0(auth, stale, client, user=user)

        v2_content = IndexContent.model_validate({
            "id": "doc-1",
            "version": 1,
            "department_key": "service",
            "kind": "general",
            "status": "confirmed",
            "title": "제목",
            "text": "본문",
            "updated_at": "2026-12-15T00:00:00Z",
            "deleted": False,
        })
        self.assertTrue(v2_content.approved)
        self.assertFalse(v2_content.is_deleted)

    def test_document_clients_attach_bearer_token_only_when_configured(self):
        from indexer.source import HttpDocumentSource
        from search.services import DocumentClient

        rag_client = DocumentClient("http://document.local", mode="v2", bearer_token="rag-token-123")
        self.assertEqual(rag_client.client.headers.get("authorization"), "Bearer rag-token-123")

        plain_client = DocumentClient("http://document.local", mode="standin")
        self.assertIsNone(plain_client.client.headers.get("authorization"))

        idx_source = HttpDocumentSource("http://document.local", bearer_token="indexer-token-456")
        self.assertEqual(idx_source.client.headers.get("authorization"), "Bearer indexer-token-456")

        plain_source = HttpDocumentSource("http://document.local")
        self.assertIsNone(plain_source.client.headers.get("authorization"))


if __name__ == "__main__":
    unittest.main()

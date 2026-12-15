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
        client = self._client(pipe, ready={"qdrant": True, "database": True})
        self.assertEqual(client.get("/healthz").status_code, 200)
        self.assertEqual(client.get("/readyz").status_code, 200)

        degraded = self._client(pipe, ready={"qdrant": True, "database": False})
        self.assertEqual(degraded.get("/readyz").status_code, 503)

    def test_answered_message_returns_snake_case_citations(self):
        resp = CheckedResponse(
            request_id="r",
            status="answered",
            text="12월 배포 일정은 금요일입니다.",
            sources=[SourceChip(document_id="doc-1", version=2, title="배포 계획")],
        )
        pipe = StubPipeline(resp)
        client = self._client(pipe)
        res = client.post(
            "/v1/chat/messages",
            json={
                "department_key": "service",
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
            "department_key": "service",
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


if __name__ == "__main__":
    unittest.main()

import unittest
from datetime import datetime, timezone

from pydantic import ValidationError

from common.contracts import (
    MAX_BATCH_IDS,
    AccessDecision,
    AuditEvent,
    AuthContext,
    BatchAccessRequest,
    BatchAccessResult,
    CheckedResponse,
    DocumentChangedEvent,
    DraftAnswer,
    Evidence,
    GuardVerdict,
    IndexContent,
    MetadataQuery,
    Plan,
    SourceChip,
    UserFacts,
)

HASH = "a" * 64
AUTH = {"request_id": "req-1", "user_id": "staff-service"}


class IdentityContractTest(unittest.TestCase):
    def test_auth_context_has_no_department_or_role(self):
        AuthContext(**AUTH)
        for extra in ({"department": "service"}, {"role": "ADMIN"}):
            with self.subTest(extra=extra), self.assertRaises(ValidationError):
                AuthContext(**AUTH, **extra)

    def test_ids_reject_spaces_and_control_characters(self):
        for bad in ("", "a b", "a\nb", "x" * 81, "../etc"):
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                AuthContext(request_id="r", user_id=bad)

    def test_department_follows_role(self):
        UserFacts(user_id="ceo", name="관리자", role="ADMIN", department=None, active=True)
        UserFacts(user_id="lead", name="팀장", role="LEAD", department="lab", active=True)
        bad = [("ADMIN", "service"), ("STAFF", None), ("LEAD", None), ("STAFF", "sales"), ("CEO", None)]
        for role, department in bad:
            with self.subTest(role=role, department=department), self.assertRaises(ValidationError):
                UserFacts(user_id="u", name="사람", role=role, department=department, active=True)

    def test_no_type_coercion(self):
        with self.assertRaises(ValidationError):
            UserFacts(user_id="u", name="사람", role="STAFF", department="lab", active="true")


class PlanContractTest(unittest.TestCase):
    def valid(self, **fields):
        return Plan(**fields)

    def invalid(self, **fields):
        with self.assertRaises(ValidationError):
            Plan(**fields)

    def test_answer_variants(self):
        self.valid(classification="answer", task="answer", query="3월 완료율")
        self.valid(classification="answer", task="answer", titles=["강좌 성과 보고서"])
        self.valid(classification="answer", task="summary", titles=["주간 업무 보고"])
        self.valid(classification="answer", task="compare", titles=["A 보고서", "B 보고서"])

    def test_answer_rules(self):
        self.invalid(classification="answer", query="no task")
        self.invalid(classification="answer", task="answer")  # 검색할 내용이 없다
        self.invalid(classification="answer", task="answer", query="  ")
        self.invalid(classification="answer", task="answer", titles=["A", "B"], query="x")
        self.invalid(classification="answer", task="summary", query="x")
        self.invalid(classification="answer", task="compare", titles=["A"])
        self.invalid(classification="answer", task="compare", titles=["A", "A"])
        self.invalid(classification="answer", task="compare", titles=["A", "B", "C"])

    def test_non_answer_fields_must_be_empty(self):
        self.valid(classification="clarify")
        self.valid(classification="unsupported")
        self.invalid(classification="clarify", query="x")
        self.invalid(classification="unsupported", titles=["A"])
        self.invalid(classification="unsupported", task="answer")

    def test_small_talk_kind(self):
        self.valid(classification="small_talk", small_talk_kind="thanks")
        self.invalid(classification="small_talk")
        self.invalid(classification="clarify", small_talk_kind="greeting")
        self.invalid(classification="small_talk", small_talk_kind="crisis")

    def test_metadata_query(self):
        self.valid(classification="metadata", metadata={"operation": "count", "author": "me"})
        self.valid(classification="metadata",
                   metadata={"operation": "list", "status": "confirmed", "relative_period": "last_week"})
        self.invalid(classification="metadata")
        self.invalid(classification="answer", task="answer", query="x", metadata={"operation": "list"})

    def test_metadata_uses_contract_values(self):
        # 계약 값: 상태 4종(draft·review·confirmed·rejected), 종류는 lms_course를 포함한 5종
        for status in ("draft", "review", "confirmed", "rejected"):
            self.valid(classification="metadata", metadata={"operation": "count", "status": status})
        for old in ("writing", "written", "review_waiting", "reviewing", "approved", "작성", "검토", "확정", "반려"):
            self.invalid(classification="metadata", metadata={"operation": "count", "status": old})
        for kind in ("general", "lms_summary", "lms_parent", "lms_course", "lab_report"):
            self.valid(classification="metadata", metadata={"operation": "list", "kind": kind})

    def test_plan_cannot_carry_identity_or_permission(self):
        for extra in ({"user_id": "ceo"}, {"department": "lab"}, {"role": "CEO"}, {"allowed_ids": ["d1"]}):
            with self.subTest(extra=extra):
                self.invalid(classification="answer", task="answer", query="x", **extra)

    def test_planner_json_is_strict(self):
        Plan.model_validate_json('{"classification":"clarify"}')
        with self.assertRaises(ValidationError):
            Plan.model_validate_json('{"classification":"answer","task":"answer","query":1}')


class MetadataQueryTest(unittest.TestCase):
    def test_dates(self):
        MetadataQuery(operation="list", date_from="2026-12-01", date_to="2026-12-08")
        bad = [
            {"date_from": "2026-12-01"},
            {"date_from": "2026-12-08", "date_to": "2026-12-01"},
            {"date_from": "2026-12-01", "date_to": "2026-12-01"},
            {"date_from": "2026-1-1", "date_to": "2026-02-01"},
            {"relative_period": "today", "date_from": "2026-12-01", "date_to": "2026-12-02"},
        ]
        for fields in bad:
            with self.subTest(fields=fields), self.assertRaises(ValidationError):
                MetadataQuery(operation="list", **fields)

    def test_rejects_unknown_filters(self):
        for extra in ({"department": "lab"}, {"sql": "SELECT 1"}, {"operation": "delete"}):
            with self.subTest(extra=extra), self.assertRaises(ValidationError):
                MetadataQuery(**{"operation": "list", **extra})


class AccessContractTest(unittest.TestCase):
    def test_allowed_and_denied_shapes(self):
        AccessDecision(allowed=True, version=3, content_hash=HASH)
        AccessDecision(allowed=False)
        bad = [
            {"allowed": True},
            {"allowed": True, "version": 0, "content_hash": HASH},
            {"allowed": True, "version": 1, "content_hash": "A" * 64},
            {"allowed": False, "version": 1},
            {"allowed": False, "content_hash": HASH},
        ]
        for fields in bad:
            with self.subTest(fields=fields), self.assertRaises(ValidationError):
                AccessDecision(**fields)

    def test_batch_request_dedupes_and_limits(self):
        request = BatchAccessRequest(auth=AUTH, document_ids=["d2", "d1", "d2"])
        self.assertEqual(request.document_ids, ["d2", "d1"])
        with self.assertRaises(ValidationError):
            BatchAccessRequest(auth=AUTH, document_ids=[])
        with self.assertRaises(ValidationError):
            BatchAccessRequest(auth=AUTH, document_ids=[f"d{i}" for i in range(MAX_BATCH_IDS + 1)])

    def test_batch_result_must_match_request_exactly(self):
        result = BatchAccessResult(results={"d1": {"allowed": False},
                                            "d2": {"allowed": True, "version": 1, "content_hash": HASH}})
        self.assertEqual(set(result.for_request(["d1", "d2"])), {"d1", "d2"})
        for ids in (["d1"], ["d1", "d2", "d3"]):
            with self.subTest(ids=ids), self.assertRaises(ValueError):
                result.for_request(ids)


class AnswerContractTest(unittest.TestCase):
    def test_evidence_requires_hash_and_content(self):
        Evidence(document_id="d1", version=1, chunk_id="d1:v1:0", title="보고서", content="본문", source_hash=HASH)
        with self.assertRaises(ValidationError):
            Evidence(document_id="d1", version=1, chunk_id="d1:v1:0", title="보고서", content="", source_hash=HASH)

    def test_draft_answer(self):
        DraftAnswer(sufficiency="supported", answer="답", cited_chunk_ids=["c1"])
        DraftAnswer(sufficiency="insufficient")
        for fields in ({"sufficiency": "supported", "answer": "답"},
                       {"sufficiency": "supported", "cited_chunk_ids": ["c1"]},
                       {"sufficiency": "supported", "answer": "답", "cited_chunk_ids": ["c1", "c1"]}):
            with self.subTest(fields=fields), self.assertRaises(ValidationError):
                DraftAnswer(**fields)

    def test_checked_response_sources(self):
        chip = SourceChip(document_id="d1", version=1, title="보고서")
        CheckedResponse(request_id="r", status="answered", text="답", sources=[chip])
        CheckedResponse(request_id="r", status="clarify", text="어떤 문서인가요?")
        with self.assertRaises(ValidationError):
            CheckedResponse(request_id="r", status="answered", text="답")
        with self.assertRaises(ValidationError):
            CheckedResponse(request_id="r", status="blocked", text="", sources=[chip])
        with self.assertRaises(ValidationError):
            CheckedResponse(request_id="r", status="answered", text="답", sources=[chip], content="본문")


class AuditContractTest(unittest.TestCase):
    def test_audit_has_no_text_fields(self):
        now = datetime.now(timezone.utc)
        AuditEvent(request_id="r", user_id="u", timestamp=now, event_type="input_attack", reason_code="ATTACK_DETECTED")
        for extra in ({"question": "q"}, {"answer": "a"}, {"content": "c"}):
            with self.subTest(extra=extra), self.assertRaises(ValidationError):
                AuditEvent(request_id="r", user_id="u", timestamp=now, event_type="input_attack",
                           reason_code="ATTACK_DETECTED", **extra)

    def test_audit_rejects_free_text_reason_and_naive_time(self):
        with self.assertRaises(ValidationError):
            AuditEvent(request_id="r", user_id="u", timestamp=datetime.now(timezone.utc),
                       event_type="output_blocked", reason_code="leaked: sk-123 secret")
        with self.assertRaises(ValidationError):
            AuditEvent(request_id="r", user_id="u", timestamp=datetime.now(), event_type="output_blocked",
                       reason_code="BLOCKED")

    def test_guard_verdict(self):
        GuardVerdict(status="normal", reason_code="ALLOWED")
        with self.assertRaises(ValidationError):
            GuardVerdict(status="suspicious", reason_code="ALLOWED")


# ---- 서비스 간 계약 (contracts/specs/events.md, document.md) -----------------

def changed_event(**payload_update):
    payload = {"document_id": "11111111-2222-4333-8444-555555555555", "version": 3, "change": "status_changed",
               "department_key": "service", "kind": "general", "status": "confirmed", "deleted": False}
    payload.update(payload_update)
    return {"event_id": "0193b8e2-7c41-7a5e-9a0e-2f1c6d0b9e11", "type": "document.document.changed", "version": 1,
            "occurred_at": "2026-12-13T06:30:00Z", "producer": "document", "payload": payload}


def index_content(**update):
    body = {"id": "11111111-2222-4333-8444-555555555555", "version": 3, "department_key": "lab", "kind": "general",
            "status": "review", "approved": False, "title": "주간 보고", "text": "본문",
            "updated_at": "2026-12-13T06:30:00Z", "deleted_at": None}
    body.update(update)
    return body


class DocumentChangedEventTest(unittest.TestCase):
    def test_contract_envelope_is_accepted(self):
        event = DocumentChangedEvent.model_validate(changed_event())
        self.assertEqual((event.payload.document_id, event.payload.version, event.payload.status),
                         ("11111111-2222-4333-8444-555555555555", 3, "confirmed"))
        # 보낼 때는 계약 이름(snake_case) 그대로 나간다
        dumped = event.model_dump()
        self.assertEqual(dumped["payload"]["department_key"], "service")
        self.assertEqual(DocumentChangedEvent.model_validate(dumped), event)

    def test_unknown_fields_are_ignored(self):
        data = changed_event(new_field=1)
        data["extra"] = "x"
        DocumentChangedEvent.model_validate(data)

    def test_unknown_version_or_type_is_rejected(self):
        for key, value in (("version", 2), ("type", "document.document.created"), ("producer", "lms_api")):
            with self.subTest(key=key):
                data = changed_event()
                data[key] = value
                with self.assertRaises(ValidationError):
                    DocumentChangedEvent.model_validate(data)

    def test_event_id_must_be_uuid_and_time_utc(self):
        for key, value in (("event_id", "42"), ("occurred_at", "2026-12-13T15:30:00+09:00"),
                           ("occurred_at", "2026-12-13T06:30:00")):
            with self.subTest(key=key, value=value):
                data = changed_event()
                data[key] = value
                with self.assertRaises(ValidationError):
                    DocumentChangedEvent.model_validate(data)

    def test_payload_values_follow_contract(self):
        DocumentChangedEvent.model_validate(changed_event(change="deleted", deleted=True))
        for bad in ({"change": "deleted"}, {"deleted": True}, {"status": "확정"}, {"status": "approved"},
                    {"department_key": "hr"}, {"kind": "memo"}, {"version": 0}):
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                DocumentChangedEvent.model_validate(changed_event(**bad))


class IndexContentTest(unittest.TestCase):
    def test_live_and_deleted(self):
        live = IndexContent.model_validate(index_content())
        self.assertEqual((live.department_key, live.text, live.deleted_at), ("lab", "본문", None))
        gone = IndexContent.model_validate(index_content(text="", deleted_at="2026-12-14T00:00:00Z"))
        self.assertEqual(gone.deleted_at, "2026-12-14T00:00:00Z")

    def test_approved_must_match_status(self):
        IndexContent.model_validate(index_content(status="confirmed", approved=True))
        for bad in ({"approved": True}, {"status": "confirmed"}):
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                IndexContent.model_validate(index_content(**bad))

    def test_unknown_fields_ignored_but_bad_values_rejected(self):
        IndexContent.model_validate(index_content(priority="high"))
        for bad in ({"updated_at": "어제"}, {"title": ""}, {"kind": "memo"}):
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                IndexContent.model_validate(index_content(**bad))


if __name__ == "__main__":
    unittest.main()

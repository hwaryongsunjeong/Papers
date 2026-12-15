import json
import unittest
from datetime import datetime

from common.contracts import (
    APPROVED_STATUS,
    BatchAccessRequest,
    ContentRequest,
    DocumentChangedEvent,
    DocumentListPage,
    IndexContent,
    MetadataRequest,
)
from standins.document_service import KST, DocumentService, IdentityUnavailable, Unauthorized
from standins.records import load_fixtures
from standins.store import LEGACY_STATUS, MemoryDocumentRepo, MemoryUserRepo, content_hash

NOW = datetime(2026, 12, 8, 12, 0, tzinfo=KST)  # 화요일


class DownIdentity:
    def get(self, user_id):
        raise IdentityUnavailable

    def get_many(self, user_ids):
        raise IdentityUnavailable


class StandInBase(unittest.TestCase):
    def setUp(self):
        self.fixtures = load_fixtures()
        self.docs = {d.document_id: d for d in self.fixtures.documents}
        self.repo = MemoryDocumentRepo(self.fixtures.documents)
        self.service = DocumentService(self.repo, MemoryUserRepo(self.fixtures.users), clock=lambda: NOW)

    def auth(self, user_id):
        return {"request_id": "req-1", "user_id": user_id}

    def check(self, user_id, ids):
        return self.service.check_many(BatchAccessRequest(auth=self.auth(user_id), document_ids=ids)).results

    def content(self, user_id, titles):
        return self.service.content_by_titles(ContentRequest(auth=self.auth(user_id), titles=titles))

    def metadata(self, user_id, **query):
        return self.service.metadata(MetadataRequest(auth=self.auth(user_id), query=query))


class CheckManyTest(StandInBase):
    def test_allowed_carries_current_version_and_hash(self):
        decision = self.check("svc-staff2", ["svc-incident-video"])["svc-incident-video"]
        doc = self.docs["svc-incident-video"]
        self.assertTrue(decision.allowed)
        self.assertEqual(decision.version, doc.version)
        self.assertEqual(decision.content_hash, content_hash(doc.content))

    def test_forbidden_and_nonexistent_look_the_same(self):
        results = self.check("ceo", ["svc-incident-video", "no-such-doc", "lab-report-run12"])
        self.assertEqual(results["svc-incident-video"], results["no-such-doc"])
        self.assertFalse(results["svc-incident-video"].allowed)
        self.assertTrue(results["lab-report-run12"].allowed)

    def test_other_department_denied(self):
        results = self.check("lab-staff1", ["svc-weekly-1205", "lab-weekly-1205"])
        self.assertFalse(results["svc-weekly-1205"].allowed)
        self.assertTrue(results["lab-weekly-1205"].allowed)

    def test_unknown_or_inactive_user_unauthorized(self):
        for user_id in ("svc-inactive", "nobody"):
            with self.subTest(user_id=user_id), self.assertRaises(Unauthorized):
                self.check(user_id, ["svc-weekly-1205"])

    def test_identity_down_refuses(self):
        service = DocumentService(self.repo, DownIdentity(), clock=lambda: NOW)
        with self.assertRaises(IdentityUnavailable):
            service.check_many(BatchAccessRequest(auth=self.auth("ceo"), document_ids=["lab-eval-plan"]))

    def test_deleted_document_denied(self):
        self.repo.delete("svc-weekly-1205")
        self.assertFalse(self.check("svc-staff1", ["svc-weekly-1205"])["svc-weekly-1205"].allowed)


class ContentTest(StandInBase):
    def test_exact_and_unique_partial_title(self):
        result = self.content("svc-staff1", ["11월 월간 운영 보고서"])
        self.assertEqual(result.status, "ready")
        self.assertEqual(result.documents[0].document_id, "svc-monthly-1130")
        self.assertEqual(self.content("svc-staff1", ["파이썬 기초 강좌 성과"]).documents[0].document_id,
                         "svc-course-perf-python")

    def test_title_match_ignores_spacing_and_case(self):
        self.assertEqual(self.content("lab-lead", ["ai lab 모델비교 분석 보고서"]).status, "ready")

    def test_ambiguous_partial_title(self):
        self.assertEqual(self.content("svc-staff1", ["주간 업무 보고"]).status, "ready")  # 부서마다 하나씩
        self.assertEqual(self.content("svc-staff1", ["보고서"]).status, "ambiguous")

    def test_forbidden_title_is_no_match(self):
        self.assertEqual(self.content("ceo", ["영상 재생 장애 회고"]).status, "no_match")
        self.assertEqual(self.content("lab-staff1", ["11월 월간 운영 보고서"]).status, "no_match")

    def test_compare_needs_two_distinct_documents(self):
        result = self.content("svc-lead", ["11월 월간 운영 보고서", "서비스팀 주간 업무 보고"])
        self.assertEqual([d.document_id for d in result.documents], ["svc-monthly-1130", "svc-weekly-1205"])
        self.assertEqual(self.content("svc-lead", ["11월 월간 운영", "월간 운영 보고서"]).status, "ambiguous")
        self.assertEqual(self.content("svc-lead", ["11월 월간 운영 보고서", "없는 문서"]).status, "no_match")


class MetadataTest(StandInBase):
    def test_ceo_count_and_list_are_approved_only(self):
        self.assertEqual(self.metadata("ceo", operation="count").count, 8)
        records = self.metadata("ceo", operation="list").records
        self.assertTrue(all(r.status == APPROVED_STATUS for r in records))
        self.assertEqual(len(records), 8)

    def test_ceo_status_filter_cannot_probe_unapproved(self):
        for status in ("draft", "review", "rejected"):
            result = self.metadata("ceo", operation="count", status=status)
            self.assertEqual((result.status, result.count), ("ok", 0), status)

    def test_department_members_see_own_department(self):
        self.assertEqual(self.metadata("svc-staff2", operation="count").count, 10)
        self.assertEqual(self.metadata("lab-lead", operation="count").count, 6)
        self.assertEqual(self.metadata("svc-staff2", operation="count", status="review").count, 2)
        self.assertEqual(self.metadata("lab-lead", operation="count", status="rejected").count, 1)

    def test_author_name_resolution_stays_within_visible_documents(self):
        # 이도윤은 두 부서에 다 있다. 부서마다 자기 부서의 이도윤만 보인다.
        svc = self.metadata("svc-lead", operation="list", author="이도윤")
        self.assertEqual({r.document_id for r in svc.records},
                         {"svc-weekly-1205", "svc-release-1212", "svc-cs-1206", "lms-summary-1201", "lms-parent-l03-1201"})
        lab = self.metadata("lab-lead", operation="list", author="이도윤")
        self.assertEqual({r.document_id for r in lab.records}, {"lab-prompt-memo"})
        # LAB팀 이도윤은 승인 문서가 없으므로 대표에게는 이름이 모호하지 않다.
        self.assertEqual(self.metadata("ceo", operation="count", author="이도윤").count, 3)

    def test_author_of_another_department_counts_zero_not_clarify(self):
        result = self.metadata("lab-staff1", operation="count", author="김하늘")
        self.assertEqual((result.status, result.count), ("ok", 0))

    def test_ambiguous_name_within_visible_documents(self):
        extra = self.docs["lab-weekly-1205"].model_copy(update={"document_id": "lab-extra", "status": "confirmed",
                                                                "author_id": "lab-staff2"})
        self.repo.save(extra)
        self.assertEqual(self.metadata("ceo", operation="list", author="이도윤").status, "clarify")

    def test_me_and_kind_filters(self):
        self.assertEqual(self.metadata("svc-lead", operation="count", author="me").count, 3)
        self.assertEqual(self.metadata("ceo", operation="count", author="me").count, 0)
        self.assertEqual(self.metadata("ceo", operation="count", kind="lab_report").count, 1)

    def test_date_filters_use_kst(self):
        # 지난주 = 11/30(월) 이상 12/7(월) 미만. LAB 문서 6개 중 11/27 평가 계획서만 밖이다.
        self.assertEqual(self.metadata("lab-lead", operation="count", relative_period="last_week").count, 5)
        result = self.metadata("svc-staff1", operation="list", date_from="2026-12-05", date_to="2026-12-07")
        self.assertEqual({r.document_id for r in result.records}, {"svc-weekly-1205", "svc-cs-1206"})

    def test_list_is_newest_first_without_body(self):
        records = self.metadata("svc-lead", operation="list").records
        self.assertEqual(records, sorted(records, key=lambda r: (r.created_at, r.document_id), reverse=True))
        self.assertNotIn("content", records[0].model_dump())

    def test_large_list_asks_to_narrow(self):
        base = self.docs["svc-weekly-1205"]
        for i in range(100):
            self.repo.save(base.model_copy(update={"document_id": f"bulk-{i}", "title": f"대량 {i}"}))
        self.assertEqual(self.metadata("svc-staff1", operation="list").status, "clarify")
        self.assertEqual(self.metadata("svc-staff1", operation="count").count, 110)


class CeoLeakTest(StandInBase):
    """대표에게 가는 어떤 응답에도 미승인 문서의 ID·제목·본문이 들어가면 안 된다."""

    def test_unapproved_never_appears_for_ceo(self):
        hidden = [d for d in self.fixtures.documents if d.status != APPROVED_STATUS]
        self.assertTrue(hidden)
        outputs = [self.check("ceo", [d.document_id for d in hidden])]
        outputs += [self.content("ceo", [d.title]) for d in hidden]
        outputs += [self.metadata("ceo", operation="list", **q) for q in
                    ({}, {"status": "review"}, {"status": "rejected"}, {"title": "보고"}, {"author": "박서연"}, {"relative_period": "this_month"})]
        allowed = {k for k, v in outputs[0].items() if v.allowed}
        self.assertEqual(allowed, set())
        text = json.dumps([o.model_dump() if hasattr(o, "model_dump") else {} for o in outputs[1:]], ensure_ascii=False)
        for doc in hidden:
            self.assertNotIn(doc.document_id, text)
            self.assertNotIn(doc.title, text)
            self.assertNotIn(doc.content[:20], text)


class OutboxTest(StandInBase):
    """대역 outbox는 계약의 document.document.changed 봉투를 쌓는다."""

    def test_every_change_writes_a_contract_event(self):
        start = len(self.repo.outbox)
        self.assertEqual(start, len(self.fixtures.documents))
        self.assertTrue(all(row.event.payload.change == "created" for row in self.repo.outbox))
        doc = self.docs["svc-cs-1206"]
        self.repo.save(doc.model_copy(update={"version": doc.version + 1, "status": "review"}))
        self.repo.save(doc.model_copy(update={"version": doc.version + 2, "content": doc.content + " 추가"}))
        version = self.repo.delete("svc-cs-1206")
        rows = self.service.events(start)
        self.assertEqual([(r.event.payload.change, r.event.payload.version, r.event.payload.status,
                           r.event.payload.deleted) for r in rows],
                         [("status_changed", doc.version + 1, "review", False),
                          ("updated", doc.version + 2, "rejected", False),
                          ("deleted", version, "rejected", True)])
        self.assertEqual([r.seq for r in rows], [start + 1, start + 2, start + 3])

    def test_events_are_valid_contract_messages(self):
        ids = set()
        for row in self.repo.outbox:
            message = row.event.model_dump(by_alias=True)
            self.assertEqual(DocumentChangedEvent.model_validate(message), row.event)
            self.assertEqual((message["type"], message["version"], message["producer"]),
                             ("document.document.changed", 1, "document"))
            self.assertTrue(message["occurred_at"].endswith("+00:00") or message["occurred_at"].endswith("Z"))
            ids.add(row.event.event_id)
        self.assertEqual(len(ids), len(self.repo.outbox))

    def test_version_must_increase(self):
        doc = self.docs["svc-cs-1206"]
        with self.assertRaises(ValueError):
            self.repo.save(doc)

    def test_index_content_live_deleted_and_missing(self):
        live = self.service.index_content("lab-prompt-memo")
        doc = self.docs["lab-prompt-memo"]
        self.assertIsInstance(live, IndexContent)
        self.assertEqual((live.id, live.version, live.department_key, live.status, live.approved, live.deleted_at),
                         ("lab-prompt-memo", doc.version, "lab", "draft", False, None))
        self.assertEqual(live.text, doc.content)
        self.assertEqual(datetime.fromisoformat(live.updated_at), datetime.fromisoformat(doc.updated_at))
        self.assertTrue(self.service.index_content("lab-report-run12").approved)

        version = self.repo.delete("lab-prompt-memo")
        gone = self.service.index_content("lab-prompt-memo")
        self.assertEqual((gone.version, gone.text), (version, ""))
        self.assertIsNotNone(gone.deleted_at)
        self.assertIsNone(self.service.index_content("no-such-doc"))

    def test_events_paging(self):
        self.assertEqual(len(self.service.events(0, limit=5)), 5)
        self.assertEqual(self.service.events(0, limit=500)[-1].seq, len(self.repo.outbox))

    def test_document_list_for_reindex(self):
        seen, cursor = [], None
        while True:
            page = self.service.document_list(cursor=cursor, limit=5)
            self.assertIsInstance(page, DocumentListPage)
            self.assertLessEqual(len(page.items), 5)
            seen += page.items
            if page.next_cursor is None:
                break
            cursor = page.next_cursor
        self.assertEqual({i.id for i in seen}, set(self.docs))
        self.assertTrue(all(i.approved == (i.status == APPROVED_STATUS) for i in seen))

        self.repo.delete("lab-prompt-memo")
        everything = self.service.document_list(limit=500).items
        self.assertIsNotNone(next(i for i in everything if i.id == "lab-prompt-memo").deleted_at)
        live_only = self.service.document_list(include_deleted=False, limit=500).items
        self.assertNotIn("lab-prompt-memo", {i.id for i in live_only})

        newer = self.service.document_list(updated_after="2026-12-05T00:00:00Z", limit=500).items
        self.assertTrue(newer)
        self.assertTrue(all(datetime.fromisoformat(i.updated_at) > datetime.fromisoformat("2026-12-05T00:00:00+00:00")
                            for i in newer))


class LegacyStatusTest(unittest.TestCase):
    """예전 로컬 대역 DB에 남은 상태 값을 계약 값으로 바꾸는 표."""

    def test_maps_every_old_value_to_a_contract_value(self):
        self.assertEqual(LEGACY_STATUS, {"writing": "draft", "written": "draft", "review_waiting": "review",
                                         "reviewing": "review", "approved": "confirmed"})
        self.assertTrue(set(LEGACY_STATUS.values()) <= {"draft", "review", "confirmed", "rejected"})


if __name__ == "__main__":
    unittest.main()

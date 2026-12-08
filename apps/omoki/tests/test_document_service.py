import json
import unittest
from datetime import datetime

from common.contracts import (
    APPROVED_STATUS,
    BatchAccessRequest,
    ContentRequest,
    MetadataRequest,
)
from standins.document_service import KST, DocumentService, IdentityUnavailable, Unauthorized
from standins.records import load_fixtures
from standins.store import MemoryDocumentRepo, MemoryUserRepo, content_hash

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
        for status in ("writing", "written", "review_waiting", "reviewing"):
            result = self.metadata("ceo", operation="count", status=status)
            self.assertEqual((result.status, result.count), ("ok", 0), status)

    def test_department_members_see_own_department(self):
        self.assertEqual(self.metadata("svc-staff2", operation="count").count, 10)
        self.assertEqual(self.metadata("lab-lead", operation="count").count, 6)
        self.assertEqual(self.metadata("svc-staff2", operation="count", status="reviewing").count, 1)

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
                    ({}, {"status": "reviewing"}, {"title": "보고"}, {"author": "박서연"}, {"relative_period": "this_month"})]
        allowed = {k for k, v in outputs[0].items() if v.allowed}
        self.assertEqual(allowed, set())
        text = json.dumps([o.model_dump() if hasattr(o, "model_dump") else {} for o in outputs[1:]], ensure_ascii=False)
        for doc in hidden:
            self.assertNotIn(doc.document_id, text)
            self.assertNotIn(doc.title, text)
            self.assertNotIn(doc.content[:20], text)


class OutboxTest(StandInBase):
    def test_every_change_writes_an_event(self):
        start = len(self.repo.outbox)
        self.assertEqual(start, len(self.fixtures.documents))
        doc = self.docs["svc-cs-1206"]
        self.repo.save(doc.model_copy(update={"version": doc.version + 1, "status": "review_waiting"}))
        version = self.repo.delete("svc-cs-1206")
        events = self.service.events(start)
        self.assertEqual([(e.event_type, e.version) for e in events],
                         [("upserted", doc.version + 1), ("deleted", version)])

    def test_version_must_increase(self):
        doc = self.docs["svc-cs-1206"]
        with self.assertRaises(ValueError):
            self.repo.save(doc)

    def test_index_source_live_and_deleted(self):
        live = self.service.index_source("lab-prompt-memo")
        self.assertFalse(live.deleted)
        self.assertEqual((live.department, live.status), ("lab", "writing"))
        self.repo.delete("lab-prompt-memo")
        gone = self.service.index_source("lab-prompt-memo")
        self.assertTrue(gone.deleted)
        self.assertEqual(gone.content, "")
        self.assertIsNone(self.service.index_source("no-such-doc"))

    def test_events_paging(self):
        self.assertEqual(len(self.service.events(0, limit=5)), 5)
        self.assertEqual(self.service.events(0, limit=500)[-1].event_id, len(self.repo.outbox))


if __name__ == "__main__":
    unittest.main()

import copy
import json
import unittest
from itertools import product

from pydantic import ValidationError

from common.contracts import UserFacts
from standins.policy import can_view, visible_documents
from standins.records import FIXTURE_DIR, DocumentRecord, FixtureSet, load_fixtures

# 계약 contracts/specs/document.md의 DocumentStatus (화면 표시: 작성·검토·확정·반려)
STATUSES = ["draft", "review", "confirmed", "rejected"]


def user(role, department, active=True):
    return UserFacts(user_id="u", name="사람", role=role, department=department, active=active)


def doc(department="service", status="draft", kind="general"):
    return DocumentRecord(document_id="d", department=department, kind=kind, status=status, title="문서",
                          author_id="a", created_at="2026-12-01T09:00:00+09:00",
                          updated_at="2026-12-01T09:00:00+09:00", version=1, content="본문")


class PolicyMatrixTest(unittest.TestCase):
    """역할 × 부서 × 상태의 모든 조합을 v8 규칙과 대조한다."""

    def test_matrix(self):
        viewers = [("STAFF", "service"), ("STAFF", "lab"), ("LEAD", "service"), ("LEAD", "lab"), ("ADMIN", None)]
        for (role, user_dept), doc_dept, status in product(viewers, ["service", "lab"], STATUSES):
            if role == "ADMIN":
                expected = status == "confirmed"
            else:
                expected = user_dept == doc_dept
            with self.subTest(role=role, user_dept=user_dept, doc_dept=doc_dept, status=status):
                self.assertEqual(can_view(user(role, user_dept), doc(doc_dept, status)), expected)

    def test_inactive_sees_nothing(self):
        for role, department in [("STAFF", "service"), ("LEAD", "lab")]:
            for status in STATUSES:
                self.assertFalse(can_view(user(role, department, active=False), doc(department, status)))
        self.assertFalse(can_view(user("ADMIN", None, active=False), doc("service", "confirmed")))

    def test_structured_documents_follow_same_rule(self):
        report = doc("lab", "confirmed", "lab_report")
        self.assertTrue(can_view(user("ADMIN", None), report))
        self.assertTrue(can_view(user("STAFF", "lab"), report))
        self.assertFalse(can_view(user("LEAD", "service"), report))

    def test_course_report_belongs_to_service(self):
        report = doc("service", "confirmed", "lms_course")
        self.assertTrue(can_view(user("STAFF", "service"), report))
        self.assertTrue(can_view(user("ADMIN", None), report))
        self.assertFalse(can_view(user("STAFF", "lab"), report))
        with self.assertRaises(ValidationError):
            doc("lab", "confirmed", "lms_course")
        with self.assertRaises(ValidationError):
            doc("service", "draft", "lms_course")

    def test_old_status_keys_are_rejected(self):
        for old in ("writing", "written", "review_waiting", "reviewing", "approved", "작성", "검토", "확정", "반려"):
            with self.assertRaises(ValidationError):
                doc("service", old)


class FixturePolicyTest(unittest.TestCase):
    """공유 가상 데이터의 기대 조회 결과를 손으로 적어 둔 것."""

    @classmethod
    def setUpClass(cls):
        cls.fixtures = load_fixtures()
        cls.users = {u.user_id: u for u in cls.fixtures.users}

    def visible(self, user_id):
        return {d.document_id for d in visible_documents(self.users[user_id], self.fixtures.documents)}

    def test_ceo_sees_only_approved_documents(self):
        self.assertEqual(self.visible("ceo"), {
            "svc-weekly-1205", "svc-course-perf-python", "svc-consent-1130", "svc-monthly-1130",
            "lms-summary-1201", "lms-parent-l03-1201", "lab-eval-plan", "lab-report-run12",
        })

    def test_service_members_see_all_service_documents(self):
        expected = {
            "svc-weekly-1205", "svc-course-perf-python", "svc-incident-video", "svc-release-1212",
            "svc-course-plan-ai", "svc-cs-1206", "svc-consent-1130", "svc-monthly-1130",
            "lms-summary-1201", "lms-parent-l03-1201",
        }
        for user_id in ("svc-lead", "svc-staff1", "svc-staff2"):
            self.assertEqual(self.visible(user_id), expected)

    def test_lab_members_see_all_lab_documents(self):
        expected = {"lab-eval-plan", "lab-report-run12", "lab-weekly-1205", "lab-prompt-memo",
                    "lab-meeting-1202", "lab-analysis-quiz"}
        for user_id in ("lab-lead", "lab-staff1", "lab-staff2"):
            self.assertEqual(self.visible(user_id), expected)

    def test_inactive_user_sees_nothing(self):
        self.assertEqual(self.visible("svc-inactive"), set())

    def test_fixture_covers_every_status_in_both_departments(self):
        for department in ("service", "lab"):
            statuses = {d.status for d in self.fixtures.documents if d.department == department}
            self.assertEqual(statuses, set(STATUSES), department)
        self.assertEqual({d.kind for d in self.fixtures.documents},
                         {"general", "lms_summary", "lms_parent", "lab_report"})

    def test_same_name_in_two_departments_exists(self):
        names = [u.name for u in self.fixtures.users]
        self.assertTrue(any(names.count(n) > 1 for n in names))

    def test_fixture_has_no_email_addresses(self):
        text = (FIXTURE_DIR / "documents.json").read_text(encoding="utf-8")
        self.assertNotIn("@", text)


class FixtureValidationTest(unittest.TestCase):
    def setUp(self):
        self.data = {name: json.loads((FIXTURE_DIR / f"{name}.json").read_text(encoding="utf-8"))
                     for name in ("users", "documents")}

    def broken(self, mutate):
        data = copy.deepcopy(self.data)
        mutate(data)
        with self.assertRaises(ValidationError):
            FixtureSet.model_validate(data, strict=False)

    def test_structured_document_must_be_approved(self):
        def mutate(d):
            next(x for x in d["documents"] if x["kind"] == "lab_report")["status"] = "draft"
        self.broken(mutate)

    def test_structured_document_belongs_to_its_department(self):
        def mutate(d):
            target = next(x for x in d["documents"] if x["kind"] == "lms_summary")
            target["department"], target["author_id"] = "lab", "lab-staff1"
        self.broken(mutate)

    def test_author_must_be_in_document_department(self):
        def mutate(d):
            next(x for x in d["documents"] if x["department"] == "service")["author_id"] = "lab-staff1"
        self.broken(mutate)

    def test_ceo_cannot_author(self):
        def mutate(d):
            d["documents"][0]["author_id"] = "ceo"
        self.broken(mutate)

    def test_exactly_one_ceo(self):
        def mutate(d):
            d["users"].append({"user_id": "ceo2", "name": "다른 관리자", "role": "ADMIN", "department": None, "active": True})
        self.broken(mutate)

    def test_duplicate_ids_rejected(self):
        self.broken(lambda d: d["documents"].append(copy.deepcopy(d["documents"][0])))
        self.broken(lambda d: d["users"].append(copy.deepcopy(d["users"][1])))

    def test_timestamps_need_timezone(self):
        def mutate(d):
            d["documents"][0]["created_at"] = "2026-12-01T09:00:00"
        self.broken(mutate)


if __name__ == "__main__":
    unittest.main()

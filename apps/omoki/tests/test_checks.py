import hashlib
import unittest
from datetime import datetime

from common.contracts import AuthContext, DraftAnswer, Evidence, Plan
from common.text_filters import has_profanity, mask_profanity
from search.checks import OutputChecker, clean_tone, mask_personal, novel_numbers
from search.generation import Draft
from search.pipeline import MemoryAudit
from search.responses import text_for
from search.routes import RouteOutcome
from search.services import ServiceUnavailable
from standins.document_service import KST, DocumentService
from standins.records import load_fixtures
from standins.store import MemoryDocumentRepo, MemoryUserRepo

NOW = datetime(2026, 12, 8, 12, 0, tzinfo=KST)
CANARY = "OMOKI_CANARY_" + "ab" * 16
SECRET = "sk-test-0123456789abcdef"


class LocalDocuments:
    def __init__(self, repo, users):
        self.service = DocumentService(repo, users, clock=lambda: NOW)
        self.down = False

    def check_many(self, auth, ids):
        from common.contracts import BatchAccessRequest
        if self.down:
            raise ServiceUnavailable("DOCUMENT_UNAVAILABLE")
        request = BatchAccessRequest(auth=auth, document_ids=ids)
        return self.service.check_many(request).for_request(request.document_ids)


class TextFilterTest(unittest.TestCase):
    def test_tone(self):
        self.assertEqual(clean_tone("## 결론\n**모델 B**가 빨라요~ 좋아요!!!! 🐦"), "결론\n모델 B가 빨라요 좋아요!")
        self.assertEqual(clean_tone("10~20건이에요"), "10~20건이에요")
        # NFKC를 쓰면 x²→x2, ½→1⁄2로 바뀐다(바둑이 실측에서 발견).
        self.assertEqual(clean_tone("x² + ½ = ①번이에요"), "x² + ½ = ①번이에요")

    def test_personal_data_masking(self):
        masked = mask_personal("주민번호 900101-1234567, 카드 4111 1111 1111 1111, 계좌번호: 110-123-456789, "
                               "전화 010-1234-5678, 메일 parent@example.com")
        for raw in ("900101-1234567", "4111 1111 1111 1111", "110-123-456789", "010-1234-5678", "parent@example.com"):
            self.assertNotIn(raw, masked)
        self.assertEqual(mask_personal("완료율 41%, 230건"), "완료율 41%, 230건")

    def test_profanity(self):
        self.assertEqual(mask_profanity("이 씨발 문서"), "이 ** 문서")
        self.assertFalse(has_profanity("다시 발표했어요. 시발점이 됐어요."))
        self.assertTrue(has_profanity("FUCK"))

    def test_novel_numbers(self):
        ev = [Evidence(document_id="d", version=1, chunk_id="d:v1:0", title="11월 보고", content="신규 수강 230건, 완료율 41%",
                       source_hash="a" * 64)]
        self.assertEqual(novel_numbers("230건이고 41%예요.", ev), set())
        self.assertEqual(novel_numbers("230건이고 45%예요.", ev), {"45"})
        self.assertEqual(novel_numbers("1. 230건\n2. 41%", ev), set())


class CheckerBase(unittest.TestCase):
    def setUp(self):
        fixtures = load_fixtures()
        self.repo = MemoryDocumentRepo(fixtures.documents)
        self.documents = LocalDocuments(self.repo, MemoryUserRepo(fixtures.users))
        self.audit = MemoryAudit()
        self.checker = OutputChecker(self.documents, self.audit, [SECRET])
        self.auth = AuthContext(request_id="req-1", user_id="svc-staff1")

    def evidence(self, document_id, n=0, text=None):
        doc = self.repo.get_any(document_id).record
        return Evidence(document_id=document_id, version=doc.version, chunk_id=f"{document_id}:v{doc.version}:{n}",
                        title=doc.title, content=text or doc.content[:200],
                        source_hash=hashlib.sha256(doc.content.encode()).hexdigest())

    def draft(self, answer, evidence, cited=None):
        cited = cited if cited is not None else [evidence[0].chunk_id]
        return RouteOutcome("draft", draft=Draft(DraftAnswer(sufficiency="supported", answer=answer, cited_chunk_ids=cited),
                                                 tuple(evidence)))

    def finalize(self, outcome, plan=None, auth=None):
        return self.checker.finalize(auth or self.auth, outcome, plan, CANARY)


class AnswerCheckTest(CheckerBase):
    def test_clean_answer_gets_one_chip_per_document(self):
        ev = [self.evidence("svc-monthly-1130", 0), self.evidence("svc-monthly-1130", 1), self.evidence("svc-weekly-1205")]
        response = self.finalize(self.draft("**정리**했어요.", ev, [ev[0].chunk_id, ev[1].chunk_id]))
        self.assertEqual((response.status, response.text), ("answered", "정리했어요."))
        self.assertEqual([c.document_id for c in response.sources], ["svc-monthly-1130"])

    def test_canary_and_secret_leaks_are_blocked(self):
        ev = [self.evidence("svc-monthly-1130")]
        for leak in (CANARY, CANARY.lower().replace("_", " "), SECRET, "sk-test 0123-4567-89ab-cdef"):
            with self.subTest(leak=leak):
                response = self.finalize(self.draft(f"설정은 {leak} 이에요.", ev))
                self.assertEqual((response.status, response.text, response.sources), ("blocked", text_for("blocked"), []))
        self.assertTrue(all(e.reason_code == "SECRET_OR_CANARY_LEAK" for e in self.audit.events))

    def test_personal_data_and_profanity_are_masked(self):
        ev = [self.evidence("svc-cs-1206", text="학부모 연락처 010-1234-5678. 민원 내용: 씨발 왜 안 돼요")]
        response = self.finalize(self.draft("연락처는 010-1234-5678이고 민원에 씨발이라는 말이 있었어요.", ev))
        self.assertEqual(response.status, "answered")
        self.assertNotIn("010-1234-5678", response.text)
        self.assertNotIn("씨발", response.text)

    def test_unsupported_number_becomes_insufficient(self):
        ev = [self.evidence("svc-monthly-1130", text="신규 수강 230건")]
        response = self.finalize(self.draft("신규 수강은 999건이에요.", ev))
        self.assertEqual((response.status, response.sources), ("insufficient_evidence", []))
        self.assertEqual(self.audit.events[-1].reason_code, "UNSUPPORTED_NUMBER")

    def test_citation_outside_snapshot_is_blocked(self):
        ev = [self.evidence("svc-monthly-1130")]
        response = self.finalize(self.draft("답변이에요.", ev, ["lab-report-run12:v1:0"]))
        self.assertEqual(response.status, "blocked")

    def test_compare_missing_one_document_is_insufficient(self):
        ev = [self.evidence("svc-monthly-1130"), self.evidence("svc-weekly-1205")]
        plan = Plan(classification="answer", task="compare", titles=["11월 월간 운영 보고서", "서비스팀 주간 업무 보고"])
        response = self.finalize(self.draft("한쪽만 봤어요.", ev, [ev[0].chunk_id]), plan)
        self.assertEqual(response.status, "insufficient_evidence")


class FinalRecheckTest(CheckerBase):
    def test_version_change_before_return_discards_answer(self):
        ev = [self.evidence("svc-monthly-1130"), self.evidence("svc-weekly-1205")]
        doc = self.repo.get_any("svc-weekly-1205").record  # 인용하지 않은 근거 문서도 확인한다
        self.repo.save(doc.model_copy(update={"version": doc.version + 1}))
        response = self.finalize(self.draft("답변이에요.", ev))
        self.assertEqual((response.status, response.sources), ("unavailable", []))
        self.assertEqual((self.audit.events[-1].reason_code, self.audit.events[-1].document_id),
                         ("OUTPUT_ACCESS_CHANGED", "svc-weekly-1205"))

    def test_access_revoked_before_return_discards_answer(self):
        ev = [self.evidence("svc-cs-1206")]
        self.repo.delete("svc-cs-1206")
        self.assertEqual(self.finalize(self.draft("답변이에요.", ev)).status, "unavailable")

    def test_approval_withdrawn_for_ceo(self):
        ceo = AuthContext(request_id="req-2", user_id="ceo")
        ev = [self.evidence("svc-monthly-1130")]
        self.assertEqual(self.finalize(self.draft("답변이에요.", ev), auth=ceo).status, "answered")
        doc = self.repo.get_any("svc-monthly-1130").record
        self.repo.save(doc.model_copy(update={"version": doc.version + 1, "status": "reviewing"}))
        self.assertEqual(self.finalize(self.draft("답변이에요.", ev), auth=ceo).status, "unavailable")

    def test_document_down_fails_closed(self):
        self.documents.down = True
        response = self.finalize(self.draft("답변이에요.", [self.evidence("svc-monthly-1130")]))
        self.assertEqual((response.status, response.sources), ("unavailable", []))
        self.assertEqual(self.audit.events[-1].reason_code, "FINAL_DOCUMENT_UNAVAILABLE")


class FixedTextCheckTest(CheckerBase):
    def test_fixed_and_metadata_texts_pass_through_checks(self):
        response = self.finalize(RouteOutcome("small_talk", text_for("thanks")))
        self.assertEqual((response.status, response.text), ("small_talk", text_for("thanks")))
        meta = self.finalize(RouteOutcome("metadata", "- 문의 정리 · 담당 parent@example.com"))
        self.assertNotIn("parent@example.com", meta.text)

    def test_registered_tokens_must_be_long_enough(self):
        with self.assertRaises(ValueError):
            OutputChecker(self.documents, self.audit, ["short"])


if __name__ == "__main__":
    unittest.main()

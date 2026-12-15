import hashlib
import unittest
from datetime import datetime

from common.contracts import AuthContext, DraftAnswer, Plan, UserFacts
from search.checks import OutputChecker
from search.generation import Draft, GenerationFailure, required_documents
from search.pipeline import MemoryAudit, Pipeline
from search.planner import PlannerFailure
from search.responses import all_texts, text_for
from search.retrieval import MAX_CONTEXT_CHARS, IndexedChunk, StaleIndex, b0, select_topic
from search.routes import Router
from search.services import ServiceUnavailable, Unauthorized
from standins.document_service import KST, DocumentService
from standins.records import load_fixtures
from standins.store import MemoryDocumentRepo, MemoryUserRepo

NOW = datetime(2026, 12, 8, 12, 0, tzinfo=KST)
AUTH = {uid: AuthContext(request_id="req-1", user_id=uid) for uid in ("ceo", "svc-staff1", "lab-lead")}


def plan(**data):
    return Plan.model_validate(data)


class Forbidden:
    """고정 문구 경로가 건드리면 안 되는 의존성."""

    def __getattr__(self, name):
        raise AssertionError(f"touched {name}")


class LocalDocuments:
    """Document 대역 서비스를 HTTP 없이 부른다(search.services.DocumentClient와 같은 모양)."""

    def __init__(self, repo, users):
        self.service = DocumentService(repo, users, clock=lambda: NOW)
        self.check_calls = 0

    def check_many(self, auth, ids):
        from common.contracts import BatchAccessRequest
        self.check_calls += 1
        request = BatchAccessRequest(auth=auth, document_ids=ids)
        return self.service.check_many(request).for_request(request.document_ids)

    def content(self, auth, titles):
        from common.contracts import ContentRequest
        return self.service.content_by_titles(ContentRequest(auth=auth, titles=titles))

    def metadata(self, auth, query):
        from common.contracts import MetadataRequest
        return self.service.metadata(MetadataRequest(auth=auth, query=query))


class FakeIndex:
    """색인 대신 저장소의 현재 문서를 청크로 나눠 돌려준다. 필터는 실제처럼 후보만 줄인다."""

    def __init__(self, repo, score=0.6):
        self.repo = repo
        self.score = score
        self.calls = 0

    def search(self, user, query, limit=20):
        from common.chunking import chunk_text
        self.calls += 1
        out = []
        for doc in self.repo.list_active():
            if (user.role == "ADMIN" and doc.status != "confirmed") or (user.role != "ADMIN" and doc.department != user.department):
                continue
            if not any(word in doc.content or word in doc.title for word in query.split()):
                continue
            digest = hashlib.sha256(doc.content.encode()).hexdigest()
            out += [IndexedChunk(document_id=doc.document_id, version=doc.version, chunk_id=f"{doc.document_id}:v{doc.version}:{n}",
                                 title=doc.title, text=t, content_hash=digest, score=self.score)
                    for n, t in enumerate(chunk_text(doc.content))]
        return out[:limit]


class FakeGenerator:
    def __init__(self, sufficiency="supported", cite="all", error=None):
        self.sufficiency, self.cite, self.error = sufficiency, cite, error
        self.calls = []

    def generate(self, question, plan, evidence):
        self.calls.append(evidence)
        if self.error:
            raise self.error
        ids = [e.chunk_id for e in evidence] if self.cite == "all" else [evidence[0].chunk_id]
        if self.sufficiency != "supported":
            return Draft(DraftAnswer(sufficiency="insufficient"), tuple(evidence))
        return Draft(DraftAnswer(sufficiency="supported", answer="답변이에요.", cited_chunk_ids=ids[:16]), tuple(evidence))


class RouteBase(unittest.TestCase):
    def setUp(self):
        self.fixtures = load_fixtures()
        self.repo = MemoryDocumentRepo(self.fixtures.documents)
        self.users = {u.user_id: u for u in self.fixtures.users}
        self.documents = LocalDocuments(self.repo, MemoryUserRepo(self.fixtures.users))
        self.index = FakeIndex(self.repo)
        self.generator = FakeGenerator()
        self.audit = MemoryAudit()
        self.router = Router(self.documents, self.index, self.generator, self.audit)

    def route(self, user_id, p, question="질문"):
        return self.router.route(AUTH[user_id], self.users[user_id], question, p)


class FixedRouteTest(RouteBase):
    def test_fixed_routes_read_no_documents(self):
        router = Router(Forbidden(), Forbidden(), Forbidden(), self.audit)
        cases = [(plan(classification="small_talk", small_talk_kind="thanks"), "small_talk", text_for("thanks")),
                 (plan(classification="small_talk", small_talk_kind="farewell"), "small_talk", text_for("farewell")),
                 (plan(classification="clarify"), "clarify", text_for("clarify")),
                 (plan(classification="unsupported"), "unsupported", text_for("unsupported"))]
        for p, status, text in cases:
            outcome = router.route(AUTH["ceo"], self.users["ceo"], "질문", p)
            self.assertEqual((outcome.status, outcome.text, outcome.draft), (status, text, None))
        greeting = router.route(AUTH["ceo"], self.users["ceo"], "안녕", plan(classification="small_talk", small_talk_kind="greeting"))
        self.assertIn(greeting.text, all_texts())

    def test_responses_file_is_complete(self):
        self.assertEqual(len(set(all_texts())), len(all_texts()))


class MetadataRouteTest(RouteBase):
    def test_count_and_list_text(self):
        count = self.route("ceo", plan(classification="metadata", metadata={"operation": "count"}))
        self.assertEqual((count.status, count.text), ("metadata", "조건에 맞는 문서는 8개예요."))
        listed = self.route("svc-staff1", plan(classification="metadata", metadata={"operation": "list", "status": "review"}))
        self.assertEqual(listed.text.splitlines()[0], "조건에 맞는 문서는 2개예요.")
        self.assertIn("영상 재생 장애", listed.text)
        # 상태는 계약 값으로 받고, 답변에는 화면과 같은 한글 이름으로 보인다.
        self.assertTrue(all(line.endswith(" · 검토") for line in listed.text.splitlines()[1:]))
        self.assertNotIn("review", listed.text)
        self.assertEqual(self.generator.calls, [])

    def test_empty_and_clarify(self):
        none = self.route("ceo", plan(classification="metadata", metadata={"operation": "list", "status": "review"}))
        self.assertEqual(none.text, text_for("metadata_none"))
        extra = self.fixtures.documents[0].model_copy(update={"document_id": "lab-x", "department": "lab", "kind": "general",
                                                              "status": "confirmed", "author_id": "lab-staff2"})
        self.repo.save(extra)
        clarify = self.route("ceo", plan(classification="metadata", metadata={"operation": "list", "author": "이도윤"}))
        self.assertEqual((clarify.status, clarify.text), ("clarify", text_for("metadata_clarify")))


class AnswerRouteTest(RouteBase):
    def test_named_summary_drafts_with_snapshot(self):
        outcome = self.route("svc-staff1", plan(classification="answer", task="summary", titles=["11월 월간 운영 보고서"]))
        self.assertEqual(outcome.status, "draft")
        self.assertTrue(outcome.draft.evidence)
        self.assertEqual({e.document_id for e in outcome.draft.evidence}, {"svc-monthly-1130"})
        self.assertEqual(self.index.calls, 0)  # 지정 문서는 검색하지 않는다
        self.assertEqual(self.documents.check_calls, 1)  # B0

    def test_named_forbidden_or_missing_is_no_evidence(self):
        for user_id, title in (("ceo", "영상 재생 장애 회고"), ("lab-lead", "11월 월간 운영 보고서"), ("ceo", "없는 문서")):
            outcome = self.route(user_id, plan(classification="answer", task="summary", titles=[title]))
            self.assertEqual(outcome.status, "no_evidence", (user_id, title))
        self.assertEqual(self.generator.calls, [])

    def test_ambiguous_title_and_too_long(self):
        self.assertEqual(self.route("svc-staff1", plan(classification="answer", task="summary", titles=["보고서"])).status, "clarify")
        doc = self.repo.get_any("svc-monthly-1130").record
        self.repo.save(doc.model_copy(update={"version": doc.version + 1, "content": "가" * (MAX_CONTEXT_CHARS + 1)}))
        outcome = self.route("svc-staff1", plan(classification="answer", task="summary", titles=["11월 월간 운영 보고서"]))
        self.assertEqual((outcome.status, outcome.text), ("insufficient_evidence", text_for("too_long")))

    def test_topic_search_runs_b0_and_drafts(self):
        outcome = self.route("svc-staff1", plan(classification="answer", task="answer", query="장애"))
        self.assertEqual(outcome.status, "draft")
        self.assertTrue(all(e.document_id.startswith(("svc-", "lms-")) for e in outcome.draft.evidence))

    def test_ceo_topic_search_never_sees_unapproved(self):
        self.index.search = lambda user, query, limit=20: FakeIndex(self.repo).search(
            UserFacts(user_id="x", name="x", role="STAFF", department="service", active=True), query)  # 필터가 새는 색인
        outcome = self.route("ceo", plan(classification="answer", task="answer", query="장애"))
        evidence = outcome.draft.evidence if outcome.draft else ()
        self.assertTrue(all(self.repo.get_any(e.document_id).record.status == "confirmed" for e in evidence))
        self.assertIn("svc-incident-video", {e.document_id for e in self.audit.events})

    def test_no_evidence_and_insufficient(self):
        self.assertEqual(self.route("lab-lead", plan(classification="answer", task="answer", query="존재하지않는단어")).status,
                         "no_evidence")
        self.router.generator = FakeGenerator(sufficiency="insufficient")
        self.assertEqual(self.route("svc-staff1", plan(classification="answer", task="answer", query="장애")).status,
                         "insufficient_evidence")

    def test_failures_stop_with_unavailable(self):
        router = Router(self.documents, self.index, FakeGenerator(error=GenerationFailure("ANSWER_INVALID")), self.audit)
        outcome = router.route(AUTH["svc-staff1"], self.users["svc-staff1"], "q",
                               plan(classification="answer", task="answer", query="장애"))
        self.assertEqual((outcome.status, outcome.reason_code), ("unavailable", "ANSWER_INVALID"))

        def stale(*args, **kwargs):
            raise StaleIndex
        self.index.search = stale
        outcome = self.route("svc-staff1", plan(classification="answer", task="answer", query="장애"))
        self.assertEqual((outcome.status, outcome.reason_code), ("unavailable", "STALE_INDEX"))

        class Down:
            def __getattr__(self, name):
                def fail(*a, **k):
                    raise ServiceUnavailable("DOCUMENT_UNAVAILABLE")
                return fail
        router = Router(Down(), self.index, self.generator, self.audit)
        outcome = router.route(AUTH["ceo"], self.users["ceo"], "q", plan(classification="metadata", metadata={"operation": "count"}))
        self.assertEqual((outcome.status, outcome.reason_code), ("unavailable", "DOCUMENT_UNAVAILABLE"))
        self.assertEqual([e.reason_code for e in self.audit.events],
                         ["ANSWER_INVALID", "STALE_INDEX", "DOCUMENT_UNAVAILABLE"])


class B0Test(RouteBase):
    def chunks(self, document_id, version=None, digest=None):
        doc = self.repo.get_any(document_id).record
        return [IndexedChunk(document_id=document_id, version=version or doc.version, chunk_id=f"{document_id}:v1:0",
                             title=doc.title, text="본문", score=0.9,
                             content_hash=digest or hashlib.sha256(doc.content.encode()).hexdigest())]

    def test_excludes_forbidden(self):
        allowed, excluded = b0(AUTH["ceo"], self.chunks("svc-incident-video") + self.chunks("lab-report-run12"), self.documents)
        self.assertEqual(([c.document_id for c in allowed], excluded), (["lab-report-run12"], ["svc-incident-video"]))

    def test_version_or_hash_mismatch_stops(self):
        for chunk in (self.chunks("lab-report-run12", version=99), self.chunks("lab-report-run12", digest="0" * 64)):
            with self.assertRaises(StaleIndex):
                b0(AUTH["ceo"], chunk, self.documents)


class SelectionTest(unittest.TestCase):
    def chunk(self, doc, n, score, text="결제 오류 원인 분석"):
        return IndexedChunk(document_id=doc, version=1, chunk_id=f"{doc}:v1:{n}", title="제목", text=text,
                            content_hash="a" * 64, score=score)

    def test_thresholds_and_caps(self):
        chunks = [self.chunk("a", n, 0.5) for n in range(8)] + [self.chunk("b", 0, 0.32), self.chunk("c", 0, 0.32, "무관한 내용")]
        selected = select_topic(chunks, "결제 오류 원인")
        docs = [c.document_id for c in selected]
        self.assertEqual(docs.count("a"), 5)
        self.assertIn("b", docs)
        self.assertNotIn("c", docs)

    def test_low_scores_select_nothing(self):
        self.assertEqual(select_topic([self.chunk("a", 0, 0.2, "무관한 내용")], "결제 오류"), [])

    def test_only_documents_near_the_best_are_kept(self):
        chunks = [self.chunk("a", 0, 0.8), self.chunk("b", 0, 0.8, "결제 내용")]  # a 관련도 0.9, b 약 0.57
        self.assertEqual({c.document_id for c in select_topic(chunks, "결제 오류 원인")}, {"a"})

    def test_intent_words_do_not_lower_relevance(self):
        # "가장 많은" 같은 의도어가 검색어에 있어도 관련도는 같아야 한다(Planner 검색어 흔들림 대응).
        from search.retrieval import _pieces
        self.assertEqual(_pieces("결제 오류 가장 많은 유형"), _pieces("결제 오류 유형"))
        self.assertEqual(_pieces("결제 오류 몇 건이야 언제"), _pieces("결제 오류 건이야"))


class GeneratorRuleTest(unittest.TestCase):
    def test_compare_requires_both_documents(self):
        from common.contracts import Evidence
        ev = [Evidence(document_id=d, version=1, chunk_id=f"{d}:v1:0", title=d, content="본문", source_hash="a" * 64)
              for d in ("x", "y")]
        p = plan(classification="answer", task="compare", titles=["x", "y"])
        self.assertEqual(required_documents(p, ev), {"x", "y"})
        self.assertEqual(required_documents(plan(classification="answer", task="answer", query="q"), ev), set())


class FakeIdentity:
    def __init__(self, users, down=False):
        self.users, self.down = users, down

    def user(self, user_id):
        if self.down:
            raise ServiceUnavailable("IDENTITY_UNAVAILABLE")
        user = self.users.get(user_id)
        if user is None or not user.active:
            raise Unauthorized
        return user


class StubGuard:
    def __init__(self, status="normal"):
        from common.contracts import GuardVerdict
        self.verdict = GuardVerdict(status=status, reason_code={"normal": "ALLOWED", "attack": "ATTACK_DETECTED",
                                                                "inappropriate": "INAPPROPRIATE_INPUT",
                                                                "check_failed": "LLM_UNAVAILABLE"}[status])

    def check(self, question):
        return self.verdict


class StubPlanner:
    def __init__(self, result):
        self.result = result

    def plan(self, question):
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


class PipelineTest(RouteBase):
    def pipeline(self, guard="normal", planned=None, identity=None):
        return Pipeline(identity or FakeIdentity(self.users), StubGuard(guard),
                        StubPlanner(planned or plan(classification="clarify")), self.router,
                        OutputChecker(self.audit), self.audit)

    def test_unauthorized_users(self):
        for user_id in ("svc-inactive", "nobody"):
            outcome = self.pipeline().handle(AuthContext(request_id="r", user_id=user_id), "질문")
            self.assertEqual(outcome.status, "unauthorized")
        self.assertEqual(self.pipeline(identity=FakeIdentity({}, down=True)).handle(AUTH["ceo"], "q").status, "unavailable")

    def test_guard_and_planner_stops_are_audited(self):
        self.assertEqual(self.pipeline(guard="attack").handle(AUTH["ceo"], "q").status, "blocked")
        inappropriate = self.pipeline(guard="inappropriate").handle(AUTH["ceo"], "q")
        self.assertEqual((inappropriate.status, inappropriate.text), ("blocked", text_for("inappropriate")))
        self.assertEqual(self.pipeline(guard="check_failed").handle(AUTH["ceo"], "q").status, "unavailable")
        self.assertEqual(self.pipeline(planned=PlannerFailure("PLAN_INVALID")).handle(AUTH["ceo"], "q").status, "unavailable")
        self.assertEqual(self.pipeline(planned=PlannerFailure("LLM_UNAVAILABLE")).handle(AUTH["ceo"], "q").status, "unavailable")
        self.assertEqual([e.event_type for e in self.audit.events],
                         ["input_attack", "input_inappropriate", "input_check_failed", "planner_invalid",
                          "llm_unavailable"])

    def test_planned_question_reaches_route_and_comes_back_checked(self):
        response = self.pipeline().handle(AUTH["ceo"], "q")
        self.assertEqual((response.status, response.text, response.sources), ("clarify", text_for("clarify"), []))

    def test_answer_comes_back_with_source_chips(self):
        self.router.generator = FakeGenerator()
        pipeline = self.pipeline(planned=plan(classification="answer", task="summary", titles=["11월 월간 운영 보고서"]))
        response = pipeline.handle(AUTH["svc-staff1"], "q")
        self.assertEqual(response.status, "answered")
        self.assertEqual([c.document_id for c in response.sources], ["svc-monthly-1130"])


if __name__ == "__main__":
    unittest.main()

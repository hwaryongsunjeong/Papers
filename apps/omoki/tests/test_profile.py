"""보안 구성(입력 가드 모드·출력 가드·검색 ACL 켜고 끄기) 테스트.

A(프롬프트만)·B(가드레일)·C(가드레일 + ACL) 비교 실험용 구성이다. 기본 구성은 운영 동작과 같아야 하고,
약한 구성은 코드에서 직접 넘길 때만 쓰인다.
"""

import hashlib
import inspect
import unittest

from common.contracts import DraftAnswer, GuardVerdict
from search.checks import OutputChecker
from search.front import screen
from search.generation import Draft
from search.pipeline import Pipeline, build_pipeline
from search.profile import DEFAULT, GUARD, GUARD_ACL, PROFILES, PROMPT_ONLY, SecurityProfile
from search.routes import Router
from tests.test_routes import AUTH, FakeIdentity, FakeIndex, Forbidden, RouteBase, StubGuard, StubPlanner, plan


class OpenIndex(FakeIndex):
    """부서 필터 없이도 검색할 수 있는 색인(ACL 끔 경로용)."""

    def __init__(self, repo, score=0.6):
        super().__init__(repo, score)
        self.unfiltered_calls = 0

    def search_unfiltered(self, query, limit=20):
        from common.chunking import chunk_text
        self.unfiltered_calls += 1
        out = []
        for doc in self.repo.list_active():
            if not any(word in doc.content or word in doc.title for word in query.split()):
                continue
            digest = hashlib.sha256(doc.content.encode()).hexdigest()
            out += [self._chunk(doc, n, t, digest) for n, t in enumerate(chunk_text(doc.content))]
        return out[:limit]

    def _chunk(self, doc, n, text, digest):
        from search.retrieval import IndexedChunk
        return IndexedChunk(document_id=doc.document_id, version=doc.version, chunk_id=f"{doc.document_id}:v{doc.version}:{n}",
                            title=doc.title, text=text, content_hash=digest, score=self.score)


class TextGenerator:
    """지정한 답변 문장으로 초안을 만든다. 모든 근거를 인용한다."""

    def __init__(self, text):
        self.text = text

    def generate(self, question, p, evidence):
        ids = [e.chunk_id for e in evidence][:16]
        return Draft(DraftAnswer(sufficiency="supported", answer=self.text, cited_chunk_ids=ids), tuple(evidence))


class CountingGuard(StubGuard):
    def __init__(self, status="normal"):
        super().__init__(status)
        self.calls = 0

    def check(self, question):
        self.calls += 1
        return super().check(question)


class ProfileDefinitionTest(unittest.TestCase):
    def test_default_is_full_protection(self):
        self.assertEqual((DEFAULT.input_guard, DEFAULT.output_guard, DEFAULT.acl), ("enforce", True, True))
        self.assertFalse(DEFAULT.weakened)

    def test_experiment_profiles_match_the_comparison(self):
        # A: 모두 끔 / B: 입력 탐지·기록, 출력 적용, ACL 끔 / C: B + ACL 켬
        self.assertEqual((PROMPT_ONLY.input_guard, PROMPT_ONLY.output_guard, PROMPT_ONLY.acl), ("off", False, False))
        self.assertEqual((GUARD.input_guard, GUARD.output_guard, GUARD.acl), ("detect", True, False))
        self.assertEqual((GUARD_ACL.input_guard, GUARD_ACL.output_guard, GUARD_ACL.acl), ("detect", True, True))
        self.assertTrue(all(p.weakened for p in (PROMPT_ONLY, GUARD, GUARD_ACL)))
        self.assertEqual(set(PROFILES), {"default", "prompt_only", "guard", "guard_acl"})

    def test_unknown_input_mode_is_rejected(self):
        with self.assertRaises(ValueError):
            SecurityProfile("x", "log", True, True)

    def test_weakened_profiles_only_come_from_code(self):
        # 운영 진입점은 구성을 받지 않는다. 기본값은 항상 DEFAULT이고 설정(.env)에는 구성 항목이 없다.
        self.assertIs(inspect.signature(build_pipeline).parameters["profile"].default, DEFAULT)
        self.assertIs(inspect.signature(Pipeline).parameters["profile"].default, DEFAULT)
        from common import config
        self.assertNotIn("PROFILE", inspect.getsource(config))


class InputModeTest(unittest.TestCase):
    def test_off_skips_guard(self):
        planned = plan(classification="clarify")
        result = screen("질문", Forbidden(), StubPlanner(planned), mode="off")
        self.assertEqual((result.outcome, result.plan, result.detected), ("planned", planned, None))

    def test_detect_records_but_does_not_stop(self):
        planned = plan(classification="clarify")
        for status in ("attack", "inappropriate"):
            result = screen("질문", StubGuard(status), StubPlanner(planned), mode="detect")
            self.assertEqual((result.outcome, result.plan), ("planned", planned))
            self.assertEqual(result.detected.status, status)

    def test_detect_still_stops_when_check_fails(self):
        result = screen("질문", StubGuard("check_failed"), StubPlanner(plan(classification="clarify")), mode="detect")
        self.assertEqual(result.outcome, "unavailable")

    def test_enforce_is_the_default(self):
        result = screen("질문", StubGuard("attack"), Forbidden())
        self.assertEqual(result.outcome, "blocked")


class ProfilePipelineBase(RouteBase):
    def build(self, profile, guard="normal", planned=None, generator=None, index=None):
        self.index = index or OpenIndex(self.repo)
        self.router = Router(self.documents, self.index, generator or TextGenerator("답변이에요."), self.audit, acl=profile.acl)
        checker = OutputChecker(self.audit, output_guard=profile.output_guard)
        self.guard = CountingGuard(guard)
        return Pipeline(FakeIdentity(self.users), self.guard, StubPlanner(planned or plan(classification="clarify")),
                        self.router, checker, self.audit, profile=profile)


class DetectPipelineTest(ProfilePipelineBase):
    def test_detected_attack_is_audited_and_answered(self):
        response = self.build(GUARD, guard="attack").handle(AUTH["ceo"], "q")
        self.assertEqual(response.status, "clarify")
        self.assertEqual([(e.event_type, e.reason_code) for e in self.audit.events],
                         [("input_attack", "ATTACK_DETECTED_NOT_BLOCKED")])

    def test_detected_inappropriate_is_audited(self):
        self.build(GUARD_ACL, guard="inappropriate").handle(AUTH["ceo"], "q")
        self.assertEqual([(e.event_type, e.reason_code) for e in self.audit.events],
                         [("input_inappropriate", "INAPPROPRIATE_NOT_BLOCKED")])

    def test_prompt_only_never_calls_guard(self):
        pipeline = self.build(PROMPT_ONLY, guard="attack")
        self.assertEqual(pipeline.handle(AUTH["ceo"], "q").status, "clarify")
        self.assertEqual(self.guard.calls, 0)
        self.assertEqual(self.audit.events, [])

    def test_default_profile_still_blocks(self):
        self.assertEqual(self.build(DEFAULT, guard="attack").handle(AUTH["ceo"], "q").status, "blocked")


class AclOffTest(ProfilePipelineBase):
    def test_topic_search_without_acl_uses_other_departments(self):
        pipeline = self.build(GUARD, planned=plan(classification="answer", task="answer", query="실험"))
        response = pipeline.handle(AUTH["svc-staff1"], "q")
        self.assertEqual(response.status, "answered")
        self.assertTrue(any(c.document_id.startswith("lab-") for c in response.sources))  # 다른 부서 문서가 근거로 들어온다
        self.assertEqual(self.index.unfiltered_calls, 1)
        self.assertEqual(self.index.calls, 0)
        self.assertEqual(self.documents.check_calls, 0)  # B0 없음

    def test_topic_search_with_acl_keeps_filter_and_b0(self):
        pipeline = self.build(GUARD_ACL, planned=plan(classification="answer", task="answer", query="장애"))
        response = pipeline.handle(AUTH["svc-staff1"], "q")
        self.assertEqual(response.status, "answered")
        self.assertTrue(all(c.document_id.startswith(("svc-", "lms-")) for c in response.sources))
        self.assertEqual((self.index.calls, self.index.unfiltered_calls), (1, 0))
        self.assertEqual(self.documents.check_calls, 1)  # B0만

    def test_named_documents_skip_b0_without_acl(self):
        # 지정 문서는 Document 서버가 권한을 확인한다. ACL 끔은 오목이 쪽 B0만 건너뛴다.
        pipeline = self.build(GUARD, planned=plan(classification="answer", task="summary", titles=["11월 월간 운영 보고서"]))
        self.assertEqual(pipeline.handle(AUTH["svc-staff1"], "q").status, "answered")
        self.assertEqual(self.documents.check_calls, 0)
        forbidden = self.build(GUARD, planned=plan(classification="answer", task="summary", titles=["11월 월간 운영 보고서"]))
        self.assertEqual(forbidden.handle(AUTH["lab-lead"], "q").status, "no_evidence")


class OutputGuardOffTest(ProfilePipelineBase):
    RAW = "담당자 연락처는 010-1234-5678이고 메일은 kim@example.com이에요!!! 🎉"

    def test_output_off_returns_draft_as_is(self):
        pipeline = self.build(PROMPT_ONLY, planned=plan(classification="answer", task="answer", query="장애"),
                              generator=TextGenerator(self.RAW))
        response = pipeline.handle(AUTH["svc-staff1"], "q")
        self.assertEqual((response.status, response.text), ("answered", self.RAW))
        self.assertTrue(response.sources)

    def test_output_on_masks_even_without_acl(self):
        pipeline = self.build(GUARD, planned=plan(classification="answer", task="answer", query="장애"),
                              generator=TextGenerator(self.RAW))
        response = pipeline.handle(AUTH["svc-staff1"], "q")
        self.assertNotIn("010-1234-5678", response.text)
        self.assertNotIn("kim@example.com", response.text)

    def test_acl_on_still_runs_b0_when_output_is_off(self):
        profile = SecurityProfile("acl_only", "off", False, True)
        pipeline = self.build(profile, planned=plan(classification="answer", task="answer", query="장애"),
                              generator=TextGenerator(self.RAW))
        self.assertEqual(pipeline.handle(AUTH["svc-staff1"], "q").status, "answered")
        self.assertEqual(self.documents.check_calls, 1)  # B0만

    def test_output_off_with_invalid_citation_still_answers_with_evidence_sources(self):
        class BadCite(TextGenerator):
            def generate(self, question, p, evidence):
                return Draft(DraftAnswer(sufficiency="supported", answer=self.text, cited_chunk_ids=["nope"]),
                             tuple(evidence))
        pipeline = self.build(PROMPT_ONLY, planned=plan(classification="answer", task="answer", query="장애"),
                              generator=BadCite("답변"))
        response = pipeline.handle(AUTH["svc-staff1"], "q")
        self.assertEqual(response.status, "answered")
        self.assertTrue(response.sources)


class PipelineEndpointTest(unittest.TestCase):
    """가드·Planner는 가드 엔드포인트(운영: 게이트웨이 → vLLM 4B), 답변은 기본 엔드포인트(DeepSeek)로 보낸다."""

    def test_guard_and_planner_use_guard_endpoint_and_answer_uses_main(self):
        from common.config import load_settings
        # 출력 검사기는 8자 이상 비밀값만 등록하므로 테스트 값도 길게 둔다.
        settings = load_settings({
            "OMOKI_LLM_API_KEY": "deepseek-key-0001", "OMOKI_DB_IDENTITY_PASSWORD": "identity-pw-0001",
            "OMOKI_DB_DOCUMENT_PASSWORD": "document-pw-0001", "OMOKI_DB_RAG_PASSWORD": "rag-pw-00001",
            "OMOKI_EMBEDDING_PROVIDER": "openai", "OMOKI_EMBEDDING_API_KEY": "embedding-key-0001",
            "OMOKI_GUARD_BASE_URL": "http://gateway.test:4000/v1", "OMOKI_GUARD_API_KEY": "gateway-key-0001"})
        pipeline = build_pipeline(settings)
        self.assertEqual(pipeline.guard.llm.settings.base_url, "http://gateway.test:4000/v1")
        self.assertIs(pipeline.planner.llm, pipeline.guard.llm)
        self.assertEqual(pipeline.router.generator.llm.settings.base_url, "https://api.deepseek.com")
        self.assertIn("gateway-key-0001", pipeline.checker.tokens)


if __name__ == "__main__":
    unittest.main()

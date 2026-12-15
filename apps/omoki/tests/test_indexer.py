import hashlib
import unittest
from datetime import datetime

from common.chunking import CHUNK_SIZE, chunk_text
from indexer.consumer import MAX_ATTEMPTS, Indexer, chunk_id
from indexer.qdrant_index import IndexUnavailable, Point
from indexer.source import QueueMessage, SourceUnavailable
from indexer.state import LEGACY_DOC_STATUS, RAG_TABLES, MemoryState
from standins.document_service import KST, DocumentService
from standins.events import OutboxRow
from standins.records import load_fixtures
from standins.store import MemoryDocumentRepo, MemoryUserRepo

NOW = datetime(2026, 12, 8, 12, 0, tzinfo=KST)


class FakeEmbedder:
    def __init__(self):
        self.calls = 0

    def embed(self, texts):
        self.calls += 1
        return [[b / 255 for b in hashlib.sha256(t.encode()).digest()[:8]] for t in texts]


class MemoryIndex:
    def __init__(self):
        self.points: dict[str, Point] = {}
        self.down = False
        self.payload_updates = 0

    def _check(self):
        if self.down:
            raise IndexUnavailable("down")

    def current(self, document_id):
        self._check()
        chunks = sorted(self.of(document_id), key=lambda p: p.payload["chunk_no"])
        return chunks[0].payload if chunks else None

    def update_payload(self, document_id, fields):
        self._check()
        self.payload_updates += 1
        for key in [k for k, p in self.points.items() if p.payload["document_id"] == document_id]:
            point = self.points[key]
            self.points[key] = Point(point.chunk_id, point.vector, {**point.payload, **fields})

    def replace_document(self, document_id, version, points):
        self._check()
        for point in points:
            self.points[point.chunk_id] = point
        for key in [k for k, p in self.points.items()
                    if p.payload["document_id"] == document_id and p.payload["version"] != version]:
            del self.points[key]

    def delete_document(self, document_id):
        self._check()
        for key in [k for k, p in self.points.items() if p.payload["document_id"] == document_id]:
            del self.points[key]

    def of(self, document_id):
        return [p for p in self.points.values() if p.payload["document_id"] == document_id]


class RepoSource:
    """Document 대역 서비스를 HTTP 대신 직접 호출한다. HttpDocumentSource와 같은 계약 타입을 돌려준다."""

    def __init__(self, repo, users):
        self.service = DocumentService(repo, users, clock=lambda: NOW)
        self.down = False
        self.broken: set[str] = set()

    def events(self, after_event_id, limit=100):
        if self.down:
            raise SourceUnavailable("down")
        return [QueueMessage(row.seq, row.event) for row in self.service.events(after_event_id, limit)]

    def documents(self, cursor=None, limit=500):
        if self.down:
            raise SourceUnavailable("down")
        return self.service.document_list(include_deleted=False, cursor=cursor, limit=limit)

    def index_content(self, document_id):
        if self.down:
            raise SourceUnavailable("down")
        if document_id in self.broken:
            raise ValueError("bad data")
        return self.service.index_content(document_id)


class IndexerBase(unittest.TestCase):
    def setUp(self):
        self.fixtures = load_fixtures()
        self.docs = {d.document_id: d for d in self.fixtures.documents}
        self.repo = MemoryDocumentRepo(self.fixtures.documents)
        self.source = RepoSource(self.repo, MemoryUserRepo(self.fixtures.users))
        self.index = MemoryIndex()
        self.embedder = FakeEmbedder()
        self.state = MemoryState()
        self.indexer = Indexer(self.source, self.index, self.embedder, self.state)

    def bump(self, document_id, **update):
        current = self.repo.get_any(document_id).record
        new = current.model_copy(update={"version": current.version + 1, **update})
        self.repo.save(new)
        return new


class ChunkingTest(unittest.TestCase):
    def test_short_text_is_one_chunk(self):
        self.assertEqual(chunk_text("  짧은 본문.  "), ["짧은 본문."])
        self.assertEqual(chunk_text(""), [])

    def test_long_text_is_bounded_overlapping_and_complete(self):
        text = "".join(f"{i}번째 문장입니다. " for i in range(200))
        chunks = chunk_text(text)
        self.assertGreater(len(chunks), 1)
        self.assertTrue(all(len(c) <= CHUNK_SIZE for c in chunks))
        for i in range(200):
            self.assertTrue(any(f"{i}번째 문장" in c for c in chunks), i)

    def test_text_without_breaks_still_advances(self):
        chunks = chunk_text("가" * 1000)
        self.assertTrue(all(len(c) <= CHUNK_SIZE for c in chunks))
        self.assertEqual(sum(len(c) for c in chunks) - 40 * (len(chunks) - 1), 1000)

    def test_rejects_bad_settings_and_huge_documents(self):
        with self.assertRaises(ValueError):
            chunk_text("본문", size=100, overlap=60)
        with self.assertRaises(ValueError):
            chunk_text("가" * 100_000)


class InitialIndexTest(IndexerBase):
    def test_all_documents_indexed_with_payload(self):
        result = self.indexer.drain()
        self.assertEqual((result.indexed, result.stopped), (16, False))
        self.assertEqual(self.indexer.position, len(self.repo.outbox))
        self.assertEqual({p.payload["document_id"] for p in self.index.points.values()}, set(self.docs))
        for point in self.index.of("svc-incident-video"):
            doc = self.docs["svc-incident-video"]
            self.assertEqual(point.payload["department"], "service")
            self.assertFalse(point.payload["approved"])
            self.assertEqual(point.payload["version"], doc.version)
            self.assertEqual(point.payload["content_hash"], hashlib.sha256(doc.content.encode()).hexdigest())
        self.assertTrue(all(p.payload["approved"] for p in self.index.of("lab-report-run12")))

    def test_unapproved_documents_are_indexed_too(self):
        self.indexer.drain()
        statuses = {p.payload["status"] for p in self.index.points.values()}
        self.assertEqual(statuses, {"draft", "review", "confirmed", "rejected"})

    def test_chunk_ids_have_no_version_so_points_stay_put(self):
        self.indexer.drain()
        point = min(self.index.of("lab-eval-plan"), key=lambda p: p.payload["chunk_no"])
        self.assertEqual(point.chunk_id, chunk_id("lab-eval-plan", 0))
        self.assertEqual(point.chunk_id, "lab-eval-plan:0")
        before = {p.point_id for p in self.index.of("lab-eval-plan")}
        self.bump("lab-eval-plan", content=self.docs["lab-eval-plan"].content + " 끝에 한 문장.")
        self.indexer.drain()
        after = {p.point_id for p in self.index.of("lab-eval-plan")}
        self.assertTrue(before & after)  # 같은 번호의 청크는 같은 point를 덮어쓴다


class RagStateTest(IndexerBase):
    """rag.index_state·rag_inbox 기록(DB 스키마 v8 rag 스키마)."""

    def test_doc_status_stores_contract_values(self):
        """doc_status는 계약 값(draft/review/confirmed/rejected)을 그대로 저장한다(VARCHAR(10))."""
        self.indexer.drain()
        statuses = {self.state.document(doc_id).status for doc_id in self.docs}
        self.assertEqual(statuses, {"draft", "review", "confirmed", "rejected"})
        self.assertTrue(all(len(s) <= 10 for s in statuses))

    def test_legacy_korean_values_map_to_contract_values(self):
        """이전 로컬 DB의 한글 doc_status는 migrate가 계약 값으로 바꾼다."""
        self.assertEqual(LEGACY_DOC_STATUS, {"작성": "draft", "검토": "review", "확정": "confirmed", "반려": "rejected"})

    def test_index_state_after_initial_index(self):
        self.indexer.drain()
        doc = self.docs["svc-incident-video"]
        row = self.state.document("svc-incident-video")
        self.assertEqual((row.last_received_version, row.last_indexed_version, row.department, row.status,
                          row.deleted, row.index_status),
                         (doc.version, doc.version, "service", doc.status, False, "indexed"))

    def test_every_event_completes_once_in_inbox(self):
        self.indexer.drain()
        entries = [self.state.inbox(row.event.event_id) for row in self.repo.outbox]
        self.assertTrue(all(e.status == "completed" and e.failure_count == 0 for e in entries))
        first = self.repo.outbox[0].event
        self.assertEqual((entries[0].event_type, entries[0].source_service, entries[0].aggregate_version),
                         ("document.document.changed", "document", first.payload.version))

    def test_status_change_updates_state(self):
        self.indexer.drain()
        new = self.bump("svc-cs-1206", status="confirmed")
        self.indexer.drain()
        row = self.state.document("svc-cs-1206")
        self.assertEqual((row.status, row.last_indexed_version, row.last_received_version),
                         ("confirmed", new.version, new.version))

    def test_delete_marks_removed(self):
        self.indexer.drain()
        version = self.repo.delete("lab-meeting-1202")
        self.indexer.drain()
        row = self.state.document("lab-meeting-1202")
        self.assertEqual((row.deleted, row.index_status, row.last_indexed_version), (True, "removed", version))

    def test_received_version_rule(self):
        """R28.3: 마지막 수신 version 이하는 무시. 같은 version은 색인이 끝나지 않았을 때만 다시 받는다."""
        payload = self.repo.outbox[0].event.payload
        self.assertTrue(self.state.receive(payload))
        self.assertTrue(self.state.receive(payload))  # pending: 재시도 허용
        self.state.mark_indexed(payload.document_id, payload.version, payload.department_key, payload.status)
        self.assertFalse(self.state.receive(payload))
        older = payload.model_copy(update={"version": payload.version - 1}) if payload.version > 1 else None
        if older:
            self.assertFalse(self.state.receive(older))
        self.assertTrue(self.state.receive(payload.model_copy(update={"version": payload.version + 1})))


class FollowChangesTest(IndexerBase):
    def setUp(self):
        super().setUp()
        self.indexer.drain()

    def test_status_change_updates_payload_only(self):
        """인프라 답 7: 상태만 바뀐 문서는 다시 임베딩하지 않고 페이로드만 고친다."""
        calls, count = self.embedder.calls, len(self.index.of("svc-cs-1206"))
        new = self.bump("svc-cs-1206", status="confirmed")
        result = self.indexer.drain()
        self.assertEqual((result.relabeled, result.indexed), (1, 0))
        self.assertEqual(self.embedder.calls, calls)
        chunks = self.index.of("svc-cs-1206")
        self.assertEqual(len(chunks), count)
        self.assertTrue(all(p.payload["approved"] and p.payload["status"] == "confirmed"
                            and p.payload["version"] == new.version for p in chunks))

    def test_title_change_is_reembedded(self):
        calls = self.embedder.calls
        self.bump("svc-cs-1206", title="새 제목")
        result = self.indexer.drain()
        self.assertEqual((result.indexed, result.relabeled), (1, 0))
        self.assertGreater(self.embedder.calls, calls)
        self.assertTrue(all(p.payload["title"] == "새 제목" for p in self.index.of("svc-cs-1206")))

    def test_shorter_edit_removes_extra_chunks(self):
        self.bump("lab-eval-plan", content=self.docs["lab-eval-plan"].content + "\n\n긴 문단입니다. " * 60)
        self.indexer.drain()
        longer = len(self.index.of("lab-eval-plan"))
        new = self.bump("lab-eval-plan", content="짧아진 본문.")
        self.indexer.drain()
        chunks = self.index.of("lab-eval-plan")
        self.assertLess(len(chunks), longer)
        self.assertEqual({(p.payload["version"], p.payload["text"]) for p in chunks}, {(new.version, "짧아진 본문.")})

    def test_edit_replaces_old_version_chunks(self):
        before = len(self.index.of("lab-eval-plan"))
        new = self.bump("lab-eval-plan", content=self.docs["lab-eval-plan"].content + "\n\n추가된 문단입니다. " * 30)
        self.indexer.drain()
        chunks = self.index.of("lab-eval-plan")
        self.assertGreater(len(chunks), before)
        self.assertEqual({p.payload["version"] for p in chunks}, {new.version})

    def test_delete_removes_chunks(self):
        self.repo.delete("lab-meeting-1202")
        self.assertEqual(self.indexer.drain().deleted, 1)
        self.assertEqual(self.index.of("lab-meeting-1202"), [])
        self.assertTrue(self.state.document("lab-meeting-1202").deleted)

    def test_duplicate_events_do_no_work(self):
        calls = self.embedder.calls
        self.indexer.position = 0  # 모든 이벤트를 다시 재생: inbox가 완료된 이벤트를 걸러 낸다
        result = self.indexer.drain()
        self.assertEqual((result.indexed, result.skipped), (0, 16))
        self.assertEqual(self.embedder.calls, calls)


class ReindexTest(IndexerBase):
    """재색인은 outbox가 아니라 Document 문서 목록(GET /internal/v2/documents)을 기준으로 한다."""

    def test_reindex_covers_documents_without_events(self):
        self.repo.outbox.clear()  # outbox에 지난 이벤트가 남아 있지 않은 상황
        result = self.indexer.reindex(page_size=5)
        self.assertEqual((result.indexed, result.stopped), (16, False))
        self.assertEqual({p.payload["document_id"] for p in self.index.points.values()}, set(self.docs))
        self.assertEqual(self.state.document("lab-eval-plan").index_status, "indexed")

    def test_reindex_skips_deleted_and_later_events_do_no_work(self):
        self.repo.delete("lab-meeting-1202")
        result = self.indexer.reindex()
        self.assertEqual(result.indexed, 15)
        self.assertEqual(self.index.of("lab-meeting-1202"), [])
        calls = self.embedder.calls
        replay = self.indexer.drain()  # outbox에 남은 이벤트는 이미 반영한 version이라 건너뛴다
        self.assertEqual((replay.indexed, replay.relabeled), (0, 0))
        self.assertEqual(self.embedder.calls, calls)

    def test_reindex_stops_when_document_is_down(self):
        self.source.down = True
        self.assertTrue(self.indexer.reindex().stopped)


class OrderingTest(IndexerBase):
    def test_late_old_event_cannot_roll_back(self):
        self.indexer.drain()
        first = self.bump("svc-cs-1206", status="draft")
        second = self.bump("svc-cs-1206", status="review")
        events = self.repo.outbox[-2:]
        # 새 이벤트를 먼저, 옛 이벤트를 나중에 전달한다.
        self.repo.outbox[-2:] = [OutboxRow(events[0].seq, events[1].event), OutboxRow(events[1].seq, events[0].event)]
        result = self.indexer.drain()
        # 두 번 모두 상태만 바뀌었으므로 새 이벤트는 페이로드만 고치고, 옛 이벤트는 무시한다
        self.assertEqual((result.relabeled, result.skipped), (1, 1))
        self.assertEqual({(p.payload["version"], p.payload["status"]) for p in self.index.of("svc-cs-1206")},
                         {(second.version, "review")})
        self.assertGreater(second.version, first.version)

    def test_old_upsert_after_delete_does_not_resurrect(self):
        self.indexer.drain()
        self.bump("lab-analysis-quiz", status="draft")
        self.repo.delete("lab-analysis-quiz")
        # 인덱서가 뒤처진 상황: 옛 upsert를 먼저 보지만 원본은 이미 삭제됐다.
        result = self.indexer.drain()
        self.assertEqual((result.deleted, result.skipped), (1, 1))
        self.assertEqual(self.index.of("lab-analysis-quiz"), [])


class FailureTest(IndexerBase):
    def test_source_down_keeps_offset(self):
        self.source.down = True
        result = self.indexer.drain()
        self.assertTrue(result.stopped)
        self.assertEqual(self.indexer.position, 0)
        self.source.down = False
        self.assertEqual(self.indexer.drain().indexed, 16)

    def test_index_down_mid_batch_resumes_without_counting_attempts(self):
        self.indexer.poll_once(limit=3)
        self.index.down = True
        self.assertTrue(self.indexer.drain().stopped)
        self.assertEqual(self.indexer.position, 3)
        self.assertEqual(self.state.dead_letters(MAX_ATTEMPTS), [])
        # 일시적 오류는 실패 횟수를 세지 않는다
        self.assertEqual(self.state.inbox(self.repo.outbox[3].event.event_id).failure_count, 0)
        self.index.down = False
        self.assertEqual(self.indexer.drain().indexed, 13)

    def test_poison_event_goes_to_dead_letters_then_redrive(self):
        self.source.broken.add("svc-weekly-1205")
        results = [self.indexer.drain() for _ in range(MAX_ATTEMPTS)]
        self.assertTrue(all(r.stopped for r in results[:-1]))
        self.assertEqual(results[-1].dead, 1)
        self.assertEqual(self.indexer.position, len(self.repo.outbox))
        poison = next(r.event for r in self.repo.outbox if r.event.payload.document_id == "svc-weekly-1205")
        dead = self.state.dead_letters(MAX_ATTEMPTS)
        self.assertEqual([(d.event_id, d.failure_count, d.last_error_code) for d in dead],
                         [(poison.event_id, MAX_ATTEMPTS, "ValueError")])
        self.assertEqual(self.state.document("svc-weekly-1205").index_status, "failed")
        self.assertEqual(self.index.of("svc-weekly-1205"), [])
        self.assertEqual(len({p.payload["document_id"] for p in self.index.points.values()}), 15)

        self.source.broken.clear()
        self.assertEqual(self.indexer.redrive().indexed, 1)
        self.assertEqual(self.state.dead_letters(MAX_ATTEMPTS), [])
        self.assertEqual(self.state.document("svc-weekly-1205").index_status, "indexed")
        self.assertTrue(self.index.of("svc-weekly-1205"))

    def test_empty_document_goes_to_dead_letters(self):
        self.indexer.drain()
        self.bump("lab-eval-plan", content="   ")
        for _ in range(MAX_ATTEMPTS):
            self.indexer.drain()
        self.assertEqual(self.state.dead_letters(MAX_ATTEMPTS)[0].last_error_code, "ValueError")
        self.assertEqual(self.state.document("lab-eval-plan").index_status, "failed")

class RagSchemaTest(unittest.TestCase):
    """DDL이 DB 스키마 v8(docs/product/db-schema-v8.md, rag 스키마)의 컬럼과 같은지 본다."""

    def ddl(self, table):
        return next(s for s in RAG_TABLES if f"CREATE TABLE IF NOT EXISTS {table} " in s)

    def test_index_state_columns(self):
        ddl = self.ddl("index_state")
        for column in ("document_id CHAR(36) NOT NULL PRIMARY KEY", "last_received_version INT NOT NULL",
                       "last_indexed_version INT NULL", "dept_key VARCHAR(20) NOT NULL",
                       "doc_status VARCHAR(10) NOT NULL", "deletion_flag TINYINT(1) NOT NULL DEFAULT 0",
                       "index_status VARCHAR(10) NOT NULL", "indexed_at DATETIME(3) NULL",
                       "created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)",
                       "updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)",
                       "CHECK (index_status IN ('pending','indexed','failed','removed'))"):
            self.assertIn(column, ddl)
        self.assertNotIn("collection", ddl)

    def test_rag_inbox_columns(self):
        ddl = self.ddl("rag_inbox")
        for column in ("event_id CHAR(36) NOT NULL", "consumer_name VARCHAR(30) NOT NULL",
                       "event_type VARCHAR(50) NOT NULL", "source_service VARCHAR(30) NOT NULL",
                       "status VARCHAR(10) NOT NULL", "failure_count INT NOT NULL DEFAULT 0",
                       "last_error_code VARCHAR(50) NULL", "aggregate_version BIGINT NULL",
                       "source_updated_at DATETIME(3) NULL", "received_at DATETIME(3) NOT NULL",
                       "processed_at DATETIME(3) NULL", "PRIMARY KEY (event_id, consumer_name)",
                       "CHECK (status IN ('processing','completed','failed'))"):
            self.assertIn(column, ddl)
        # Append-only 성격의 Inbox는 updated_at을 두지 않는다(source_updated_at은 다른 컬럼)
        self.assertNotRegex(ddl, r"(?<!source_)updated_at")

    def test_only_schema_tables(self):
        self.assertEqual(len(RAG_TABLES), 2)


if __name__ == "__main__":
    unittest.main()

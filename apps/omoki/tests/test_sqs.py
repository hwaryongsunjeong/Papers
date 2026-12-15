import json
import unittest

from common.chunking import chunk_markdown
from common.contracts import IndexContent
from indexer.consumer import Indexer
from indexer.source import SourceUnavailable
from indexer.sqs import SqsConsumer
from indexer.state import MemoryState


class FakeSqsClient:
    def __init__(self, messages: list[dict]):
        self.messages = list(messages)
        self.deleted: list[str] = []
        self.extended: list[tuple[str, int]] = []

    def receive_message(self, QueueUrl, MaxNumberOfMessages, WaitTimeSeconds):
        batch = self.messages[:MaxNumberOfMessages]
        self.messages = self.messages[MaxNumberOfMessages:]
        return {"Messages": batch}

    def delete_message(self, QueueUrl, ReceiptHandle):
        self.deleted.append(ReceiptHandle)

    def change_message_visibility(self, QueueUrl, ReceiptHandle, VisibilityTimeout):
        self.extended.append((ReceiptHandle, VisibilityTimeout))


class FakeIndex:
    def __init__(self):
        self.docs: dict[str, dict] = {}

    def current(self, document_id):
        return self.docs.get(document_id)

    def update_payload(self, document_id, fields):
        if document_id in self.docs:
            self.docs[document_id].update(fields)

    def replace_document(self, document_id, version, points):
        self.docs[document_id] = dict(points[0].payload)

    def delete_document(self, document_id):
        self.docs.pop(document_id, None)


class FakeEmbedder:
    def embed(self, texts):
        return [[0.1, 0.2] for _ in texts]


class FakeSource:
    def __init__(self, content: IndexContent | None = None, fail: bool = False):
        self.content = content
        self.fail = fail

    def events(self, after_position, limit=100):
        return []

    def index_content(self, document_id):
        if self.fail:
            raise SourceUnavailable("DOCUMENT_UNAVAILABLE")
        return self.content

    def documents(self, cursor=None, limit=500):
        raise NotImplementedError


def _event_body(event_id: str, version: int = 1) -> str:
    return json.dumps({
        "event_id": event_id,
        "type": "document.document.changed",
        "version": 1,
        "occurred_at": "2026-12-15T00:00:00Z",
        "producer": "document",
        "payload": {
            "document_id": "doc-1",
            "version": version,
            "change": "created",
            "department_key": "service",
            "kind": "general",
            "status": "draft",
            "deleted": False,
        },
    })


def _content(version: int = 1) -> IndexContent:
    return IndexContent.model_validate({
        "id": "doc-1",
        "version": version,
        "department_key": "service",
        "kind": "general",
        "status": "draft",
        "approved": False,
        "title": "테스트 문서",
        "text": "본문 내용입니다.",
        "updated_at": "2026-12-15T00:00:00Z",
        "deleted_at": None,
    })


class SqsConsumerTest(unittest.TestCase):
    def test_valid_event_is_indexed_and_acknowledged(self):
        sqs = FakeSqsClient([{"ReceiptHandle": "r-1", "Body": _event_body("11111111-1111-4111-8111-111111111111")}])
        indexer = Indexer(FakeSource(_content()), FakeIndex(), FakeEmbedder(), MemoryState())
        result = SqsConsumer("https://sqs.local/q", indexer, client=sqs).poll_once()
        self.assertEqual((result.indexed, result.failed, result.stopped), (1, 0, False))
        self.assertEqual(sqs.deleted, ["r-1"])

    def test_duplicate_and_stale_events_are_skipped_and_deleted(self):
        ev1 = _event_body("11111111-1111-4111-8111-111111111111", version=2)
        ev_stale = _event_body("22222222-2222-4222-8222-222222222222", version=1)
        sqs = FakeSqsClient([
            {"ReceiptHandle": "r-1", "Body": ev1},
            {"ReceiptHandle": "r-dup", "Body": ev1},
            {"ReceiptHandle": "r-stale", "Body": ev_stale},
        ])
        indexer = Indexer(FakeSource(_content(version=2)), FakeIndex(), FakeEmbedder(), MemoryState())
        result = SqsConsumer("https://sqs.local/q", indexer, client=sqs).poll_once()
        self.assertEqual((result.indexed, result.skipped), (1, 2))
        self.assertEqual(sqs.deleted, ["r-1", "r-dup", "r-stale"])

    def test_transient_error_leaves_message_for_retry_and_extends_visibility(self):
        sqs = FakeSqsClient([{"ReceiptHandle": "r-1", "Body": _event_body("11111111-1111-4111-8111-111111111111")}])
        indexer = Indexer(FakeSource(fail=True), FakeIndex(), FakeEmbedder(), MemoryState())
        result = SqsConsumer("https://sqs.local/q", indexer, client=sqs, transient_backoff_seconds=120).poll_once()
        self.assertTrue(result.stopped)
        self.assertEqual(sqs.deleted, [])
        self.assertEqual(sqs.extended, [("r-1", 120)])

    def test_repeated_data_failure_never_deletes_before_sqs_dlq(self):
        body = _event_body("33333333-3333-4333-8333-333333333333")
        empty_doc = IndexContent.model_validate({
            "id": "doc-1",
            "version": 1,
            "department_key": "service",
            "kind": "general",
            "status": "draft",
            "approved": False,
            "title": "빈 문서",
            "text": "   ",
            "updated_at": "2026-12-15T00:00:00Z",
            "deleted_at": None,
        })
        indexer = Indexer(FakeSource(empty_doc), FakeIndex(), FakeEmbedder(), MemoryState())
        sqs = FakeSqsClient([{"ReceiptHandle": f"r-{i}", "Body": body} for i in range(5)])
        consumer = SqsConsumer("https://sqs.local/q", indexer, client=sqs)
        result = consumer.poll_once()
        self.assertEqual(result.failed, 5)
        self.assertEqual(sqs.deleted, [])

    def test_malformed_message_is_not_deleted_for_dlq(self):
        sqs = FakeSqsClient([{"ReceiptHandle": "r-bad", "Body": "{not-json"}])
        indexer = Indexer(FakeSource(_content()), FakeIndex(), FakeEmbedder(), MemoryState())
        result = SqsConsumer("https://sqs.local/q", indexer, client=sqs).poll_once()
        self.assertEqual(result.failed, 1)
        self.assertEqual(sqs.deleted, [])

    def test_chunk_markdown_preserves_heading_sections(self):
        doc = "# 제목 1\n첫 번째 섹션 본문입니다.\n\n## 제목 2\n두 번째 섹션 본문입니다."
        chunks = chunk_markdown(doc, size=800, overlap=100)
        self.assertEqual(len(chunks), 2)
        self.assertTrue(chunks[0].startswith("# 제목 1"))
        self.assertTrue(chunks[1].startswith("## 제목 2"))


if __name__ == "__main__":
    unittest.main()

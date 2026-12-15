"""SQS 기반 Document 변경 이벤트 소비자.

- SNS raw message delivery로 들어온 SQS 메시지 본문을 DocumentChangedEvent로 검증한다.
- 처리 성공(indexed·relabeled·deleted·skipped)일 때만 delete_message(ack)한다.
- 일시 오류나 스키마 오류는 삭제하지 않아 SQS maxReceiveCount(5회) 후 DLQ로 넘긴다.
"""

from __future__ import annotations

import json
import logging
from typing import Any

from pydantic import ValidationError

from common.contracts import DocumentChangedEvent
from indexer.consumer import BatchResult, Indexer

log = logging.getLogger(__name__)


class SqsConsumer:
    def __init__(self, queue_url: str, indexer: Indexer, *, client: Any | None = None,
                 wait_seconds: int = 20, max_messages: int = 10):
        self.queue_url = queue_url
        self.indexer = indexer
        self._client = client
        self.wait_seconds = wait_seconds
        self.max_messages = max_messages

    @property
    def client(self) -> Any:
        if self._client is None:
            import boto3

            self._client = boto3.client("sqs")
        return self._client

    def extend_visibility(self, receipt_handle: str, seconds: int = 60) -> None:
        self.client.change_message_visibility(
            QueueUrl=self.queue_url,
            ReceiptHandle=receipt_handle,
            VisibilityTimeout=seconds,
        )

    def poll_once(self) -> BatchResult:
        result = BatchResult()
        response = self.client.receive_message(
            QueueUrl=self.queue_url,
            MaxNumberOfMessages=self.max_messages,
            WaitTimeSeconds=self.wait_seconds,
        )
        messages = response.get("Messages") or []
        for raw in messages:
            receipt = raw.get("ReceiptHandle", "")
            body = raw.get("Body", "")
            try:
                event = DocumentChangedEvent.model_validate(json.loads(body))
            except (ValueError, ValidationError):
                log.warning("SQS message failed schema validation; leaving for DLQ")
                result.failed += 1
                continue

            status = self.indexer.process_event(event, result)
            if status == "ok":
                if receipt:
                    self.client.delete_message(QueueUrl=self.queue_url, ReceiptHandle=receipt)
            elif status == "transient":
                # 일시 오류: 삭제하지 않고 현재 배치를 멈춰 다음 폴링에서 재시도한다.
                break
            # status == "failed": 삭제하지 않아 SQS maxReceiveCount 후 DLQ로 이동한다.
        return result

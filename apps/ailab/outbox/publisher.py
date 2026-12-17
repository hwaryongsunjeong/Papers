"""AI Lab Outbox → AWS SNS(papers-ailab-events) 발행 워커.

contracts/common-rules.md §10 공통 봉투와 SNS 메시지 속성(type, version)을 준수한다.
실행: python -m outbox.publisher
"""

from __future__ import annotations

import json
import logging
import signal
import time
from typing import Any, Protocol

from common.config import Settings, load_settings
from db.repository import AiLabRepository

log = logging.getLogger("ailab.outbox")


class SnsClientProtocol(Protocol):
    def publish(self, **kwargs: Any) -> dict[str, Any]: ...


def build_event_envelope(row: dict[str, Any]) -> dict[str, Any]:
    """ailab_outbox 행을 contracts/common-rules.md §10 공통 봉투로 변환한다."""
    return {
        "event_id": row["event_id"],
        "type": row["event_type"],
        "version": int(row["envelope_version"]),
        "occurred_at": row["occurred_at"],
        "producer": row["producer"],
        "traceparent": row.get("traceparent"),
        "payload": row["payload"],
    }


def build_sns_attributes(row: dict[str, Any]) -> dict[str, dict[str, str]]:
    """contracts/specs/events.md 기준 SNS 메시지 속성(type, version)."""
    return {
        "type": {"DataType": "String", "StringValue": str(row["event_type"])},
        "version": {"DataType": "Number", "StringValue": str(int(row["envelope_version"]))},
    }


class OutboxPublisher:
    def __init__(
        self,
        repo: AiLabRepository,
        *,
        topic_arn: str,
        sns_client: SnsClientProtocol,
        batch_size: int = 50,
    ):
        if not topic_arn:
            raise ValueError("AILAB_SNS_TOPIC_ARN is required to publish outbox events.")
        self.repo = repo
        self.topic_arn = topic_arn
        self.sns = sns_client
        self.batch_size = batch_size

    def publish_pending_once(self) -> tuple[int, int]:
        """pending Outbox 행을 최대 batch_size건 발행한다. (성공 수, 실패 수) 반환."""
        rows = self.repo.list_pending_outbox(limit=self.batch_size)
        published = 0
        failed = 0
        for row in rows:
            event_id = row["event_id"]
            envelope = build_event_envelope(row)
            attributes = build_sns_attributes(row)
            try:
                self.sns.publish(
                    TopicArn=self.topic_arn,
                    Message=json.dumps(envelope, ensure_ascii=False),
                    MessageAttributes=attributes,
                )
            except Exception:
                failed += 1
                self.repo.record_outbox_failure(event_id)
                log.exception("Failed to publish outbox event_id=%s", event_id)
                continue
            self.repo.mark_outbox_published(event_id)
            published += 1
        return published, failed

    def run_forever(self, *, poll_interval_sec: float = 2.0, stop_flag: list[bool] | None = None) -> None:
        stopped = stop_flag if stop_flag is not None else [False]
        while not stopped[0]:
            published, failed = self.publish_pending_once()
            if published == 0 and failed == 0:
                time.sleep(poll_interval_sec)


def create_boto3_sns_client(region_name: str) -> SnsClientProtocol:
    import boto3

    return boto3.client("sns", region_name=region_name)


def main(settings: Settings | None = None) -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    cfg = settings or load_settings()
    if not cfg.sns_topic_arn:
        raise RuntimeError("AILAB_SNS_TOPIC_ARN must be configured to run outbox publisher.")

    repo = AiLabRepository(cfg.db)
    sns_client = create_boto3_sns_client(cfg.aws_region)
    publisher = OutboxPublisher(repo, topic_arn=cfg.sns_topic_arn, sns_client=sns_client)

    stop_flag = [False]

    def _handle_signal(_signum, _frame):
        stop_flag[0] = True

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)
    log.info("Starting AI Lab outbox publisher (region=%s)", cfg.aws_region)
    publisher.run_forever(poll_interval_sec=cfg.outbox_poll_interval_sec, stop_flag=stop_flag)


if __name__ == "__main__":
    main()

# 서비스 간 비동기 이벤트 메시징 (contracts/README.md 기준 Outbox -> SNS -> 소비자별 SQS + DLQ).
# - papers-lms-events      -> papers-document-lms-events (LMS API -> Document: 학습 로그·동의 변경)
# - papers-document-events -> papers-omoki-document-events (Document -> 오목이: 문서 색인·권한 변경)
# - papers-ailab-events    -> papers-document-ailab-events (AI Lab -> Document: 실험 결과 보고서 생성)

locals {
  event_topics = {
    lms      = "papers-lms-events"
    document = "papers-document-events"
    ailab    = "papers-ailab-events"
  }

  event_consumers = {
    document_lms = {
      topic_key  = "lms"
      queue_name = "papers-document-lms-events"
    }
    omoki_document = {
      topic_key  = "document"
      queue_name = "papers-omoki-document-events"
    }
    document_ailab = {
      topic_key  = "ailab"
      queue_name = "papers-document-ailab-events"
    }
  }
}

resource "aws_sns_topic" "events" {
  for_each          = local.event_topics
  name              = each.value
  kms_master_key_id = "alias/aws/sns"
  tags              = { Name = each.value }
}

resource "aws_sqs_queue" "dlq" {
  for_each                  = local.event_consumers
  name                      = "${each.value.queue_name}-dlq"
  sqs_managed_sse_enabled   = true
  message_retention_seconds = 1209600
  tags                      = { Name = "${each.value.queue_name}-dlq" }
}

resource "aws_sqs_queue" "consumer" {
  for_each                   = local.event_consumers
  name                       = each.value.queue_name
  sqs_managed_sse_enabled    = true
  visibility_timeout_seconds = 60
  message_retention_seconds  = 345600
  receive_wait_time_seconds  = 20

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dlq[each.key].arn
    maxReceiveCount     = 5
  })

  tags = { Name = each.value.queue_name }
}

data "aws_iam_policy_document" "sqs_allow_sns" {
  for_each = local.event_consumers

  statement {
    sid       = "AllowSnsPublish"
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.consumer[each.key].arn]

    principals {
      type        = "Service"
      identifiers = ["sns.amazonaws.com"]
    }

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_sns_topic.events[each.value.topic_key].arn]
    }
  }
}

resource "aws_sqs_queue_policy" "consumer" {
  for_each  = local.event_consumers
  queue_url = aws_sqs_queue.consumer[each.key].id
  policy    = data.aws_iam_policy_document.sqs_allow_sns[each.key].json
}

resource "aws_sns_topic_subscription" "consumer" {
  for_each             = local.event_consumers
  topic_arn            = aws_sns_topic.events[each.value.topic_key].arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.consumer[each.key].arn
  raw_message_delivery = true
}

# 서비스 간 비동기 이벤트 메시징 (contracts/README.md 기준 Outbox -> SNS -> 소비자별 SQS + DLQ).
# - papers-lms-events      -> papers-document-lms-events (LMS API -> Document: 학습 로그·별점·강의평·퀴즈·동의 변경)
# - papers-document-events -> papers-omoki-document-events (Document -> 오목이: 문서 색인·권한 변경)
# - papers-ailab-events    -> papers-document-ailab-events (AI Lab -> Document: 실험 결과 보고서 생성)
# - papers-doc-export-jobs -> (Document API -> doc_export 비동기 워커: PDF/CSV 내보내기·학부모 메일 발송 작업 큐)
# - papers-document-parent-mail-events, papers-ses-parent-mail-events(ses.tf) -> papers-document-parent-mail-jobs
#   (학부모 메일 작업 Outbox와 SES 전달 결과 이벤트를 같은 큐로 받고 메일 워커가 메시지 모양으로 구분한다. DLQ 공유)

locals {
  event_topics = {
    lms         = "papers-lms-events"
    document    = "papers-document-events"
    ailab       = "papers-ailab-events"
    exports     = "papers-document-export-events"
    parent_mail = "papers-document-parent-mail-events"
  }

  event_consumers = {
    document_parent_mail = {
      topic_key  = "parent_mail"
      queue_name = "papers-document-parent-mail-jobs"
    }
    document_lms = {
      topic_key  = "lms"
      queue_name = "papers-document-lms-events"
    }
    document_lms_detail = {
      topic_key  = "lms"
      queue_name = "papers-document-lms-details"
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
      values = concat(
        [aws_sns_topic.events[each.value.topic_key].arn],
        lookup(local.consumer_extra_source_topic_arns, each.key, []),
      )
    }
  }
}

# 기본 토픽 외에 같은 소비자 큐로 구독하는 토픽. 다른 소비자 큐의 정책은 바뀌지 않는다.
locals {
  consumer_extra_source_topic_arns = {
    document_parent_mail = [aws_sns_topic.ses_parent_mail_events.arn]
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
  # Log/reference/review and large playback/quiz details have independent retry/DLQ lanes.
  filter_policy_scope = contains(["document_lms", "document_lms_detail"], each.key) ? "MessageAttributes" : null
  filter_policy = each.key == "document_lms" ? jsonencode({
    message_type = ["learning_log", "reference", "review"]
    }) : each.key == "document_lms_detail" ? jsonencode({
    message_type = ["learning_detail"]
  }) : null
}

# SES 전달 결과 이벤트(ses.tf 토픽)를 기존 학부모 메일 작업 큐로 받는다. 새 큐·DLQ는 만들지 않는다.
resource "aws_sns_topic_subscription" "parent_mail_ses_events" {
  topic_arn            = aws_sns_topic.ses_parent_mail_events.arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.consumer["document_parent_mail"].arn
  raw_message_delivery = true

  depends_on = [aws_sqs_queue_policy.consumer]
}

# Document API -> doc_export 비동기 워커 전용 Point-to-Point 작업 큐 + DLQ.
# PDF 렌더링(Chromium 등) 시간을 고려해 visibility_timeout을 180초로 넉넉히 잡는다.
resource "aws_sqs_queue" "doc_export_jobs_dlq" {
  name                      = "papers-doc-export-jobs-dlq"
  sqs_managed_sse_enabled   = true
  message_retention_seconds = 1209600
  tags                      = { Name = "papers-doc-export-jobs-dlq" }
}

resource "aws_sqs_queue" "doc_export_jobs" {
  name                       = "papers-doc-export-jobs"
  sqs_managed_sse_enabled    = true
  visibility_timeout_seconds = 180
  message_retention_seconds  = 345600
  receive_wait_time_seconds  = 20

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.doc_export_jobs_dlq.arn
    maxReceiveCount     = 5
  })

  tags = { Name = "papers-doc-export-jobs" }
}

# Outbox export events use the existing export work queue and a dedicated topic.
data "aws_iam_policy_document" "export_queue_allow_sns" {
  statement {
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.doc_export_jobs.arn]
    principals {
      type        = "Service"
      identifiers = ["sns.amazonaws.com"]
    }
    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_sns_topic.events["exports"].arn]
    }
  }
}
resource "aws_sqs_queue_policy" "export_jobs" {
  queue_url = aws_sqs_queue.doc_export_jobs.id
  policy    = data.aws_iam_policy_document.export_queue_allow_sns.json
}
resource "aws_sns_topic_subscription" "export_jobs" {
  topic_arn            = aws_sns_topic.events["exports"].arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.doc_export_jobs.arn
  raw_message_delivery = true
  filter_policy_scope  = "MessageAttributes"
  filter_policy        = jsonencode({ type = ["document.export.requested"] })
}

# 비민감 데이터 계층 엔드포인트·ARN을 Parameter Store(/papers/data/*)에 게시해
# ESO 및 서비스 배포 시 하드코딩 없이 참조할 수 있게 한다.

locals {
  data_ssm_parameters = {
    "sns/document-export-events-arn"        = aws_sns_topic.events["exports"].arn
    "sns/document-parent-mail-events-arn"   = aws_sns_topic.events["parent_mail"].arn
    "sqs/document-parent-mail-jobs-url"     = aws_sqs_queue.consumer["document_parent_mail"].url
    "sqs/document-parent-mail-jobs-dlq-url" = aws_sqs_queue.dlq["document_parent_mail"].url
    "rds/endpoint"                          = aws_db_instance.main.address
    "rds/port"                              = tostring(aws_db_instance.main.port)
    "rds/db-name"                           = aws_db_instance.main.db_name
    "rds/master-secret-arn"                 = aws_db_instance.main.master_user_secret[0].secret_arn
    "s3/document-exports-bucket-name"       = aws_s3_bucket.app["document_exports"].id
    "s3/document-exports-bucket-arn"        = aws_s3_bucket.app["document_exports"].arn
    "s3/ailab-artifacts-bucket-name"        = aws_s3_bucket.app["ailab_artifacts"].id
    "s3/ailab-artifacts-bucket-arn"         = aws_s3_bucket.app["ailab_artifacts"].arn
    "s3/observability-bucket-name"          = aws_s3_bucket.app["observability"].id
    "s3/observability-bucket-arn"           = aws_s3_bucket.app["observability"].arn
    "s3/llm-models-bucket-name"             = aws_s3_bucket.app["llm_models"].id
    "s3/llm-models-bucket-arn"              = aws_s3_bucket.app["llm_models"].arn
    "sns/lms-events-arn"                    = aws_sns_topic.events["lms"].arn
    "sns/document-events-arn"               = aws_sns_topic.events["document"].arn
    "sns/ailab-events-arn"                  = aws_sns_topic.events["ailab"].arn
    "sqs/document-lms-details-url"          = aws_sqs_queue.consumer["document_lms_detail"].url
    "sqs/document-lms-details-arn"          = aws_sqs_queue.consumer["document_lms_detail"].arn
    "sqs/document-lms-events-url"           = aws_sqs_queue.consumer["document_lms"].url
    "sqs/document-lms-events-arn"           = aws_sqs_queue.consumer["document_lms"].arn
    "sqs/omoki-document-events-url"         = aws_sqs_queue.consumer["omoki_document"].url
    "sqs/omoki-document-events-arn"         = aws_sqs_queue.consumer["omoki_document"].arn
    "sqs/document-ailab-events-url"         = aws_sqs_queue.consumer["document_ailab"].url
    "sqs/document-ailab-events-arn"         = aws_sqs_queue.consumer["document_ailab"].arn
    "sqs/doc-export-jobs-url"               = aws_sqs_queue.doc_export_jobs.url
    "sqs/doc-export-jobs-arn"               = aws_sqs_queue.doc_export_jobs.arn
    "ses/domain"                            = local.ses_domain
    "ses/identity-arn"                      = aws_sesv2_email_identity.domain.arn
  }
}

resource "aws_ssm_parameter" "data" {
  for_each = local.data_ssm_parameters
  name     = "/papers/data/${each.key}"
  type     = "String"
  value    = each.value
}

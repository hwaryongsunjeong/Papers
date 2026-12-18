# Document API(document) 및 비동기 내보내기·메일 발송 워커(doc-export) 전용 Pod Identity IAM 역할.
# cluster 삭제 후에도 영구 유지되며, API와 워커의 AWS 권한(S3 쓰기·SES 발송)을 최소 권한으로 분리한다.

data "aws_iam_policy_document" "document_workload_trust" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]

    principals {
      type        = "Service"
      identifiers = ["pods.eks.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/eks-cluster-arn"
      values   = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-namespace"
      values   = ["papers"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["document"]
    }
  }
}

resource "aws_iam_role" "document_workload" {
  name               = "papers-workload-document"
  assume_role_policy = data.aws_iam_policy_document.document_workload_trust.json
}

data "aws_iam_policy_document" "document_workload_policy" {
  statement {
    sid       = "DeadLetterLabReports"
    actions   = ["sqs:GetQueueAttributes", "sqs:SendMessage"]
    resources = ["arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-document-ailab-events-dlq"]
  }

  statement {
    sid = "ConsumeLmsAndAilabEventQueues"
    actions = [
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      "arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-document-lms-events",
      "arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-document-lms-details",
      "arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-document-ailab-events",
    ]
  }

  statement {
    sid = "EnqueueDocExportJobs"
    actions = [
      "sqs:SendMessage",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      "arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-doc-export-jobs",
    ]
  }

  statement {
    sid       = "PublishDocumentEventsTopic"
    actions   = ["sns:Publish"]
    resources = ["arn:aws:sns:${var.aws_region}:${var.expected_account_id}:papers-document-events", "arn:aws:sns:${var.aws_region}:${var.expected_account_id}:papers-document-export-events", "arn:aws:sns:${var.aws_region}:${var.expected_account_id}:papers-document-parent-mail-events"]
  }

  statement {
    sid = "UseSnsManagedKmsKey"
    actions = [
      "kms:Decrypt",
      "kms:GenerateDataKey",
    ]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["sns.${var.aws_region}.amazonaws.com"]
    }
  }

  statement {
    sid       = "ReadDocumentExportsForPresignedUrl"
    actions   = ["s3:GetObject", "s3:GetObjectVersion"]
    resources = ["arn:aws:s3:::papers-document-exports-${var.environment}/*"]
  }
}

resource "aws_iam_role_policy" "document_workload" {
  name   = "document-api-runtime"
  role   = aws_iam_role.document_workload.id
  policy = data.aws_iam_policy_document.document_workload_policy.json
}

resource "aws_ssm_parameter" "document_workload_role_arn" {
  name  = "/papers/workloads/document-role-arn"
  type  = "String"
  value = aws_iam_role.document_workload.arn
}

data "aws_iam_policy_document" "doc_export_workload_trust" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]

    principals {
      type        = "Service"
      identifiers = ["pods.eks.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/eks-cluster-arn"
      values   = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-namespace"
      values   = ["papers"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["doc-export"]
    }
  }
}

resource "aws_iam_role" "doc_export_workload" {
  name               = "papers-workload-doc-export"
  assume_role_policy = data.aws_iam_policy_document.doc_export_workload_trust.json
}

data "aws_iam_policy_document" "doc_export_workload_policy" {
  statement {
    sid       = "ConsumeParentMailJobs"
    actions   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:ChangeMessageVisibility", "sqs:GetQueueAttributes"]
    resources = ["arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-document-parent-mail-jobs"]
  }
  statement {
    sid       = "DeadLetterParentMailJobs"
    actions   = ["sqs:SendMessage", "sqs:GetQueueAttributes"]
    resources = ["arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-document-parent-mail-jobs-dlq"]
  }
  statement {
    sid       = "VerifyExportBucketVersioning"
    actions   = ["s3:GetBucketVersioning"]
    resources = ["arn:aws:s3:::papers-document-exports-${var.environment}"]
  }

  statement {
    sid = "ConsumeDocExportJobsQueue"
    actions = [
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      "arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-doc-export-jobs",
    ]
  }

  statement {
    sid = "WriteDocumentExportArtifacts"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:GetObjectVersion",
      "s3:DeleteObjectVersion",
      "s3:AbortMultipartUpload",
      "s3:ListMultipartUploadParts",
    ]
    resources = ["arn:aws:s3:::papers-document-exports-${var.environment}/*"]
  }

  statement {
    sid = "SendParentEmailsViaSes"
    actions = [
      "ses:SendEmail",
      "ses:SendRawEmail",
    ]
    # 구성 세트를 지정한 발송은 구성 세트 ARN 권한도 필요하다(data/ses.tf의 papers-parent-mail).
    resources = [
      "arn:aws:ses:${var.aws_region}:${var.expected_account_id}:identity/*",
      "arn:aws:ses:${var.aws_region}:${var.expected_account_id}:configuration-set/papers-parent-mail",
    ]
  }
}

resource "aws_iam_role_policy" "doc_export_workload" {
  name   = "doc-export-worker-runtime"
  role   = aws_iam_role.doc_export_workload.id
  policy = data.aws_iam_policy_document.doc_export_workload_policy.json
}

resource "aws_ssm_parameter" "doc_export_workload_role_arn" {
  name  = "/papers/workloads/doc-export-role-arn"
  type  = "String"
  value = aws_iam_role.doc_export_workload.arn
}

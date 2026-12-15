# 오목이 인덱서(omoki-indexer) 전용 Pod Identity IAM 역할.
# cluster 삭제 후에도 영구 유지되며, papers-omoki-document-events SQS 소비 최소 권한만 부여한다.

data "aws_iam_policy_document" "omoki_indexer_trust" {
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
      values   = ["omoki"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["omoki-indexer"]
    }
  }
}

resource "aws_iam_role" "omoki_indexer" {
  name               = "papers-workload-omoki-indexer"
  assume_role_policy = data.aws_iam_policy_document.omoki_indexer_trust.json
}

data "aws_iam_policy_document" "omoki_indexer_policy" {
  statement {
    sid = "ConsumeOmokiDocumentEventsQueue"
    actions = [
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      "arn:aws:sqs:${var.aws_region}:${var.expected_account_id}:papers-omoki-document-events",
    ]
  }
}

resource "aws_iam_role_policy" "omoki_indexer" {
  name   = "omoki-indexer-sqs"
  role   = aws_iam_role.omoki_indexer.id
  policy = data.aws_iam_policy_document.omoki_indexer_policy.json
}

resource "aws_ssm_parameter" "omoki_indexer_role_arn" {
  name  = "/papers/workloads/omoki-indexer-role-arn"
  type  = "String"
  value = aws_iam_role.omoki_indexer.arn
}

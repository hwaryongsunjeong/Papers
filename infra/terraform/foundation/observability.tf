# 관측성 스택(Loki · Tempo) 전용 Pod Identity IAM 역할 (cluster 삭제 후에도 영구 유지).
# papers-observability-prod 비공개 S3 버킷에 대한 읽기/쓰기/삭제 최소 권한만 부여한다.

data "aws_iam_policy_document" "observability_trust" {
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
      values   = ["observability"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["loki", "tempo"]
    }
  }
}

resource "aws_iam_role" "observability" {
  name               = "papers-workload-observability"
  assume_role_policy = data.aws_iam_policy_document.observability_trust.json
}

data "aws_iam_policy_document" "observability_s3" {
  statement {
    sid = "ObservabilityBucketList"
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
    ]
    resources = ["arn:aws:s3:::papers-observability-${var.environment}"]
  }

  statement {
    sid = "ObservabilityBucketObjects"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
      "s3:AbortMultipartUpload",
      "s3:ListMultipartUploadParts",
    ]
    resources = ["arn:aws:s3:::papers-observability-${var.environment}/*"]
  }
}

resource "aws_iam_role_policy" "observability_s3" {
  name   = "observability-s3-storage"
  role   = aws_iam_role.observability.id
  policy = data.aws_iam_policy_document.observability_s3.json
}

resource "aws_ssm_parameter" "observability_role_arn" {
  name  = "/papers/observability/role-arn"
  type  = "String"
  value = aws_iam_role.observability.arn
}

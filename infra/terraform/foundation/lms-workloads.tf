# LMS Outbox publisher only; API pods do not receive AWS credentials.
data "aws_iam_policy_document" "lms_publisher_trust" {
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
      values   = ["lms"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["lms-event-publisher"]
    }
  }
}

resource "aws_iam_role" "lms_publisher" {
  name               = "papers-workload-lms-publisher"
  assume_role_policy = data.aws_iam_policy_document.lms_publisher_trust.json
}

data "aws_iam_policy_document" "lms_publisher_policy" {
  statement {
    sid       = "PublishLmsEvents"
    actions   = ["sns:Publish"]
    resources = ["arn:aws:sns:${var.aws_region}:${var.expected_account_id}:papers-lms-events"]
  }

  statement {
    sid       = "UseSnsManagedKmsKey"
    actions   = ["kms:Decrypt", "kms:GenerateDataKey"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["sns.${var.aws_region}.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "kms:CallerAccount"
      values   = [var.expected_account_id]
    }
  }
}

resource "aws_iam_role_policy" "lms_publisher" {
  name   = "lms-outbox-publisher"
  role   = aws_iam_role.lms_publisher.id
  policy = data.aws_iam_policy_document.lms_publisher_policy.json
}

resource "aws_ssm_parameter" "lms_publisher_role_arn" {
  name  = "/papers/workloads/lms-publisher-role-arn"
  type  = "String"
  value = aws_iam_role.lms_publisher.arn
}

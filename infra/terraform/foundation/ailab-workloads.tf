# AI Lab Outbox publisher only; API pods do not receive AWS credentials.
data "aws_iam_policy_document" "ailab_outbox_trust" {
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
      values   = ["ailab"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["ailab-outbox"]
    }
  }
}

resource "aws_iam_role" "ailab_outbox" {
  name               = "papers-workload-ailab-outbox"
  assume_role_policy = data.aws_iam_policy_document.ailab_outbox_trust.json
}

data "aws_iam_policy_document" "ailab_outbox_policy" {
  statement {
    sid       = "PublishAilabEvents"
    actions   = ["sns:Publish"]
    resources = ["arn:aws:sns:${var.aws_region}:${var.expected_account_id}:papers-ailab-events"]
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

resource "aws_iam_role_policy" "ailab_outbox" {
  name   = "ailab-outbox-publisher"
  role   = aws_iam_role.ailab_outbox.id
  policy = data.aws_iam_policy_document.ailab_outbox_policy.json
}

resource "aws_ssm_parameter" "ailab_outbox_role_arn" {
  name  = "/papers/workloads/ailab-outbox-role-arn"
  type  = "String"
  value = aws_iam_role.ailab_outbox.arn
}

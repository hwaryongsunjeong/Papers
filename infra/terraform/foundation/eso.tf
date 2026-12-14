# External Secrets Operator 전용 Pod Identity IAM 역할 (cluster 삭제 후에도 영구 유지).
# AWS Secrets Manager(rds!*, papers/*)와 SSM Parameter Store(/papers/*)의 읽기 전용 최소 권한만 부여한다.

data "aws_iam_policy_document" "eso_trust" {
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
      values   = ["external-secrets"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["external-secrets"]
    }
  }
}

resource "aws_iam_role" "eso" {
  name               = "papers-external-secrets"
  assume_role_policy = data.aws_iam_policy_document.eso_trust.json
}

data "aws_iam_policy_document" "eso_read" {
  statement {
    sid = "ReadPapersSecretsManager"
    actions = [
      "secretsmanager:GetSecretValue",
      "secretsmanager:DescribeSecret",
      "secretsmanager:ListSecretVersionIds",
    ]
    resources = [
      "arn:aws:secretsmanager:${var.aws_region}:${var.expected_account_id}:secret:rds!*",
      "arn:aws:secretsmanager:${var.aws_region}:${var.expected_account_id}:secret:papers/*",
    ]
  }

  statement {
    sid = "ReadPapersParameterStore"
    actions = [
      "ssm:GetParameter",
      "ssm:GetParameters",
      "ssm:GetParametersByPath",
      "ssm:DescribeParameters",
    ]
    resources = [
      "arn:aws:ssm:${var.aws_region}:${var.expected_account_id}:parameter/papers/*",
    ]
  }

  statement {
    sid       = "DecryptViaSecretsAndSsm"
    actions   = ["kms:Decrypt"]
    resources = ["arn:aws:kms:${var.aws_region}:${var.expected_account_id}:key/*"]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values = [
        "secretsmanager.${var.aws_region}.amazonaws.com",
        "ssm.${var.aws_region}.amazonaws.com",
      ]
    }
  }
}

resource "aws_iam_role_policy" "eso_read" {
  name   = "eso-read-secrets-and-ssm"
  role   = aws_iam_role.eso.id
  policy = data.aws_iam_policy_document.eso_read.json
}

resource "aws_ssm_parameter" "eso_role_arn" {
  name  = "/papers/eso/role-arn"
  type  = "String"
  value = aws_iam_role.eso.arn
}

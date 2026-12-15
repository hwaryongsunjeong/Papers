# GitHub Actions OIDC Provider는 AWS 글로벌 단일 리소스이므로 foundation destroy 시 삭제하지 않고
# state에서 분리한 뒤 data source로 참조한다.
removed {
  from = aws_iam_openid_connect_provider.github

  lifecycle {
    destroy = false
  }
}

data "aws_iam_openid_connect_provider" "github" {
  arn = "arn:aws:iam::${var.expected_account_id}:oidc-provider/token.actions.githubusercontent.com"
}

data "aws_iam_policy_document" "github_web_ecr_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:hwaryongsunjeong@360544457/Papers@1486700509:ref:refs/heads/main"]
    }
  }
}

resource "aws_iam_role" "github_web_ecr" {
  name               = "papers-github-web-ecr"
  assume_role_policy = data.aws_iam_policy_document.github_web_ecr_trust.json
}

data "aws_iam_policy_document" "github_web_ecr_push" {
  statement {
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = [
      aws_ecr_repository.web.arn,
      aws_ecr_repository.lms_web.arn,
      aws_ecr_repository.vllm_openai.arn,
      aws_ecr_repository.omoki.arn,
    ]
  }

  statement {
    sid = "MirrorLlmModelsToS3"
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
    ]
    resources = ["arn:aws:s3:::papers-llm-models-${var.environment}"]
  }

  statement {
    sid = "MirrorLlmModelObjectsToS3"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:AbortMultipartUpload",
      "s3:ListMultipartUploadParts",
    ]
    resources = ["arn:aws:s3:::papers-llm-models-${var.environment}/*"]
  }
}

resource "aws_iam_role_policy" "github_web_ecr_push" {
  name = "web-ecr-push"
  role = aws_iam_role.github_web_ecr.id

  policy = data.aws_iam_policy_document.github_web_ecr_push.json
}

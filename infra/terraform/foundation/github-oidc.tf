# GitHub Actions의 main 브랜치만 웹 이미지 게시 역할을 획득한다.
resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "github_web_ecr_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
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

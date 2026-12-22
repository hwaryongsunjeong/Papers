# GitHub Actions OIDC Provider는 AWS 글로벌 단일 리소스이며 destroy 역할의 explicit Deny로 보호된다.
# data source 조회 대신 결정적 ARN 문자열을 직접 참조한다.
data "aws_iam_policy_document" "github_web_ecr_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = ["arn:aws:iam::${var.expected_account_id}:oidc-provider/token.actions.githubusercontent.com"]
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
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart",
    ]
    resources = [
      aws_ecr_repository.web.arn,
      aws_ecr_repository.lms_web.arn,
      aws_ecr_repository.vllm_openai.arn,
      aws_ecr_repository.omoki.arn,
      aws_ecr_repository.ailab.arn,
      aws_ecr_repository.identity.arn,
      aws_ecr_repository.document.arn,
      aws_ecr_repository.lms_api.arn,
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

  statement {
    sid = "DeployStaticSitesS3Bucket"
    actions = [
      "s3:ListBucket",
      "s3:GetBucketLocation",
    ]
    resources = [
      "arn:aws:s3:::papers-deliverables-${var.environment}",
      "arn:aws:s3:::papers-storybook-${var.environment}",
    ]
  }

  statement {
    sid = "DeployStaticSitesS3Objects"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
    ]
    resources = [
      "arn:aws:s3:::papers-deliverables-${var.environment}/*",
      "arn:aws:s3:::papers-storybook-${var.environment}/*",
    ]
  }

  statement {
    sid     = "InvalidateStaticSitesCloudFront"
    actions = ["cloudfront:CreateInvalidation"]
    resources = [
      "arn:aws:cloudfront::${var.expected_account_id}:distribution/E1XNFAZ3N5HUO6",
      "arn:aws:cloudfront::${var.expected_account_id}:distribution/E2VWE935AD8CES",
    ]
  }
}

resource "aws_iam_role_policy" "github_web_ecr_push" {
  name = "web-ecr-push"
  role = aws_iam_role.github_web_ecr.id

  policy = data.aws_iam_policy_document.github_web_ecr_push.json
}

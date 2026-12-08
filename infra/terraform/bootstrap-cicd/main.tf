locals {
  projects           = toset(["plan", "apply", "destroy"])
  terraform_roots    = ["foundation", "cluster", "platform", "execution-check"]
  state_bucket_arn   = "arn:aws:s3:::${var.state_bucket_name}"
  plan_bucket_arn    = "arn:aws:s3:::${var.plan_bucket_name}"
  state_objects      = [for root in local.terraform_roots : "${local.state_bucket_arn}/${root}/terraform.tfstate"]
  state_locks        = [for root in local.terraform_roots : "${local.state_bucket_arn}/${root}/terraform.tfstate.tflock"]
  plan_objects       = [for root in local.terraform_roots : "${local.plan_bucket_arn}/${root}/*.tfplan"]
  diagnostic_objects = [for root in local.terraform_roots : "${local.state_bucket_arn}/plan-diagnostics/${root}/*"]
}

# GitHub 앱 설치·저장소 승인은 생성 후 담당자가 콘솔에서 완료한다.
resource "aws_codeconnections_connection" "github" {
  name          = "papers-github-source"
  provider_type = "GitHub"
}

resource "aws_cloudwatch_log_group" "terraform" {
  for_each          = local.projects
  name              = "/papers/codebuild/terraform-${each.key}"
  retention_in_days = 14
}

data "aws_iam_policy_document" "codebuild_trust" {
  for_each = local.projects

  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["codebuild.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.expected_account_id]
    }
    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = ["arn:aws:codebuild:ap-northeast-1:${var.expected_account_id}:project/papers-terraform-${each.key}"]
    }
  }
}

resource "aws_iam_role" "terraform" {
  for_each           = local.projects
  name               = "papers-terraform-${each.key}"
  assume_role_policy = data.aws_iam_policy_document.codebuild_trust[each.key].json
}

# 모든 프로젝트가 사용하는 실행 권한과 공통 보호 규칙이다.
data "aws_iam_policy_document" "execution_common" {
  for_each = local.projects

  statement {
    sid       = "WriteBuildLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.terraform[each.key].arn}:*"]
  }

  statement {
    sid       = "DownloadApprovedRepository"
    actions   = ["codeconnections:GetConnection", "codeconnections:GetConnectionToken", "codeconnections:UseConnection"]
    resources = [aws_codeconnections_connection.github.arn]
  }

  statement {
    sid       = "ListStatePrefixes"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = concat(["env:/"], [for root in local.terraform_roots : "${root}/*"])
    }
  }

  statement {
    sid       = "ReadBucketMetadata"
    actions   = ["s3:GetBucketLocation", "s3:GetBucketVersioning"]
    resources = [local.state_bucket_arn, local.plan_bucket_arn]
  }

  statement {
    sid       = "ReadAndWriteState"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = local.state_objects
  }

  statement {
    sid       = "ManageStateLocks"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = local.state_locks
  }

  statement {
    sid       = "WriteDiagnostics"
    actions   = ["s3:PutObject"]
    resources = local.diagnostic_objects
  }

  statement {
    sid       = "ProtectBuckets"
    effect    = "Deny"
    actions   = ["s3:DeleteBucket", "s3:PutBucketPolicy", "s3:DeleteBucketPolicy", "s3:PutBucketVersioning", "s3:PutLifecycleConfiguration"]
    resources = [local.state_bucket_arn, local.plan_bucket_arn]
  }

  statement {
    sid       = "ProtectStateHistory"
    effect    = "Deny"
    actions   = ["s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = local.state_objects
  }

  statement {
    sid       = "ProtectPlanHistory"
    effect    = "Deny"
    actions   = ["s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = local.plan_objects
  }

  statement {
    sid       = "ProtectBootstrapState"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject", "s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = ["${local.state_bucket_arn}/bootstrap-*/*"]
  }

  statement {
    sid       = "KeepDiagnosticsPrivate"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion"]
    resources = local.diagnostic_objects
  }
}

# 기존 정책 이름을 유지하여 공통 권한을 각 실행 역할에 연결한다.
resource "aws_iam_role_policy" "execution" {
  for_each = local.projects
  name     = "execution-storage-source-logs"
  role     = aws_iam_role.terraform[each.key].id
  policy   = data.aws_iam_policy_document.execution_common[each.key].json
}

data "aws_iam_policy_document" "plan" {
  statement {
    sid       = "SavePlanOnce"
    actions   = ["s3:PutObject"]
    resources = local.plan_objects
    condition {
      test     = "StringEquals"
      variable = "s3:if-none-match"
      values   = ["*"]
    }
  }

  statement {
    sid       = "NeverReadSavedPlans"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion"]
    resources = local.plan_objects
  }
}

data "aws_iam_policy_document" "apply" {
  statement {
    sid       = "ReadSavedPlans"
    actions   = ["s3:GetObject", "s3:GetObjectVersion"]
    resources = local.plan_objects
  }

  statement {
    sid       = "NeverWriteSavedPlans"
    effect    = "Deny"
    actions   = ["s3:PutObject"]
    resources = local.plan_objects
  }
}

data "aws_iam_policy_document" "destroy" {
  # 실행 확인용 state는 삭제 역할의 책임 범위 밖이다.
  statement {
    sid       = "NoExecutionCheckStateAccess"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject", "s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = ["${local.state_bucket_arn}/execution-check/*"]
  }

  statement {
    sid       = "NoSavedPlanAccess"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject"]
    resources = local.plan_objects
  }
}

resource "aws_iam_role_policy" "plan_access" {
  name   = "saved-plan-access"
  role   = aws_iam_role.terraform["plan"].id
  policy = data.aws_iam_policy_document.plan.json
}

resource "aws_iam_role_policy" "apply_access" {
  name   = "saved-plan-access"
  role   = aws_iam_role.terraform["apply"].id
  policy = data.aws_iam_policy_document.apply.json
}

resource "aws_iam_role_policy" "destroy_access" {
  name   = "saved-plan-access"
  role   = aws_iam_role.terraform["destroy"].id
  policy = data.aws_iam_policy_document.destroy.json
}

# 자원별 권한은 검토된 정책만 입력한다. 기본 구성은 AWS 자원 생성 권한이 없다.
resource "aws_iam_role_policy" "resources" {
  for_each = var.project_resource_policies
  name     = "reviewed-resource-permissions"
  role     = aws_iam_role.terraform[each.key].id
  policy   = each.value
}

resource "aws_codebuild_project" "terraform" {
  for_each               = local.projects
  name                   = "papers-terraform-${each.key}"
  service_role           = aws_iam_role.terraform[each.key].arn
  build_timeout          = 60
  queued_timeout         = 60
  concurrent_build_limit = 1
  source_version         = "refs/heads/main"

  artifacts {
    type = "NO_ARTIFACTS"
  }

  source {
    type            = "GITHUB"
    location        = "https://github.com/hwaryongsunjeong/Papers.git"
    buildspec       = "infra/operations/codebuild/buildspec.yml"
    git_clone_depth = 1

    auth {
      type     = "CODECONNECTIONS"
      resource = aws_codeconnections_connection.github.arn
    }
  }

  environment {
    compute_type    = "BUILD_GENERAL1_SMALL"
    image           = "aws/codebuild/standard:7.0"
    type            = "LINUX_CONTAINER"
    privileged_mode = false

    dynamic "environment_variable" {
      for_each = merge({
        EXPECTED_ACCOUNT_ID = var.expected_account_id
        STATE_BUCKET        = var.state_bucket_name
        PLAN_BUCKET         = var.plan_bucket_name
        TF_ROOT             = "example"
        IS_DESTROY          = "false"
        BACKUP_ONLY         = "false"
        CLEANUP_VOLUMES     = "false"
        VERIFY_START        = "false"
      }, { for name, value in var.terraform_variables : "TF_VAR_${name}" => value })

      content {
        name  = environment_variable.key
        value = environment_variable.value
        type  = "PLAINTEXT"
      }
    }
  }

  dynamic "vpc_config" {
    for_each = var.vpc_config == null ? [] : [var.vpc_config]

    content {
      vpc_id             = vpc_config.value.vpc_id
      subnets            = vpc_config.value.subnet_ids
      security_group_ids = vpc_config.value.security_group_ids
    }
  }

  logs_config {
    cloudwatch_logs {
      group_name  = aws_cloudwatch_log_group.terraform[each.key].name
      stream_name = "terraform"
    }
  }

  lifecycle {
    precondition {
      condition     = var.state_bucket_name != var.plan_bucket_name
      error_message = "State and plan buckets must be separate."
    }
  }

  depends_on = [
    aws_iam_role_policy.execution,
    aws_iam_role_policy.plan_access,
    aws_iam_role_policy.apply_access,
    aws_iam_role_policy.destroy_access,
    aws_iam_role_policy.resources,
  ]
}

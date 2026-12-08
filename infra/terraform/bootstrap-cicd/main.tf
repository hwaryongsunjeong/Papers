locals {
  projects           = toset(["plan", "apply", "destroy"])
  terraform_roots    = ["foundation", "cluster", "platform"]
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

resource "aws_iam_role" "terraform" {
  for_each = local.projects
  name     = "papers-terraform-${each.key}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "codebuild.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = {
        StringEquals = { "aws:SourceAccount" = var.expected_account_id }
        ArnEquals = {
          "aws:SourceArn" = "arn:aws:codebuild:ap-northeast-1:${var.expected_account_id}:project/papers-terraform-${each.key}"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "execution" {
  for_each = local.projects
  name     = "execution-storage-source-logs"
  role     = aws_iam_role.terraform[each.key].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = concat([
      {
        Sid      = "WriteBuildLogs"
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.terraform[each.key].arn}:*"
      },
      {
        Sid      = "DownloadApprovedRepository"
        Effect   = "Allow"
        Action   = ["codeconnections:GetConnection", "codeconnections:GetConnectionToken", "codeconnections:UseConnection"]
        Resource = aws_codeconnections_connection.github.arn
      },
      {
        Sid      = "ListStatePrefixes"
        Effect   = "Allow"
        Action   = ["s3:ListBucket"]
        Resource = local.state_bucket_arn
        Condition = {
          StringLike = { "s3:prefix" = concat(["env:/"], [for root in local.terraform_roots : "${root}/*"]) }
        }
      },
      {
        Sid      = "ReadBucketMetadata"
        Effect   = "Allow"
        Action   = ["s3:GetBucketLocation", "s3:GetBucketVersioning"]
        Resource = [local.state_bucket_arn, local.plan_bucket_arn]
      },
      {
        Sid      = "ReadAndWriteState"
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = local.state_objects
      },
      {
        Sid      = "ManageStateLocks"
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
        Resource = local.state_locks
      },
      {
        Sid      = "WriteDiagnostics"
        Effect   = "Allow"
        Action   = ["s3:PutObject"]
        Resource = local.diagnostic_objects
      },
      {
        Sid      = "ProtectBuckets"
        Effect   = "Deny"
        Action   = ["s3:DeleteBucket", "s3:PutBucketPolicy", "s3:DeleteBucketPolicy", "s3:PutBucketVersioning", "s3:PutLifecycleConfiguration"]
        Resource = [local.state_bucket_arn, local.plan_bucket_arn]
      },
      {
        Sid      = "ProtectStateHistory"
        Effect   = "Deny"
        Action   = ["s3:DeleteObject", "s3:DeleteObjectVersion"]
        Resource = local.state_objects
      },
      {
        Sid      = "ProtectPlanHistory"
        Effect   = "Deny"
        Action   = ["s3:DeleteObject", "s3:DeleteObjectVersion"]
        Resource = local.plan_objects
      },
      {
        Sid      = "ProtectBootstrapState"
        Effect   = "Deny"
        Action   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject", "s3:DeleteObject", "s3:DeleteObjectVersion"]
        Resource = "${local.state_bucket_arn}/bootstrap-*/*"
      },
      {
        Sid      = "KeepDiagnosticsPrivate"
        Effect   = "Deny"
        Action   = ["s3:GetObject", "s3:GetObjectVersion"]
        Resource = local.diagnostic_objects
      }
    ], [for statement in [
      {
        Sid      = "SavePlanOnce"
        Effect   = "Allow"
        Action   = ["s3:PutObject"]
        Resource = local.plan_objects
        Condition = { StringEquals = { "s3:if-none-match" = "*" } }
      },
      {
        Sid      = "NeverReadSavedPlans"
        Effect   = "Deny"
        Action   = ["s3:GetObject", "s3:GetObjectVersion"]
        Resource = local.plan_objects
      }
    ] : statement if each.key == "plan"], [for statement in [
      {
        Sid      = "ReadSavedPlans"
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:GetObjectVersion"]
        Resource = local.plan_objects
      },
      {
        Sid      = "NeverWriteSavedPlans"
        Effect   = "Deny"
        Action   = ["s3:PutObject"]
        Resource = local.plan_objects
      }
    ] : statement if each.key == "apply"], [for statement in [{
      Sid      = "NoSavedPlanAccess"
      Effect   = "Deny"
      Action   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject"]
      Resource = local.plan_objects
    }] : statement if each.key == "destroy"])
  })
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

  depends_on = [aws_iam_role_policy.execution, aws_iam_role_policy.resources]
}

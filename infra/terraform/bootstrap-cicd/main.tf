# foundation이 SSM Parameter Store에 게시한 네트워크 ID를 읽어 CodeBuild GHA 러너를 Private VPC에 연결한다.
data "aws_ssm_parameter" "vpc_id" {
  name = "/papers/network/vpc-id"
}

data "aws_ssm_parameter" "private_subnet_ids" {
  name = "/papers/network/private-subnet-ids"
}

data "aws_ssm_parameter" "codebuild_security_group_id" {
  name = "/papers/network/terraform-codebuild-security-group-id"
}

locals {
  state_bucket_arn = "arn:aws:s3:::${var.state_bucket_name}"
  plan_bucket_arn  = "arn:aws:s3:::${var.plan_bucket_name}"

  effective_vpc_config = var.vpc_config != null ? var.vpc_config : {
    vpc_id             = data.aws_ssm_parameter.vpc_id.value
    subnet_ids         = split(",", data.aws_ssm_parameter.private_subnet_ids.value)
    security_group_ids = [data.aws_ssm_parameter.codebuild_security_group_id.value]
  }
}

# GitHub 앱 설치·저장소 승인은 생성 후 담당자가 콘솔에서 완료한다.
resource "aws_codeconnections_connection" "github" {
  name          = "papers-github-source"
  provider_type = "GitHub"
}

resource "aws_cloudwatch_log_group" "gha_runner" {
  name              = "/papers/codebuild/gha-runner"
  retention_in_days = 14
}

# CodeBuild 기반 GHA 러너의 기본 서비스 역할이다.
# 네트워크 격리(VPC ENI)와 로그·GitHub 연결 권한만 가지며, 인프라 변경 권한과 state/plan 접근 권한은 없다.
data "aws_iam_policy_document" "gha_runner_trust" {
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
      values   = ["arn:aws:codebuild:ap-northeast-1:${var.expected_account_id}:project/papers-gha-runner"]
    }
  }
}

resource "aws_iam_role" "gha_runner" {
  name               = "papers-codebuild-gha-runner"
  assume_role_policy = data.aws_iam_policy_document.gha_runner_trust.json
}

data "aws_iam_policy_document" "gha_runner_base" {
  statement {
    sid       = "WriteRunnerLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.gha_runner.arn}:*"]
  }

  statement {
    sid = "UseApprovedGitHubConnection"
    actions = [
      "codeconnections:GetConnection",
      "codeconnections:GetConnectionToken",
      "codeconnections:UseConnection",
    ]
    resources = [aws_codeconnections_connection.github.arn]
  }
}

resource "aws_iam_role_policy" "gha_runner_base" {
  name   = "runner-logs-and-connection"
  role   = aws_iam_role.gha_runner.id
  policy = data.aws_iam_policy_document.gha_runner_base.json
}

# Private Subnet ENI 관리 권한만 추가한다.
data "aws_iam_policy_document" "gha_runner_vpc" {
  statement {
    sid = "ManageRunnerVpcNetworkInterfaces"
    actions = [
      "ec2:CreateNetworkInterface",
      "ec2:DescribeNetworkInterfaces",
      "ec2:DeleteNetworkInterface",
      "ec2:DescribeSubnets",
      "ec2:DescribeSecurityGroups",
      "ec2:DescribeDhcpOptions",
      "ec2:DescribeVpcs",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "GrantCodeBuildEniPermission"
    actions   = ["ec2:CreateNetworkInterfacePermission"]
    resources = ["arn:aws:ec2:ap-northeast-1:${var.expected_account_id}:network-interface/*"]

    condition {
      test     = "StringEquals"
      variable = "ec2:AuthorizedService"
      values   = ["codebuild.amazonaws.com"]
    }

    condition {
      test     = "ArnEquals"
      variable = "ec2:Subnet"
      values   = [for subnet_id in local.effective_vpc_config.subnet_ids : "arn:aws:ec2:ap-northeast-1:${var.expected_account_id}:subnet/${subnet_id}"]
    }
  }
}

resource "aws_iam_role_policy" "gha_runner_vpc" {
  name   = "runner-vpc-eni"
  role   = aws_iam_role.gha_runner.id
  policy = data.aws_iam_policy_document.gha_runner_vpc.json
}

# Private EKS API 접속이 필요한 GitHub Actions job을 일회성(ephemeral)으로 실행하는 러너 프로젝트다.
resource "aws_codebuild_project" "gha_runner" {
  name          = "papers-gha-runner"
  service_role  = aws_iam_role.gha_runner.arn
  build_timeout = 60

  artifacts {
    type = "NO_ARTIFACTS"
  }

  source {
    type     = "GITHUB"
    location = "https://github.com/hwaryongsunjeong/Papers.git"

    auth {
      type     = "CODECONNECTIONS"
      resource = aws_codeconnections_connection.github.arn
    }
  }

  environment {
    compute_type                = "BUILD_GENERAL1_SMALL"
    image                       = "aws/codebuild/standard:7.0"
    type                        = "LINUX_CONTAINER"
    image_pull_credentials_type = "CODEBUILD"
    privileged_mode             = false
  }

  vpc_config {
    vpc_id             = local.effective_vpc_config.vpc_id
    subnets            = local.effective_vpc_config.subnet_ids
    security_group_ids = local.effective_vpc_config.security_group_ids
  }

  logs_config {
    cloudwatch_logs {
      group_name  = aws_cloudwatch_log_group.gha_runner.name
      stream_name = "runner"
    }
  }

  lifecycle {
    precondition {
      condition     = var.state_bucket_name != var.plan_bucket_name
      error_message = "State and plan buckets must be separate."
    }
  }

  depends_on = [
    aws_iam_role_policy.gha_runner_base,
    aws_iam_role_policy.gha_runner_vpc,
  ]
}

resource "aws_codebuild_webhook" "gha_runner" {
  project_name = aws_codebuild_project.gha_runner.name
  build_type   = "BUILD"

  filter_group {
    filter {
      type    = "EVENT"
      pattern = "WORKFLOW_JOB_QUEUED"
    }
  }
}

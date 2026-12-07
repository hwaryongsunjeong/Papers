# 실행 기반(CodeBuild 프로젝트와 서비스 역할)은 콘솔에서 수동 관리한다.
data "aws_partition" "current" {}

resource "aws_iam_role" "eks_start_workflow" {
  name = "papers-eks-start-workflow"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "states.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "eks_start_workflow" {
  name = "start-codebuild"
  role = aws_iam_role.eks_start_workflow.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = ["codebuild:StartBuild", "codebuild:StopBuild", "codebuild:BatchGetBuilds"]
        Resource = [
          "arn:${data.aws_partition.current.partition}:codebuild:${var.aws_region}:${var.expected_account_id}:project/papers-terraform-plan",
          "arn:${data.aws_partition.current.partition}:codebuild:${var.aws_region}:${var.expected_account_id}:project/papers-terraform-apply"
        ]
      },
      {
        Effect   = "Allow"
        Action   = ["events:PutTargets", "events:PutRule", "events:DescribeRule"]
        Resource = "arn:${data.aws_partition.current.partition}:events:${var.aws_region}:${var.expected_account_id}:rule/StepFunctionsGetEventForCodeBuildStartBuildRule"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
        Resource = "${aws_s3_bucket.velero.arn}/metadata/papers-lifecycle.lock"
      }
    ]
  })
}

resource "aws_sfn_state_machine" "eks_start" {
  name     = "papers-eks-start"
  role_arn = aws_iam_role.eks_start_workflow.arn
  type     = "STANDARD"
  definition = jsonencode({
    Comment = "클러스터 생성 후 같은 develop 커밋으로 플랫폼을 설치한다."
    StartAt = "AcquireLock"
    States = {
      AcquireLock = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::aws-sdk:s3:putObject"
        ResultPath = "$.lock"
        Parameters = {
          Bucket      = aws_s3_bucket.velero.id
          Key         = "metadata/papers-lifecycle.lock"
          IfNoneMatch = "*"
          "Body.$"    = "$$.Execution.Id"
        }
        Next = "PlanCluster"
      }
      PlanCluster = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = "$.clusterPlan"
        Parameters = {
          ProjectName   = "papers-terraform-plan"
          SourceVersion = "develop"
          EnvironmentVariablesOverride = [{
            Name  = "TF_ROOT"
            Value = "cluster"
            Type  = "PLAINTEXT"
          }]
        }
        Catch = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next  = "ApplyCluster"
      }
      ApplyCluster = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = null
        Parameters = {
          ProjectName       = "papers-terraform-apply"
          "SourceVersion.$" = "$.clusterPlan.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "cluster", Type = "PLAINTEXT" },
            { Name = "PLAN_KEY", "Value.$" = "States.ArrayGetItem(States.StringSplit($.clusterPlan.Build.Id, ':'), 1)", Type = "PLAINTEXT" }
          ]
        }
        Catch = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next  = "PlanPlatform"
      }
      PlanPlatform = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = "$.platformPlan"
        Parameters = {
          ProjectName                  = "papers-terraform-plan"
          "SourceVersion.$"            = "$.clusterPlan.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [{ Name = "TF_ROOT", Value = "platform", Type = "PLAINTEXT" }]
        }
        Catch = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next  = "ApplyPlatform"
      }
      ApplyPlatform = {
        Type     = "Task"
        Resource = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        Parameters = {
          ProjectName       = "papers-terraform-apply"
          "SourceVersion.$" = "$.clusterPlan.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "platform", Type = "PLAINTEXT" },
            { Name = "PLAN_KEY", "Value.$" = "States.ArrayGetItem(States.StringSplit($.platformPlan.Build.Id, ':'), 1)", Type = "PLAINTEXT" }
          ]
        }
        ResultPath = null
        Catch      = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next       = "VerifyStart"
      }
      VerifyStart = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = null
        Parameters = {
          ProjectName       = "papers-terraform-apply"
          "SourceVersion.$" = "$.clusterPlan.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "platform", Type = "PLAINTEXT" },
            { Name = "VERIFY_START", Value = "true", Type = "PLAINTEXT" }
          ]
        }
        Catch = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next  = "ReleaseLock"
      }
      ReleaseLock = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::aws-sdk:s3:deleteObject"
        Parameters = { Bucket = aws_s3_bucket.velero.id, Key = "metadata/papers-lifecycle.lock", "IfMatch.$" = "$.lock.ETag" }
        End        = true
      }
      ReleaseOnFailure = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::aws-sdk:s3:deleteObject"
        ResultPath = null
        Parameters = { Bucket = aws_s3_bucket.velero.id, Key = "metadata/papers-lifecycle.lock", "IfMatch.$" = "$.lock.ETag" }
        Next       = "Failed"
      }
      Failed = {
        Type  = "Fail"
        Error = "EksStartFailed"
        Cause = "CodeBuild 실행 실패. 실행 이력과 빌드 로그를 확인한다."
      }
    }
  })
}

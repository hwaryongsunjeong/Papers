data "aws_iam_policy_document" "eks_stop_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["states.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "eks_stop_permissions" {
  statement {
    actions = ["codebuild:StartBuild", "codebuild:StopBuild", "codebuild:BatchGetBuilds"]
    resources = [
      "arn:${data.aws_partition.current.partition}:codebuild:${var.aws_region}:${var.expected_account_id}:project/papers-terraform-destroy",
    ]
  }

  statement {
    actions   = ["events:PutTargets", "events:PutRule", "events:DescribeRule"]
    resources = ["arn:${data.aws_partition.current.partition}:events:${var.aws_region}:${var.expected_account_id}:rule/StepFunctionsGetEventForCodeBuildStartBuildRule"]
  }

  statement {
    actions   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.velero.arn}/metadata/papers-lifecycle.lock"]
  }
}

resource "aws_iam_role" "eks_stop_workflow" {
  name               = "papers-eks-stop-workflow"
  assume_role_policy = data.aws_iam_policy_document.eks_stop_trust.json
}

resource "aws_iam_role_policy" "eks_stop_workflow" {
  name   = "start-destroy-codebuild"
  role   = aws_iam_role.eks_stop_workflow.id
  policy = data.aws_iam_policy_document.eks_stop_permissions.json
}

resource "aws_sfn_state_machine" "eks_stop" {
  name     = "papers-eks-stop"
  role_arn = aws_iam_role.eks_stop_workflow.arn
  type     = "STANDARD"
  definition = jsonencode({
    Comment = "Velero 백업을 검증한 후 platform과 cluster를 순서대로 삭제한다."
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
        Next = "Backup"
      }
      Backup = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = "$.backup"
        Parameters = {
          ProjectName   = "papers-terraform-destroy"
          SourceVersion = "main"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "cluster", Type = "PLAINTEXT" },
            { Name = "BACKUP_ONLY", Value = "true", Type = "PLAINTEXT" },
            { Name = "IS_DESTROY", Value = "false", Type = "PLAINTEXT" }
          ]
        }
        Catch = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next  = "DestroyPlatform"
      }
      DestroyPlatform = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = null
        Parameters = {
          ProjectName       = "papers-terraform-destroy"
          "SourceVersion.$" = "$.backup.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "platform", Type = "PLAINTEXT" },
            { Name = "BACKUP_ONLY", Value = "false", Type = "PLAINTEXT" },
            { Name = "IS_DESTROY", Value = "true", Type = "PLAINTEXT" }
          ]
        }
        Catch = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next  = "DestroyCluster"
      }
      DestroyCluster = {
        Type     = "Task"
        Resource = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        Parameters = {
          ProjectName       = "papers-terraform-destroy"
          "SourceVersion.$" = "$.backup.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "cluster", Type = "PLAINTEXT" },
            { Name = "BACKUP_ONLY", Value = "false", Type = "PLAINTEXT" },
            { Name = "IS_DESTROY", Value = "true", Type = "PLAINTEXT" }
          ]
        }
        ResultPath = null
        Catch      = [{ ErrorEquals = ["States.ALL"], ResultPath = "$.error", Next = "ReleaseOnFailure" }]
        Next       = "CleanupVolumes"
      }
      CleanupVolumes = {
        Type       = "Task"
        Resource   = "arn:${data.aws_partition.current.partition}:states:::codebuild:startBuild.sync"
        ResultPath = null
        Parameters = {
          ProjectName       = "papers-terraform-destroy"
          "SourceVersion.$" = "$.backup.Build.ResolvedSourceVersion"
          EnvironmentVariablesOverride = [
            { Name = "TF_ROOT", Value = "cluster", Type = "PLAINTEXT" },
            { Name = "CLEANUP_VOLUMES", Value = "true", Type = "PLAINTEXT" },
            { Name = "IS_DESTROY", Value = "true", Type = "PLAINTEXT" },
            { Name = "BACKUP_BUILD_ID", "Value.$" = "States.ArrayGetItem(States.StringSplit($.backup.Build.Id, ':'), 1)", Type = "PLAINTEXT" }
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
        Error = "EksStopFailed"
        Cause = "백업 또는 삭제 실패. 실행 이력과 빌드 로그를 확인한다."
      }
    }
  })
}

output "github_connection_arn" {
  description = "CodeConnections ARN for the GitHub repository."
  value       = aws_codeconnections_connection.github.arn
}

output "gha_runner_project_name" {
  description = "CodeBuild-hosted GitHub Actions runner project name."
  value       = aws_codebuild_project.gha_runner.name
}

output "gha_runner_role_arn" {
  description = "Minimal ENI/logs-only IAM role ARN attached to the CodeBuild GHA runner."
  value       = aws_iam_role.gha_runner.arn
}

output "oidc_role_arns" {
  description = "GitHub OIDC IAM role ARNs assumed by Terraform GitHub Actions jobs."
  value = {
    plan      = aws_iam_role.gha_tf_plan.arn
    apply     = aws_iam_role.gha_tf_apply.arn
    destroy   = aws_iam_role.gha_tf_destroy.arn
    bootstrap = aws_iam_role.gha_bootstrap.arn
  }
}

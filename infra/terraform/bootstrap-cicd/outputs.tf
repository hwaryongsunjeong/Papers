output "github_connection_arn" {
  description = "Complete the GitHub installation approval in the AWS Console before starting builds."
  value       = aws_codeconnections_connection.github.arn
}

output "project_names" {
  value = { for action, project in aws_codebuild_project.terraform : action => project.name }
}

output "service_role_arns" {
  value = { for action, role in aws_iam_role.terraform : action => role.arn }
}

output "target" {
  description = "민감하지 않은 root 대상 정보"
  value = {
    root        = "foundation"
    environment = var.environment
    region      = var.aws_region
  }
}

output "web_ecr_repository_url" {
  description = "웹 이미지 ECR 저장소 URL"
  value       = aws_ecr_repository.web.repository_url
}

output "lms_web_ecr_repository_url" {
  description = "LMS 웹 이미지 ECR 저장소 URL"
  value       = aws_ecr_repository.lms_web.repository_url
}

output "vllm_openai_ecr_repository_url" {
  description = "vLLM 추론 엔진 미러 ECR 저장소 URL"
  value       = aws_ecr_repository.vllm_openai.repository_url
}

output "github_web_ecr_role_arn" {
  description = "GitHub Actions의 웹 이미지 게시 역할 ARN"
  value       = aws_iam_role.github_web_ecr.arn
}

output "network_parameter_names" {
  description = "다른 root에 제공하는 네트워크 Parameter Store 이름"
  value       = { for key, parameter in aws_ssm_parameter.network : key => parameter.name }
}

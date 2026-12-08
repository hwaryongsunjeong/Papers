# Terraform 내장 리소스와 고정 이름의 비민감 SSM 파라미터 1개로
# CodeBuild 저장 plan 적용, state 기록, plan/apply 최소 권한 분리를 확인한다.
# 1단계 실행 검증이 끝나면 이 root와 시험 리소스는 정리 대상이다.

resource "terraform_data" "receipt" {
  input = {
    purpose        = "papers-codebuild-execution-check"
    schema_version = 1
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_ssm_parameter" "execution_check" {
  name        = "/papers/execution-check/verification"
  description = "Non-sensitive parameter used to verify CodeBuild Terraform plan/apply permissions."
  type        = "String"
  value       = "papers-codebuild-execution-check-v1"
}

output "receipt" {
  description = "저장 plan 적용 후 state에 기록된 고정 확인 값."
  value       = terraform_data.receipt.output
}

output "ssm_parameter_name" {
  description = "실제 AWS 생성 경로 확인에 사용하는 고정 SSM 파라미터 이름."
  value       = aws_ssm_parameter.execution_check.name
}

output "ssm_parameter_version" {
  description = "적용된 SSM 파라미터 버전."
  value       = aws_ssm_parameter.execution_check.version
}

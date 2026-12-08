# Terraform 내장 리소스만 사용하여 저장 plan 적용과 state 기록을 확인한다.
resource "terraform_data" "receipt" {
  input = {
    purpose        = "papers-codebuild-execution-check"
    schema_version = 1
  }

  lifecycle {
    prevent_destroy = true
  }
}

output "receipt" {
  description = "저장 plan 적용 후 state에 기록된 고정 확인 값."
  value       = terraform_data.receipt.output
}

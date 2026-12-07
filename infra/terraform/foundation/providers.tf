provider "aws" {
  region              = var.aws_region
  allowed_account_ids = [var.expected_account_id]

  default_tags {
    tags = {
      Project     = "Papers"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# AWS 자원이 아직 없어도 plan 시 provider의 계정 검증을 실행한다.
data "aws_caller_identity" "current" {}

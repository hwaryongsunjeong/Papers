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

# CloudFront용 ACM 인증서는 반드시 us-east-1 리전에서 발급해야 한다.
provider "aws" {
  alias               = "us_east_1"
  region              = "us-east-1"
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

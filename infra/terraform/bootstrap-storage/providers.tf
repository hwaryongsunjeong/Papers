provider "aws" {
  region              = "ap-northeast-1"
  allowed_account_ids = [var.expected_account_id]
}

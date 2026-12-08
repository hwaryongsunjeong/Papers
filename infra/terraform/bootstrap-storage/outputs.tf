output "state_bucket_name" {
  description = "Versioned S3 bucket for Terraform state and lock objects."
  value       = aws_s3_bucket.terraform["state"].id
}

output "plan_bucket_name" {
  description = "Versioned S3 bucket for reviewed plans retained for 15 days."
  value       = aws_s3_bucket.terraform["plan"].id
}

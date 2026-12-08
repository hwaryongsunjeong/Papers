locals {
  bucket_names = {
    state = "papers-tfstate-${var.expected_account_id}-prod"
    plan  = "papers-tfplan-${var.expected_account_id}-prod"
  }
}

# This root survives cluster teardown. State must never expire with plans.
resource "aws_s3_bucket" "terraform" {
  for_each = local.bucket_names
  bucket   = each.value

  tags = {
    Project   = "papers"
    ManagedBy = "terraform"
    Purpose   = "terraform-${each.key}"
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_public_access_block" "terraform" {
  for_each = aws_s3_bucket.terraform
  bucket   = each.value.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "terraform" {
  for_each = aws_s3_bucket.terraform
  bucket   = each.value.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_versioning" "terraform" {
  for_each = aws_s3_bucket.terraform
  bucket   = each.value.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "terraform" {
  for_each = aws_s3_bucket.terraform
  bucket   = each.value.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_policy" "require_tls" {
  for_each = aws_s3_bucket.terraform
  bucket   = each.value.id
  policy   = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "DenyInsecureTransport"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [each.value.arn, "${each.value.arn}/*"]
      Condition = {
        Bool = { "aws:SecureTransport" = "false" }
      }
    }]
  })
}

# The plan bucket contains disposable plans only; no state or backups belong here.
resource "aws_s3_bucket_lifecycle_configuration" "plan" {
  bucket = aws_s3_bucket.terraform["plan"].id

  depends_on = [aws_s3_bucket_versioning.terraform]

  rule {
    id     = "expire-saved-plans"
    status = "Enabled"

    filter {}

    expiration {
      days = 15
    }

    noncurrent_version_expiration {
      noncurrent_days = 1
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }
}

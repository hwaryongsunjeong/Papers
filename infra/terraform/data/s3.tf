# 서비스별 비공개 S3 버킷 (MSA 소유권·수명 주기·IAM 완전 격리).
# - document_exports (papers-document-exports-prod): Document 서비스 전용 — 일반·학습·AI Lab 보고서 내보내기 산출물 및 Presigned URL 재사용
# - ailab_artifacts  (papers-ailab-artifacts-prod):  AI Lab 서비스 전용 — 사용자 업로드 CSV 및 모델 비교 실험 원본 결과 (보고서 문서는 Document가 소유)
# - observability    (papers-observability-prod):    관측성 스택 전용 — Loki 로그·Tempo 트레이스 장기 저장 (30일 자동 만료)
# - llm_models       (papers-llm-models-prod):       vLLM 모델 캐시 전용 — HuggingFace 모델 가중치 미러링(S3 Gateway Endpoint로 NAT $0 로드)

locals {
  app_buckets = {
    document_exports = {
      name        = "papers-document-exports-${var.environment}"
      expire_days = null
    }
    ailab_artifacts = {
      name        = "papers-ailab-artifacts-${var.environment}"
      expire_days = null
    }
    observability = {
      name        = "papers-observability-${var.environment}"
      expire_days = 30
    }
    llm_models = {
      name        = "papers-llm-models-${var.environment}"
      expire_days = null
    }
  }
}

resource "aws_s3_bucket" "app" {
  for_each      = local.app_buckets
  bucket        = each.value.name
  force_destroy = false
  tags          = { Name = each.value.name }
}

resource "aws_s3_bucket_public_access_block" "app" {
  for_each                = aws_s3_bucket.app
  bucket                  = each.value.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "app" {
  for_each = aws_s3_bucket.app
  bucket   = each.value.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "app" {
  for_each = aws_s3_bucket.app
  bucket   = each.value.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "app" {
  for_each = aws_s3_bucket.app
  bucket   = each.value.id

  rule {
    id     = "cleanup-multipart-and-old-versions"
    status = "Enabled"

    filter {}

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }

    noncurrent_version_expiration {
      noncurrent_days = 30
    }

    dynamic "expiration" {
      for_each = local.app_buckets[each.key].expire_days != null ? [local.app_buckets[each.key].expire_days] : []
      content {
        days = expiration.value
      }
    }
  }
}

data "aws_iam_policy_document" "app_bucket_tls_only" {
  for_each = aws_s3_bucket.app

  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]
    resources = [
      each.value.arn,
      "${each.value.arn}/*",
    ]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "app" {
  for_each = aws_s3_bucket.app
  bucket   = each.value.id
  policy   = data.aws_iam_policy_document.app_bucket_tls_only[each.key].json
}

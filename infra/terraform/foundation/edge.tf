# 외부 진입 경로 기반(영구 유지): Route 53 + ACM(us-east-1) + CloudFront(무료 티어) + S3 점검 페이지.
# EKS가 내려간 동안 CloudFront는 비공개 S3 점검 페이지를 제공하고,
# EKS 기동 시 eks-start.yaml이 VPC Origin(사설 NLB)으로 전환한다.

locals {
  edge_domain_name = "paperbird.cloud"
  edge_aliases = [
    "paperbird.cloud",
    "argocd.paperbird.cloud",
    "grafana.paperbird.cloud",
    "lms.paperbird.cloud",
  ]
  # AWS Managed CloudFront Policies (무료 티어, 추가 비용 없음)
  cf_caching_optimized_policy_id = "658327ea-f89d-4fab-a63d-7e88639e58f6"
}

data "aws_route53_zone" "main" {
  name         = "${local.edge_domain_name}."
  private_zone = false
}

# 1. ACM 인증서 (CloudFront 요구사항에 따라 us-east-1)
resource "aws_acm_certificate" "edge" {
  provider                  = aws.us_east_1
  domain_name               = local.edge_domain_name
  subject_alternative_names = ["*.${local.edge_domain_name}"]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "edge_cert_validation" {
  for_each = {
    for dvo in aws_acm_certificate.edge.domain_validation_options : dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  }

  allow_overwrite = true
  name            = each.value.name
  records         = [each.value.record]
  ttl             = 60
  type            = each.value.type
  zone_id         = data.aws_route53_zone.main.zone_id
}

resource "aws_acm_certificate_validation" "edge" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.edge.arn
  validation_record_fqdns = [for record in aws_route53_record.edge_cert_validation : record.fqdn]
}

# 2. 비공개 S3 점검 페이지 버킷 (OAC 전용 접근)
resource "aws_s3_bucket" "maintenance" {
  bucket        = "papers-maintenance-${var.expected_account_id}"
  force_destroy = false
}

resource "aws_s3_bucket_public_access_block" "maintenance" {
  bucket                  = aws_s3_bucket.maintenance.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "maintenance" {
  bucket = aws_s3_bucket.maintenance.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# 점검용 index.html은 풀스택 디자인에 맞춰 s3://papers-maintenance-<account>/index.html 에 수동 업로드한다.

# 3. CloudFront OAC 및 무료 티어 배포 (SNI-only TLS, 유료 WAF/Origin Shield 미사용)
resource "aws_cloudfront_origin_access_control" "maintenance" {
  name                              = "papers-maintenance-oac"
  description                       = "OAC for Papers maintenance S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "edge" {
  enabled             = true
  is_ipv6_enabled     = true
  comment             = "Papers Edge Distribution (VPC Origin + Maintenance S3)"
  default_root_object = "index.html"
  price_class         = "PriceClass_200"
  aliases             = local.edge_aliases

  origin {
    domain_name              = aws_s3_bucket.maintenance.bucket_regional_domain_name
    origin_id                = "maintenance-s3"
    origin_access_control_id = aws_cloudfront_origin_access_control.maintenance.id
  }

  default_cache_behavior {
    target_origin_id       = "maintenance-s3"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = local.cf_caching_optimized_policy_id
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.edge.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  # eks-start/eks-stop 워크플로가 VPC Origin(사설 NLB)과 maintenance-s3 사이를 동적 전환한다.
  lifecycle {
    ignore_changes = [
      origin,
      default_root_object,
      default_cache_behavior[0].target_origin_id,
      default_cache_behavior[0].cache_policy_id,
      default_cache_behavior[0].origin_request_policy_id,
      custom_error_response,
    ]
  }
}

data "aws_iam_policy_document" "maintenance_s3_policy" {
  statement {
    sid       = "AllowCloudFrontOacRead"
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.maintenance.arn}/*"]

    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.edge.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "maintenance" {
  bucket = aws_s3_bucket.maintenance.id
  policy = data.aws_iam_policy_document.maintenance_s3_policy.json
}

# 4. Route 53 Alias 레코드 (A / AAAA)
resource "aws_route53_record" "edge_a" {
  for_each = toset(local.edge_aliases)
  zone_id  = data.aws_route53_zone.main.zone_id
  name     = each.value
  type     = "A"

  alias {
    name                   = aws_cloudfront_distribution.edge.domain_name
    zone_id                = aws_cloudfront_distribution.edge.hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_route53_record" "edge_aaaa" {
  for_each = toset(local.edge_aliases)
  zone_id  = data.aws_route53_zone.main.zone_id
  name     = each.value
  type     = "AAAA"

  alias {
    name                   = aws_cloudfront_distribution.edge.domain_name
    zone_id                = aws_cloudfront_distribution.edge.hosted_zone_id
    evaluate_target_health = false
  }
}

# 5. 워크플로(eks-start/eks-stop)가 CloudFront origin을 전환할 수 있도록 SSM에 게시
resource "aws_ssm_parameter" "edge" {
  for_each = {
    "distribution-id"     = aws_cloudfront_distribution.edge.id
    "distribution-domain" = aws_cloudfront_distribution.edge.domain_name
    "maintenance-bucket"  = aws_s3_bucket.maintenance.id
  }
  name  = "/papers/edge/${each.key}"
  type  = "String"
  value = each.value
}

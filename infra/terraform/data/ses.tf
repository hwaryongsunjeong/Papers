# 학부모 문서 발송용 SES 도메인 신원 및 Route 53 DKIM 자동 검증 (paperbird.cloud).
# 참고: SES 프로덕션 접근(샌드박스 해제)은 AWS 콘솔에서 별도 수동 승인 요청이 필요하다.

locals {
  ses_domain = "paperbird.cloud"
}

data "aws_route53_zone" "main" {
  name         = "${local.ses_domain}."
  private_zone = false
}

resource "aws_sesv2_email_identity" "domain" {
  email_identity = local.ses_domain
}

resource "aws_route53_record" "ses_dkim" {
  count   = 3
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}._domainkey.${local.ses_domain}"
  type    = "CNAME"
  ttl     = 600
  records = ["${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}.dkim.amazonses.com"]
}

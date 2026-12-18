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

# 수신 측(Gmail 등)이 확인하는 DMARC 정책. SES DKIM 서명(d=paperbird.cloud)이 정렬돼 DMARC를 통과한다.
# 사용자 지정 MAIL FROM이 없어 SPF는 정렬되지 않으므로 DKIM 정렬에 의존한다.
# 처음에는 모니터링 정책(p=none)으로 시작한다. 집계 보고 수신 주소(rua)는 운영 메일함이 정해지면 추가하고,
# 발송이 안정되면 quarantine으로 강화한다. SES 샌드박스 해제 신청 전에 적용한다.
resource "aws_route53_record" "dmarc" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "_dmarc.${local.ses_domain}"
  type    = "TXT"
  ttl     = 600
  records = ["v=DMARC1; p=none"]
}

# 학부모 메일 전달 결과(SES 이벤트) 수신:
# 구성 세트 → 전용 SNS 토픽(고객 관리형 KMS 키) → 기존 papers-document-parent-mail-jobs 큐(messaging.tf 구독).
# SES 이벤트에는 수신 주소와 메일 헤더가 들어 있어 토픽을 암호화한다. 기존 토픽의 AWS 관리형 키(alias/aws/sns)는
# 키 정책을 바꿀 수 없어 SES가 게시하지 못하므로 이 토픽만 전용 고객 관리형 키를 쓴다.
# 발송 코드가 ConfigurationSetName을 지정하기 전까지는 이벤트가 생기지 않는다.
# 설계: tracks/fullstack/docs/design/2026-12-18-parent-mail-delivery-events.md §5.2
locals {
  ses_parent_mail_configuration_set = "papers-parent-mail"
  ses_parent_mail_events_topic      = "papers-ses-parent-mail-events"
  # 정책은 리소스 속성 대신 이름으로 만든 ARN을 쓴다. 구성 세트에 대기 중인 변경이 있으면
  # 속성을 참조한 정책 문서가 apply 시점에 다시 계산돼 plan에 가짜 변경으로 나타나기 때문이다.
  ses_parent_mail_configuration_set_arn = "arn:aws:ses:${var.aws_region}:${var.expected_account_id}:configuration-set/papers-parent-mail"
  # SES 이벤트 게시 여부. 2026-12-18 사용자 결정으로 다시 켰다(#221에서 일시 중지).
  # 메일 워커의 SES 이벤트 분기 코드(#208 설계)가 배포되기 전에는 구성 세트를 지정한 발송의 이벤트가
  # 메일 작업 큐에서 파싱 실패 후 DLQ로 간다(14일 보관). 분기 코드 배포 후 DLQ를 원 큐로 되돌려 처리한다.
  ses_parent_mail_event_publishing = true
}

resource "aws_sesv2_configuration_set" "parent_mail" {
  configuration_set_name = local.ses_parent_mail_configuration_set

  sending_options {
    sending_enabled = true
  }

  # 설정하지 않은 delivery_options.max_delivery_seconds를 AWS는 0으로 돌려주고 provider는 null로
  # 맞추려 해 plan마다 변경이 나타난다(2026-12-18 확인). 이 블록은 관리하지 않으므로 차이를 무시한다.
  lifecycle {
    ignore_changes = [delivery_options]
  }
}

data "aws_iam_policy_document" "ses_parent_mail_events_key" {
  statement {
    sid       = "AllowAccountAdministration"
    actions   = ["kms:*"]
    resources = ["*"]

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${var.expected_account_id}:root"]
    }
  }

  # Terraform apply 역할의 키 관리 권한은 이 키 정책이 직접 준다(IAM 정책에는 생성·별칭 권한만 둔다).
  # CreateKey의 키 정책 잠금 방지 검사도 이 구문으로 통과한다.
  statement {
    sid = "AllowTerraformApplyKeyAdministration"
    actions = [
      "kms:DescribeKey",
      "kms:GetKeyPolicy",
      "kms:PutKeyPolicy",
      "kms:GetKeyRotationStatus",
      "kms:EnableKeyRotation",
      "kms:ListResourceTags",
      "kms:TagResource",
      "kms:UntagResource",
      "kms:UpdateKeyDescription",
      "kms:CreateAlias",
      "kms:DeleteAlias",
      "kms:UpdateAlias",
      "kms:ScheduleKeyDeletion",
    ]
    resources = ["*"]

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${var.expected_account_id}:role/papers-gha-tf-apply"]
    }
  }

  statement {
    sid       = "AllowSesToPublishToEncryptedTopic"
    actions   = ["kms:GenerateDataKey*", "kms:Decrypt"]
    resources = ["*"]

    principals {
      type        = "Service"
      identifiers = ["ses.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.expected_account_id]
    }

    condition {
      test     = "ArnLike"
      variable = "aws:SourceArn"
      values   = [local.ses_parent_mail_configuration_set_arn]
    }
  }
}

resource "aws_kms_key" "ses_parent_mail_events" {
  description             = "Encrypts SES parent mail events on ${local.ses_parent_mail_events_topic}"
  enable_key_rotation     = true
  deletion_window_in_days = 30
  policy                  = data.aws_iam_policy_document.ses_parent_mail_events_key.json
  tags                    = { Name = local.ses_parent_mail_events_topic }
}

resource "aws_kms_alias" "ses_parent_mail_events" {
  name          = "alias/${local.ses_parent_mail_events_topic}"
  target_key_id = aws_kms_key.ses_parent_mail_events.key_id
}

resource "aws_sns_topic" "ses_parent_mail_events" {
  name              = local.ses_parent_mail_events_topic
  kms_master_key_id = aws_kms_key.ses_parent_mail_events.arn
  tags              = { Name = local.ses_parent_mail_events_topic }
}

data "aws_iam_policy_document" "ses_parent_mail_events_topic" {
  # 사용자 정의 토픽 정책은 기본 정책을 대체하므로 계정 소유자 권한을 함께 둔다.
  statement {
    sid = "AllowAccountTopicManagement"
    actions = [
      "sns:GetTopicAttributes",
      "sns:SetTopicAttributes",
      "sns:AddPermission",
      "sns:RemovePermission",
      "sns:DeleteTopic",
      "sns:Subscribe",
      "sns:ListSubscriptionsByTopic",
      "sns:Publish",
    ]
    resources = [aws_sns_topic.ses_parent_mail_events.arn]

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${var.expected_account_id}:root"]
    }
  }

  statement {
    sid       = "AllowSesConfigurationSetPublish"
    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.ses_parent_mail_events.arn]

    principals {
      type        = "Service"
      identifiers = ["ses.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceAccount"
      values   = [var.expected_account_id]
    }

    condition {
      test     = "ArnLike"
      variable = "AWS:SourceArn"
      values   = [local.ses_parent_mail_configuration_set_arn]
    }
  }
}

resource "aws_sns_topic_policy" "ses_parent_mail_events" {
  arn    = aws_sns_topic.ses_parent_mail_events.arn
  policy = data.aws_iam_policy_document.ses_parent_mail_events_topic.json
}

resource "aws_sesv2_configuration_set_event_destination" "parent_mail_sns" {
  configuration_set_name = aws_sesv2_configuration_set.parent_mail.configuration_set_name
  event_destination_name = "papers-parent-mail-sns"

  event_destination {
    enabled              = local.ses_parent_mail_event_publishing
    matching_event_types = ["SEND", "DELIVERY", "BOUNCE", "COMPLAINT", "REJECT", "DELIVERY_DELAY"]

    sns_destination {
      topic_arn = aws_sns_topic.ses_parent_mail_events.arn
    }
  }

  # SES가 게시 권한을 갖고, 이벤트를 받을 큐 구독이 준비된 뒤에 대상을 만든다.
  depends_on = [
    aws_kms_key.ses_parent_mail_events,
    aws_sns_topic_policy.ses_parent_mail_events,
    aws_sns_topic_subscription.parent_mail_ses_events,
  ]
}

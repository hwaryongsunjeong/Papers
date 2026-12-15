# Preserve this address so the existing papers-user remains tracked during rename.
resource "aws_iam_user" "papers_user" {
  name = "papers-user1"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_iam_user_policy_attachment" "read_only" {
  user       = aws_iam_user.papers_user.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_user_policy_attachment" "local_dev_signin" {
  user       = aws_iam_user.papers_user.name
  policy_arn = "arn:aws:iam::aws:policy/SignInLocalDevelopmentAccess"
}

resource "aws_iam_user" "additional_users" {
  for_each = toset(["papers-user2", "papers-user3", "papers-user4"])
  name     = each.value

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_iam_user_policy_attachment" "additional_read_only" {
  for_each = aws_iam_user.additional_users
  user     = each.value.name

  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_user_policy_attachment" "additional_local_dev_signin" {
  for_each = aws_iam_user.additional_users
  user     = each.value.name

  policy_arn = "arn:aws:iam::aws:policy/SignInLocalDevelopmentAccess"
}

# 운영자 4명이 인프라 생성·삭제 없이 우리 리소스(SQS·SNS·RDS·SES·업무 S3) 내부 데이터만 자유롭게 사용할 수 있는 정책이다.
data "aws_iam_policy_document" "operator_data_plane" {
  statement {
    sid = "UsePapersSqsDataPlane"
    actions = [
      "sqs:SendMessage",
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
      "sqs:GetQueueUrl",
    ]
    resources = ["arn:aws:sqs:ap-northeast-1:${var.expected_account_id}:papers-*"]
  }

  statement {
    sid = "UsePapersSnsDataPlane"
    actions = [
      "sns:Publish",
      "sns:GetTopicAttributes",
      "sns:ListSubscriptionsByTopic",
    ]
    resources = ["arn:aws:sns:ap-northeast-1:${var.expected_account_id}:papers-*"]
  }

  statement {
    sid       = "ConnectPapersRdsIamAuth"
    actions   = ["rds-db:connect"]
    resources = ["arn:aws:rds-db:ap-northeast-1:${var.expected_account_id}:dbuser:*/papers*"]
  }

  statement {
    sid = "SendPapersSesEmail"
    actions = [
      "ses:SendEmail",
      "ses:SendRawEmail",
    ]
    resources = ["*"]
  }

  statement {
    sid = "UsePapersAppS3Objects"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
      "s3:ListBucket",
    ]
    resources = [
      "arn:aws:s3:::papers-*",
      "arn:aws:s3:::papers-*/*",
    ]
  }

  statement {
    sid = "ManagePapersSecretsManager"
    actions = [
      "secretsmanager:CreateSecret",
      "secretsmanager:PutSecretValue",
      "secretsmanager:UpdateSecret",
      "secretsmanager:GetSecretValue",
      "secretsmanager:DescribeSecret",
      "secretsmanager:TagResource",
      "secretsmanager:UntagResource",
    ]
    resources = [
      "arn:aws:secretsmanager:ap-northeast-1:${var.expected_account_id}:secret:papers/*",
    ]
  }

  # Terraform state·plan·Velero 백업 버킷은 실수 방지를 위해 쓰기·삭제를 명시적으로 차단한다.
  statement {
    sid    = "ProtectInfraAndBackupBuckets"
    effect = "Deny"
    actions = [
      "s3:PutObject",
      "s3:DeleteObject",
      "s3:DeleteObjectVersion",
      "s3:DeleteBucket",
    ]
    resources = [
      "arn:aws:s3:::papers-tfstate-*",
      "arn:aws:s3:::papers-tfstate-*/*",
      "arn:aws:s3:::papers-tfplan-*",
      "arn:aws:s3:::papers-tfplan-*/*",
      "arn:aws:s3:::papers-velero-*",
      "arn:aws:s3:::papers-velero-*/*",
    ]
  }
}

resource "aws_iam_policy" "operator_data_plane" {
  name        = "papers-operator-data-plane"
  description = "Data-plane access to Papers SQS, SNS, RDS, SES, and app S3 buckets without resource creation or deletion."
  policy      = data.aws_iam_policy_document.operator_data_plane.json
}

resource "aws_iam_user_policy_attachment" "data_plane" {
  user       = aws_iam_user.papers_user.name
  policy_arn = aws_iam_policy.operator_data_plane.arn
}

resource "aws_iam_user_policy_attachment" "additional_data_plane" {
  for_each   = aws_iam_user.additional_users
  user       = each.value.name
  policy_arn = aws_iam_policy.operator_data_plane.arn
}

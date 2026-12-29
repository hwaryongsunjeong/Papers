# 6단계 데이터 계층(data root: RDS MySQL, 비공개 앱 S3, SNS/SQS/DLQ, SES) 전용 최소 IAM 정책.
# papers-gha-tf-apply 인라인 정책이 AWS 10,240B 한도에 근접했으므로 Customer Managed Policy로 분리 부착한다.
# 관리형 정책 한도(공백 제외 6,144자)에 맞추기 위해 gha_tf_apply_data는 Sid 대신 주석으로 구문 이름을 남긴다.
# Sid는 권한에 영향이 없다. 2026-12-18 기준 약 5,860자(배포본 5,681자에서 Sid 제거 후 SES·KMS 구문 추가).

data "aws_iam_policy_document" "gha_tf_plan_data" {
  statement {
    sid = "ReadDataLayerResourcesForPlan"
    actions = [
      "rds:Describe*",
      "rds:ListTagsForResource",
      "sns:GetTopicAttributes",
      "sns:GetSubscriptionAttributes",
      "sns:ListSubscriptionsByTopic",
      "sns:ListTagsForResource",
      "sqs:GetQueueAttributes",
      "sqs:GetQueueUrl",
      "sqs:ListQueueTags",
      "ses:GetEmailIdentity",
      "ses:GetAccount",
      "ses:ListTagsForResource",
      "ses:GetConfigurationSet",
      "ses:GetConfigurationSetEventDestinations",
      "secretsmanager:DescribeSecret",
      "secretsmanager:GetResourcePolicy",
      "kms:DescribeKey",
      "kms:ListAliases",
      "kms:GetKeyPolicy",
      "kms:GetKeyRotationStatus",
      "kms:ListResourceTags",
      "events:DescribeRule",
      "events:ListTargetsByRule",
      "events:ListTagsForResource",
      "iam:GetInstanceProfile",
      "iam:ListInstanceProfileTags",
    ]
    resources = ["*"]
  }
}

resource "aws_iam_policy" "gha_tf_plan_data" {
  name        = "papers-gha-tf-plan-data"
  description = "Read-only data layer permissions for papers-gha-tf-plan"
  policy      = data.aws_iam_policy_document.gha_tf_plan_data.json
}

resource "aws_iam_role_policy_attachment" "gha_tf_plan_data" {
  role       = aws_iam_role.gha_tf_plan.name
  policy_arn = aws_iam_policy.gha_tf_plan_data.arn
}

data "aws_iam_policy_document" "gha_tf_apply_data" {
  statement {
    # ManagePapersRds
    actions = [
      "rds:Describe*",
      "rds:ListTagsForResource",
      "rds:AddTagsToResource",
      "rds:RemoveTagsFromResource",
      "rds:CreateDBSubnetGroup",
      "rds:ModifyDBSubnetGroup",
      "rds:DeleteDBSubnetGroup",
      "rds:CreateDBParameterGroup",
      "rds:ModifyDBParameterGroup",
      "rds:ResetDBParameterGroup",
      "rds:DeleteDBParameterGroup",
      "rds:CreateDBInstance",
      "rds:ModifyDBInstance",
      "rds:DeleteDBInstance",
      "rds:RebootDBInstance",
      "rds:StartDBInstance",
      "rds:StopDBInstance",
    ]
    resources = [
      "arn:aws:rds:us-east-1:${var.expected_account_id}:db:papers-*",
      "arn:aws:rds:us-east-1:${var.expected_account_id}:subgrp:papers-*",
      "arn:aws:rds:us-east-1:${var.expected_account_id}:pg:papers-*",
      "arn:aws:rds:us-east-1:${var.expected_account_id}:og:*",
    ]
  }

  statement {
    # DescribeRdsGlobal
    actions   = ["rds:Describe*"]
    resources = ["*"]
  }

  statement {
    # CreateRdsServiceLinkedRole
    actions   = ["iam:CreateServiceLinkedRole"]
    resources = ["arn:aws:iam::${var.expected_account_id}:role/aws-service-role/rds.amazonaws.com/AWSServiceRoleForRDS"]
    condition {
      test     = "StringEquals"
      variable = "iam:AWSServiceName"
      values   = ["rds.amazonaws.com"]
    }
  }

  statement {
    # ManageRdsMasterSecretAndKms
    actions = [
      "secretsmanager:CreateSecret",
      "secretsmanager:DescribeSecret",
      "secretsmanager:PutSecretValue",
      "secretsmanager:UpdateSecret",
      "secretsmanager:DeleteSecret",
      "secretsmanager:TagResource",
      "secretsmanager:UntagResource",
      "secretsmanager:GetResourcePolicy",
      "secretsmanager:PutResourcePolicy",
      "secretsmanager:DeleteResourcePolicy",
      "secretsmanager:RotateSecret",
      "secretsmanager:CancelRotateSecret",
    ]
    resources = [
      "arn:aws:secretsmanager:us-east-1:${var.expected_account_id}:secret:rds!*",
      "arn:aws:secretsmanager:us-east-1:${var.expected_account_id}:secret:papers/*",
    ]
  }

  statement {
    # UseDefaultKmsForRdsAndSecrets
    actions = [
      "kms:CreateGrant",
      "kms:DescribeKey",
      "kms:ListAliases",
      "kms:RetireGrant",
    ]
    resources = ["*"]
  }

  statement {
    # ManagePapersAppBuckets
    actions = [
      "s3:CreateBucket",
      "s3:DeleteBucket",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:ListBucket",
      "s3:PutBucketVersioning",
      "s3:PutBucketPublicAccessBlock",
      "s3:PutEncryptionConfiguration",
      "s3:PutLifecycleConfiguration",
      "s3:PutBucketPolicy",
      "s3:DeleteBucketPolicy",
      "s3:PutBucketTagging",
    ]
    resources = [
      "arn:aws:s3:::papers-document-exports-prod",
      "arn:aws:s3:::papers-ailab-artifacts-prod",
      "arn:aws:s3:::papers-observability-prod",
      "arn:aws:s3:::papers-llm-models-prod",
    ]
  }

  statement {
    # ManagePapersMessaging
    actions = [
      "sns:CreateTopic",
      "sns:DeleteTopic",
      "sns:GetTopicAttributes",
      "sns:SetTopicAttributes",
      "sns:Subscribe",
      "sns:Unsubscribe",
      "sns:GetSubscriptionAttributes",
      "sns:SetSubscriptionAttributes",
      "sns:ListSubscriptionsByTopic",
      "sns:TagResource",
      "sns:UntagResource",
      "sns:ListTagsForResource",
      "sqs:CreateQueue",
      "sqs:DeleteQueue",
      "sqs:GetQueueAttributes",
      "sqs:SetQueueAttributes",
      "sqs:GetQueueUrl",
      "sqs:TagQueue",
      "sqs:UntagQueue",
      "sqs:ListQueueTags",
    ]
    resources = [
      "arn:aws:sns:us-east-1:${var.expected_account_id}:papers-*",
      "arn:aws:sqs:us-east-1:${var.expected_account_id}:papers-*",
    ]
  }

  statement {
    # ManagePapersSesIdentity
    actions = [
      "ses:CreateEmailIdentity",
      "ses:GetEmailIdentity",
      "ses:DeleteEmailIdentity",
      "ses:PutEmailIdentityDkimAttributes",
      "ses:PutEmailIdentityDkimSigningAttributes",
      "ses:PutEmailIdentityMailFromAttributes",
      "ses:PutEmailIdentityFeedbackAttributes",
      "ses:TagResource",
      "ses:UntagResource",
      "ses:ListTagsForResource",
      "ses:GetAccount",
    ]
    resources = ["*"]
  }

  statement {
    # ManageEsoAndWorkloadPodIdentityRoles
    actions = [
      "iam:CreateRole",
      "iam:GetRole",
      "iam:UpdateAssumeRolePolicy",
      "iam:DeleteRole",
      "iam:PutRolePolicy",
      "iam:GetRolePolicy",
      "iam:DeleteRolePolicy",
      "iam:AttachRolePolicy",
      "iam:DetachRolePolicy",
      "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies",
      "iam:ListInstanceProfilesForRole",
      "iam:TagRole",
      "iam:UntagRole",
      "iam:ListRoleTags",
    ]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-external-secrets",
      "arn:aws:iam::${var.expected_account_id}:role/papers-workload-*",
    ]
  }

  statement {
    # ManageKarpenterEventsAndSpotSlr
    actions = [
      "events:PutRule",
      "events:DeleteRule",
      "events:DescribeRule",
      "events:PutTargets",
      "events:RemoveTargets",
      "events:ListTargetsByRule",
      "events:TagResource",
      "events:UntagResource",
      "events:ListTagsForResource",
    ]
    resources = ["arn:aws:events:us-east-1:${var.expected_account_id}:rule/papers-karpenter-*"]
  }

  statement {
    # PassEsoAndWorkloadPodIdentityRoles
    actions = ["iam:PassRole"]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-external-secrets",
      "arn:aws:iam::${var.expected_account_id}:role/papers-workload-*",
    ]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["pods.eks.amazonaws.com", "eks.amazonaws.com"]
    }
  }

  statement {
    # ManageBastionEc2Lifecycle
    actions = [
      "ec2:TerminateInstances",
      "ec2:ModifyInstanceAttribute",
      "ec2:ModifyInstanceMetadataOptions",
      "ec2:StartInstances",
      "ec2:StopInstances",
      "ec2:AssociateIamInstanceProfile",
      "ec2:DisassociateIamInstanceProfile",
    ]
    resources = ["*"]
  }

  statement {
    # ReadAl2023PublicAmiParameter
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:us-east-1::parameter/aws/service/ami-amazon-linux-latest/*"]
  }

  statement {
    # ManageBastionInstanceProfile
    actions = [
      "iam:CreateInstanceProfile",
      "iam:GetInstanceProfile",
      "iam:DeleteInstanceProfile",
      "iam:AddRoleToInstanceProfile",
      "iam:RemoveRoleFromInstanceProfile",
      "iam:TagInstanceProfile",
      "iam:UntagInstanceProfile",
      "iam:ListInstanceProfileTags",
    ]
    resources = ["arn:aws:iam::${var.expected_account_id}:instance-profile/papers-rds-bastion"]
  }

  statement {
    # PassBastionRoleToEc2
    actions   = ["iam:PassRole"]
    resources = ["arn:aws:iam::${var.expected_account_id}:role/papers-workload-rds-bastion"]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["ec2.amazonaws.com"]
    }
  }

  statement {
    # ManagePapersSesConfigurationSets (data/ses.tf 학부모 메일 구성 세트·이벤트 대상)
    actions = [
      "ses:CreateConfigurationSet",
      "ses:GetConfigurationSet",
      "ses:DeleteConfigurationSet",
      "ses:PutConfigurationSetSendingOptions",
      "ses:CreateConfigurationSetEventDestination",
      "ses:GetConfigurationSetEventDestinations",
      "ses:UpdateConfigurationSetEventDestination",
      "ses:DeleteConfigurationSetEventDestination",
    ]
    resources = ["arn:aws:ses:us-east-1:${var.expected_account_id}:configuration-set/papers-*"]
  }

  # 키 정책 수정·교체·삭제 예약 등 키 관리 권한은 data/ses.tf 키 정책이 이 역할에 직접 준다.
  # IAM에는 키가 생기기 전에 필요한 생성(Project=Papers 태그 필수)과 별칭 권한만 둔다.
  statement {
    # CreatePapersKmsKeys
    actions   = ["kms:CreateKey", "kms:TagResource"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/Project"
      values   = ["Papers"]
    }
  }

  statement {
    # ManagePapersKmsAliases (별칭 작업은 대상 키 쪽 권한도 필요하며 키 정책이 준다)
    actions   = ["kms:CreateAlias", "kms:DeleteAlias", "kms:UpdateAlias"]
    resources = ["arn:aws:kms:us-east-1:${var.expected_account_id}:alias/papers-*"]
  }
}

resource "aws_iam_policy" "gha_tf_apply_data" {
  name        = "papers-gha-tf-apply-data"
  description = "Scoped data layer permissions for papers-gha-tf-apply"
  policy      = data.aws_iam_policy_document.gha_tf_apply_data.json
}

resource "aws_iam_role_policy_attachment" "gha_tf_apply_data" {
  role       = aws_iam_role.gha_tf_apply.name
  policy_arn = aws_iam_policy.gha_tf_apply_data.arn
}

data "aws_iam_policy_document" "gha_tf_destroy_data" {
  statement {
    sid = "DestroyPapersDataLayer"
    actions = [
      "rds:Describe*",
      "rds:ListTagsForResource",
      "rds:DeleteDBInstance",
      "rds:DeleteDBSubnetGroup",
      "rds:DeleteDBParameterGroup",
      "secretsmanager:DescribeSecret",
      "secretsmanager:GetResourcePolicy",
      "secretsmanager:DeleteSecret",
      "kms:DescribeKey",
      "kms:ListAliases",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:ListBucket",
      "s3:PutBucketVersioning",
      "s3:PutBucketPublicAccessBlock",
      "s3:PutEncryptionConfiguration",
      "s3:PutLifecycleConfiguration",
      "s3:DeleteBucketPolicy",
      "s3:DeleteBucket",
      "sns:GetTopicAttributes",
      "sns:GetSubscriptionAttributes",
      "sns:ListSubscriptionsByTopic",
      "sns:ListTagsForResource",
      "sns:Unsubscribe",
      "sns:SetTopicAttributes",
      "sns:DeleteTopic",
      "sqs:GetQueueAttributes",
      "sqs:GetQueueUrl",
      "sqs:ListQueueTags",
      "sqs:SetQueueAttributes",
      "sqs:DeleteQueue",
      "ses:GetEmailIdentity",
      "ses:GetAccount",
      "ses:ListTagsForResource",
      "ses:DeleteEmailIdentity",
      "ses:GetConfigurationSet",
      "ses:GetConfigurationSetEventDestinations",
      "ses:DeleteConfigurationSetEventDestination",
      "ses:DeleteConfigurationSet",
      "kms:GetKeyPolicy",
      "kms:GetKeyRotationStatus",
      "kms:ListResourceTags",
      "ec2:TerminateInstances",
      "ec2:DisassociateIamInstanceProfile",
    ]
    resources = ["*"]
  }

  # SES 전달 결과 토픽 전용 KMS 키(Project=Papers 태그)와 papers-* 별칭만 삭제한다.
  statement {
    sid       = "DestroyPapersMailEventKey"
    actions   = ["kms:ScheduleKeyDeletion", "kms:DeleteAlias"]
    resources = ["arn:aws:kms:us-east-1:${var.expected_account_id}:key/*"]

    condition {
      test     = "StringEquals"
      variable = "aws:ResourceTag/Project"
      values   = ["Papers"]
    }
  }

  statement {
    sid       = "DestroyPapersKmsAliases"
    actions   = ["kms:DeleteAlias"]
    resources = ["arn:aws:kms:us-east-1:${var.expected_account_id}:alias/papers-*"]
  }

  statement {
    sid = "DestroyBastionInstanceProfile"
    actions = [
      "iam:GetInstanceProfile",
      "iam:DeleteInstanceProfile",
      "iam:RemoveRoleFromInstanceProfile",
      "iam:ListInstanceProfileTags",
    ]
    resources = ["arn:aws:iam::${var.expected_account_id}:instance-profile/papers-rds-bastion"]
  }

  statement {
    sid       = "ReadAl2023PublicAmiParameterOnDestroy"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:us-east-1::parameter/aws/service/ami-amazon-linux-latest/*"]
  }

  statement {
    sid = "DestroyKarpenterEvents"
    actions = [
      "events:DescribeRule",
      "events:ListTargetsByRule",
      "events:ListTagsForResource",
      "events:RemoveTargets",
      "events:DeleteRule",
    ]
    resources = ["arn:aws:events:us-east-1:${var.expected_account_id}:rule/papers-karpenter-*"]
  }

  statement {
    sid       = "DeleteKarpenterDiscoveryEc2Tags"
    actions   = ["ec2:DeleteTags"]
    resources = ["arn:aws:ec2:us-east-1:${var.expected_account_id}:security-group/*"]
  }

  statement {
    sid = "DestroyEsoAndWorkloadPodIdentityRoles"
    actions = [
      "iam:GetRole",
      "iam:DeleteRole",
      "iam:GetRolePolicy",
      "iam:DeleteRolePolicy",
      "iam:DetachRolePolicy",
      "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies",
      "iam:ListInstanceProfilesForRole",
      "iam:ListRoleTags",
    ]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-external-secrets",
      "arn:aws:iam::${var.expected_account_id}:role/papers-workload-*",
    ]
  }
}

resource "aws_iam_policy" "gha_tf_destroy_data" {
  name        = "papers-gha-tf-destroy-data"
  description = "Scoped data layer cleanup permissions for papers-gha-tf-destroy"
  policy      = data.aws_iam_policy_document.gha_tf_destroy_data.json
}

resource "aws_iam_role_policy_attachment" "gha_tf_destroy_data" {
  role       = aws_iam_role.gha_tf_destroy.name
  policy_arn = aws_iam_policy.gha_tf_destroy_data.arn
}

# 6단계 데이터 계층(data root: RDS MySQL, 비공개 앱 S3, SNS/SQS/DLQ, SES) 전용 최소 IAM 정책.
# papers-gha-tf-apply 인라인 정책이 AWS 10,240B 한도에 근접했으므로 Customer Managed Policy로 분리 부착한다.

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
      "secretsmanager:DescribeSecret",
      "secretsmanager:GetResourcePolicy",
      "kms:DescribeKey",
      "kms:ListAliases",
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
    sid = "ManagePapersRds"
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
    sid       = "DescribeRdsGlobal"
    actions   = ["rds:Describe*"]
    resources = ["*"]
  }

  statement {
    sid       = "CreateRdsServiceLinkedRole"
    actions   = ["iam:CreateServiceLinkedRole"]
    resources = ["arn:aws:iam::${var.expected_account_id}:role/aws-service-role/rds.amazonaws.com/AWSServiceRoleForRDS"]
    condition {
      test     = "StringEquals"
      variable = "iam:AWSServiceName"
      values   = ["rds.amazonaws.com"]
    }
  }

  statement {
    sid = "ManageRdsMasterSecretAndKms"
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
    sid = "UseDefaultKmsForRdsAndSecrets"
    actions = [
      "kms:CreateGrant",
      "kms:DescribeKey",
      "kms:ListAliases",
      "kms:RetireGrant",
    ]
    resources = ["*"]
  }

  statement {
    sid = "ManagePapersAppBuckets"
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
    sid = "ManagePapersMessaging"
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
    sid = "ManagePapersSesIdentity"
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
    sid = "ManageEsoAndWorkloadPodIdentityRoles"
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
    sid = "ManageKarpenterEventsAndSpotSlr"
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
    sid     = "PassEsoAndWorkloadPodIdentityRoles"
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
    sid = "ManageBastionEc2Lifecycle"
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
    sid       = "ReadAl2023PublicAmiParameter"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:us-east-1::parameter/aws/service/ami-amazon-linux-latest/*"]
  }

  statement {
    sid = "ManageBastionInstanceProfile"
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
    sid       = "PassBastionRoleToEc2"
    actions   = ["iam:PassRole"]
    resources = ["arn:aws:iam::${var.expected_account_id}:role/papers-workload-rds-bastion"]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["ec2.amazonaws.com"]
    }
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
      "ec2:TerminateInstances",
      "ec2:DisassociateIamInstanceProfile",
    ]
    resources = ["*"]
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

# GitHub Actions OIDC 기반 Terraform 실행 역할 4개(plan / apply / destroy / bootstrap)를 정의한다.
# CodeBuild 러너 자체는 무권한(ENI+로그)으로 두고, 실제 AWS 권한은 각 job에서 OIDC로 AssumeRole한다.

data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

locals {
  infra_roots     = ["foundation", "cluster", "platform"]
  bootstrap_roots = ["bootstrap-storage", "bootstrap-identity", "bootstrap-cicd"]

  infra_state_objects     = [for r in local.infra_roots : "${local.state_bucket_arn}/${r}/terraform.tfstate"]
  infra_state_locks       = [for r in local.infra_roots : "${local.state_bucket_arn}/${r}/terraform.tfstate.tflock"]
  infra_plan_objects      = [for r in local.infra_roots : "${local.plan_bucket_arn}/${r}/*.tfplan"]
  bootstrap_state_objects = [for r in local.bootstrap_roots : "${local.state_bucket_arn}/${r}/terraform.tfstate"]
  bootstrap_state_locks   = [for r in local.bootstrap_roots : "${local.state_bucket_arn}/${r}/terraform.tfstate.tflock"]
  bootstrap_plan_objects  = [for r in local.bootstrap_roots : "${local.plan_bucket_arn}/${r}/*.tfplan"]

  github_main_subject = "repo:hwaryongsunjeong@360544457/Papers@1486700509:ref:refs/heads/main"
}

data "aws_iam_policy_document" "github_oidc_main_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [local.github_main_subject]
    }
  }
}

# 1. papers-gha-tf-plan: foundation/cluster/platform 읽기 전용 조회 및 plan 버킷 조건부 저장
resource "aws_iam_role" "gha_tf_plan" {
  name               = "papers-gha-tf-plan"
  assume_role_policy = data.aws_iam_policy_document.github_oidc_main_trust.json
}

data "aws_iam_policy_document" "gha_tf_plan" {
  statement {
    sid       = "ListInfraStatePrefixes"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = concat(["env:/"], [for r in local.infra_roots : "${r}/*"])
    }
  }

  statement {
    sid       = "ReadBucketMetadata"
    actions   = ["s3:GetBucketLocation", "s3:GetBucketVersioning"]
    resources = [local.state_bucket_arn, local.plan_bucket_arn]
  }

  statement {
    sid       = "ReadInfraState"
    actions   = ["s3:GetObject"]
    resources = local.infra_state_objects
  }

  statement {
    sid       = "ManageInfraStateLocks"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = local.infra_state_locks
  }

  statement {
    sid       = "SavePlanOnce"
    actions   = ["s3:PutObject"]
    resources = local.infra_plan_objects
    condition {
      test     = "StringEquals"
      variable = "s3:if-none-match"
      values   = ["*"]
    }
  }

  statement {
    sid = "ReadInfraResourcesForPlan"
    actions = [
      "ec2:Describe*",
      "eks:Describe*",
      "eks:List*",
      "autoscaling:DescribeAutoScalingGroups",
      "ecr:DescribeRepositories",
      "ecr:GetLifecyclePolicy",
      "ecr:ListTagsForResource",
      "iam:GetRole",
      "iam:GetRolePolicy",
      "iam:GetPolicy",
      "iam:GetPolicyVersion",
      "iam:GetOpenIDConnectProvider",
      "iam:GetUser",
      "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies",
      "iam:ListInstanceProfilesForRole",
      "iam:ListRoleTags",
      "iam:ListPolicyTags",
      "iam:ListOpenIDConnectProviderTags",
      "logs:DescribeLogGroups",
      "logs:ListTagsForResource",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:ListBucket",
      "ssm:DescribeParameters",
      "ssm:GetParameter",
      "ssm:GetParameters",
      "ssm:ListTagsForResource",
      "acm:DescribeCertificate",
      "acm:ListCertificates",
      "acm:ListTagsForCertificate",
      "route53:GetHostedZone",
      "route53:ListHostedZones",
      "route53:ListHostedZonesByName",
      "route53:ListResourceRecordSets",
      "route53:ListTagsForResource",
      "route53:GetChange",
      "cloudfront:Get*",
      "cloudfront:List*",
      "elasticloadbalancing:DescribeLoadBalancers",
      "elasticloadbalancing:DescribeTargetGroups",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "DenyPlanReadAndDelete"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion", "s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = local.infra_plan_objects
  }

  statement {
    sid       = "DenyBootstrapStateAccess"
    effect    = "Deny"
    actions   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject", "s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = ["${local.state_bucket_arn}/bootstrap-*/*"]
  }
}

resource "aws_iam_role_policy" "gha_tf_plan" {
  name   = "gha-tf-plan-readonly"
  role   = aws_iam_role.gha_tf_plan.id
  policy = data.aws_iam_policy_document.gha_tf_plan.json
}

# 2. papers-gha-tf-apply: foundation/cluster/platform 저장 plan 적용 (권한 상승 명시적 차단)
resource "aws_iam_role" "gha_tf_apply" {
  name               = "papers-gha-tf-apply"
  assume_role_policy = data.aws_iam_policy_document.github_oidc_main_trust.json
}

data "aws_iam_policy_document" "gha_tf_apply" {
  statement {
    sid       = "ListInfraStatePrefixes"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = concat(["env:/"], [for r in local.infra_roots : "${r}/*"])
    }
  }

  statement {
    sid       = "ReadBucketMetadata"
    actions   = ["s3:GetBucketLocation", "s3:GetBucketVersioning"]
    resources = [local.state_bucket_arn, local.plan_bucket_arn]
  }

  statement {
    sid       = "ReadAndWriteInfraState"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = local.infra_state_objects
  }

  statement {
    sid       = "ManageInfraStateLocks"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = local.infra_state_locks
  }

  statement {
    sid       = "ReadSavedPlans"
    actions   = ["s3:GetObject", "s3:GetObjectVersion"]
    resources = local.infra_plan_objects
  }

  statement {
    sid = "ManageFoundationAndClusterNetwork"
    actions = [
      "ec2:Describe*",
      "ec2:CreateVpc",
      "ec2:ModifyVpcAttribute",
      "ec2:DeleteVpc",
      "ec2:CreateSubnet",
      "ec2:ModifySubnetAttribute",
      "ec2:DeleteSubnet",
      "ec2:CreateInternetGateway",
      "ec2:AttachInternetGateway",
      "ec2:DetachInternetGateway",
      "ec2:DeleteInternetGateway",
      "ec2:AllocateAddress",
      "ec2:DisassociateAddress",
      "ec2:ReleaseAddress",
      "ec2:CreateNatGateway",
      "ec2:DeleteNatGateway",
      "ec2:CreateRouteTable",
      "ec2:CreateRoute",
      "ec2:ReplaceRoute",
      "ec2:DeleteRoute",
      "ec2:AssociateRouteTable",
      "ec2:DisassociateRouteTable",
      "ec2:DeleteRouteTable",
      "ec2:CreateSecurityGroup",
      "ec2:DeleteSecurityGroup",
      "ec2:AuthorizeSecurityGroupIngress",
      "ec2:RevokeSecurityGroupIngress",
      "ec2:AuthorizeSecurityGroupEgress",
      "ec2:RevokeSecurityGroupEgress",
      "ec2:ModifySecurityGroupRules",
      "ec2:CreateVpcEndpoint",
      "ec2:ModifyVpcEndpoint",
      "ec2:DeleteVpcEndpoints",
      "ec2:CreateLaunchTemplate",
      "ec2:CreateLaunchTemplateVersion",
      "ec2:ModifyLaunchTemplate",
      "ec2:DeleteLaunchTemplate",
      "ec2:RunInstances",
      "ec2:CreateTags",
      "ec2:DeleteTags",
      "autoscaling:DescribeAutoScalingGroups",
    ]
    resources = ["*"]
  }

  statement {
    sid = "ManagePapersEksCluster"
    actions = [
      "eks:CreateCluster",
      "eks:DescribeCluster",
      "eks:UpdateClusterConfig",
      "eks:UpdateClusterVersion",
      "eks:DeleteCluster",
      "eks:CreateNodegroup",
      "eks:DescribeNodegroup",
      "eks:UpdateNodegroupConfig",
      "eks:UpdateNodegroupVersion",
      "eks:DeleteNodegroup",
      "eks:CreateAddon",
      "eks:DescribeAddon",
      "eks:UpdateAddon",
      "eks:DeleteAddon",
      "eks:CreateAccessEntry",
      "eks:DescribeAccessEntry",
      "eks:UpdateAccessEntry",
      "eks:DeleteAccessEntry",
      "eks:AssociateAccessPolicy",
      "eks:DisassociateAccessPolicy",
      "eks:ListAssociatedAccessPolicies",
      "eks:CreatePodIdentityAssociation",
      "eks:DescribePodIdentityAssociation",
      "eks:UpdatePodIdentityAssociation",
      "eks:DeletePodIdentityAssociation",
      "eks:ListUpdates",
      "eks:DescribeUpdate",
      "eks:TagResource",
      "eks:UntagResource",
    ]
    resources = [
      "arn:aws:eks:ap-northeast-1:${var.expected_account_id}:cluster/papers",
      "arn:aws:eks:ap-northeast-1:${var.expected_account_id}:nodegroup/papers/*",
      "arn:aws:eks:ap-northeast-1:${var.expected_account_id}:addon/papers/*",
      "arn:aws:eks:ap-northeast-1:${var.expected_account_id}:access-entry/papers/*",
      "arn:aws:eks:ap-northeast-1:${var.expected_account_id}:podidentityassociation/papers/*",
    ]
  }

  statement {
    sid = "ManagePapersFoundationSupport"
    actions = [
      "ecr:CreateRepository",
      "ecr:DescribeRepositories",
      "ecr:DeleteRepository",
      "ecr:PutImageTagMutability",
      "ecr:PutImageScanningConfiguration",
      "ecr:TagResource",
      "ecr:UntagResource",
      "ecr:ListTagsForResource",
      "logs:CreateLogGroup",
      "logs:DeleteLogGroup",
      "logs:PutRetentionPolicy",
      "logs:DescribeLogGroups",
      "logs:TagResource",
      "logs:ListTagsForResource",
      "ssm:DescribeParameters",
      "ssm:GetParameter",
      "ssm:GetParameters",
      "ssm:PutParameter",
      "ssm:DeleteParameter",
      "ssm:AddTagsToResource",
      "ssm:RemoveTagsFromResource",
      "ssm:ListTagsForResource",
    ]
    resources = [
      "arn:aws:ecr:ap-northeast-1:${var.expected_account_id}:repository/papers/*",
      "arn:aws:logs:ap-northeast-1:${var.expected_account_id}:log-group:/aws/eks/papers/*",
      "arn:aws:ssm:ap-northeast-1:${var.expected_account_id}:parameter/papers/*",
    ]
  }

  statement {
    sid       = "DescribeParametersMetadata"
    actions   = ["ssm:DescribeParameters", "logs:DescribeLogGroups"]
    resources = ["*"]
  }

  statement {
    sid = "ManageVeleroBackupBucket"
    actions = [
      "s3:CreateBucket",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:PutBucketPublicAccessBlock",
      "s3:PutEncryptionConfiguration",
      "s3:PutBucketTagging",
      "s3:ListBucket",
    ]
    resources = ["arn:aws:s3:::papers-velero-${var.expected_account_id}"]
  }

  statement {
    sid     = "ReadVeleroRecoveryMetadata"
    actions = ["s3:GetObject"]
    resources = [
      "arn:aws:s3:::papers-velero-${var.expected_account_id}/backups/*",
      "arn:aws:s3:::papers-velero-${var.expected_account_id}/metadata/*",
    ]
  }

  statement {
    sid = "ManageMaintenanceBucket"
    actions = [
      "s3:CreateBucket",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:PutBucketPublicAccessBlock",
      "s3:PutEncryptionConfiguration",
      "s3:PutBucketPolicy",
      "s3:DeleteBucketPolicy",
      "s3:PutBucketTagging",
      "s3:ListBucket",
      "s3:GetObject",
      "s3:GetObjectTagging",
      "s3:PutObject",
      "s3:PutObjectTagging",
      "s3:DeleteObject",
    ]
    resources = [
      "arn:aws:s3:::papers-maintenance-${var.expected_account_id}",
      "arn:aws:s3:::papers-maintenance-${var.expected_account_id}/*",
    ]
  }

  statement {
    sid = "ManageEdgeCloudFrontAcmRoute53"
    actions = [
      "acm:RequestCertificate",
      "acm:DescribeCertificate",
      "acm:ListCertificates",
      "acm:ListTagsForCertificate",
      "acm:AddTagsToCertificate",
      "acm:RemoveTagsFromCertificate",
      "acm:DeleteCertificate",
      "route53:GetHostedZone",
      "route53:ListHostedZones",
      "route53:ListHostedZonesByName",
      "route53:ListResourceRecordSets",
      "route53:ChangeResourceRecordSets",
      "route53:ListTagsForResource",
      "route53:GetChange",
      "cloudfront:CreateDistribution",
      "cloudfront:GetDistribution",
      "cloudfront:GetDistributionConfig",
      "cloudfront:UpdateDistribution",
      "cloudfront:DeleteDistribution",
      "cloudfront:CreateOriginAccessControl",
      "cloudfront:GetOriginAccessControl",
      "cloudfront:UpdateOriginAccessControl",
      "cloudfront:DeleteOriginAccessControl",
      "cloudfront:CreateVpcOrigin",
      "cloudfront:GetVpcOrigin",
      "cloudfront:ListVpcOrigins",
      "cloudfront:UpdateVpcOrigin",
      "cloudfront:DeleteVpcOrigin",
      "cloudfront:ListTagsForResource",
      "cloudfront:TagResource",
      "cloudfront:UntagResource",
      "elasticloadbalancing:DescribeLoadBalancers",
      "elasticloadbalancing:DescribeTargetGroups",
    ]
    resources = ["*"]
  }

  statement {
    sid = "ManageFoundationWorkloadIam"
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
      "iam:CreatePolicy",
      "iam:GetPolicy",
      "iam:GetPolicyVersion",
      "iam:DeletePolicy",
      "iam:CreatePolicyVersion",
      "iam:DeletePolicyVersion",
      "iam:ListPolicyVersions",
      "iam:TagPolicy",
      "iam:ListPolicyTags",
      "iam:GetOpenIDConnectProvider",
      "iam:ListOpenIDConnectProviderTags",
    ]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-eks-*",
      "arn:aws:iam::${var.expected_account_id}:role/eks-developer-role",
      "arn:aws:iam::${var.expected_account_id}:role/papers-velero*",
      "arn:aws:iam::${var.expected_account_id}:role/papers-github-*",
      "arn:aws:iam::${var.expected_account_id}:policy/papers-*",
      "arn:aws:iam::${var.expected_account_id}:oidc-provider/token.actions.githubusercontent.com",
    ]
  }

  statement {
    sid       = "ReadOperatorUserArnsForTrustPolicy"
    actions   = ["iam:GetUser"]
    resources = ["arn:aws:iam::${var.expected_account_id}:user/papers-user*"]
  }

  statement {
    sid     = "CreateEksServiceLinkedRoles"
    actions = ["iam:CreateServiceLinkedRole", "iam:GetRole"]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/aws-service-role/eks.amazonaws.com/*",
      "arn:aws:iam::${var.expected_account_id}:role/aws-service-role/eks-nodegroup.amazonaws.com/*",
      "arn:aws:iam::${var.expected_account_id}:role/aws-service-role/autoscaling.amazonaws.com/*",
      "arn:aws:iam::${var.expected_account_id}:role/aws-service-role/vpcorigin.cloudfront.amazonaws.com/*",
    ]
  }

  statement {
    sid       = "PassEksClusterRole"
    actions   = ["iam:PassRole"]
    resources = ["arn:aws:iam::${var.expected_account_id}:role/papers-eks-cluster"]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["eks.amazonaws.com"]
    }
  }

  statement {
    sid       = "PassEksNodeRole"
    actions   = ["iam:PassRole"]
    resources = ["arn:aws:iam::${var.expected_account_id}:role/papers-eks-node"]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["ec2.amazonaws.com", "eks.amazonaws.com"]
    }
  }

  statement {
    sid     = "PassEksPodIdentityRoles"
    actions = ["iam:PassRole"]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-eks-vpc-cni",
      "arn:aws:iam::${var.expected_account_id}:role/papers-eks-ebs-csi",
      "arn:aws:iam::${var.expected_account_id}:role/papers-eks-load-balancer-controller",
      "arn:aws:iam::${var.expected_account_id}:role/papers-velero",
    ]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["pods.eks.amazonaws.com", "eks.amazonaws.com"]
    }
  }

  # 권한 상승 및 핵심 저장소 파괴 원천 차단
  statement {
    sid     = "DenyPrivilegeEscalationOnControlPlaneRoles"
    effect  = "Deny"
    actions = ["iam:*"]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-gha-*",
      "arn:aws:iam::${var.expected_account_id}:role/papers-codebuild-*",
      "arn:aws:iam::${var.expected_account_id}:role/papers-terraform-*",
    ]
  }

  statement {
    sid    = "DenyMutatingOperatorUsers"
    effect = "Deny"
    actions = [
      "iam:Create*",
      "iam:Delete*",
      "iam:Put*",
      "iam:Attach*",
      "iam:Detach*",
      "iam:Update*",
      "iam:Add*",
      "iam:Remove*",
      "iam:Tag*",
      "iam:Untag*",
    ]
    resources = ["arn:aws:iam::${var.expected_account_id}:user/papers-user*"]
  }

  statement {
    sid     = "ProtectBootstrapStateAndBuckets"
    effect  = "Deny"
    actions = ["s3:DeleteBucket", "s3:PutBucketPolicy", "s3:DeleteBucketPolicy", "s3:DeleteObject", "s3:DeleteObjectVersion", "s3:PutObject"]
    resources = [
      local.state_bucket_arn,
      local.plan_bucket_arn,
      "arn:aws:s3:::papers-velero-${var.expected_account_id}",
      "${local.state_bucket_arn}/bootstrap-*/*",
      "${local.plan_bucket_arn}/*",
    ]
  }
}

resource "aws_iam_role_policy" "gha_tf_apply" {
  name   = "gha-tf-apply-scoped"
  role   = aws_iam_role.gha_tf_apply.id
  policy = data.aws_iam_policy_document.gha_tf_apply.json
}

# 3. papers-gha-tf-destroy: cluster/platform/foundation 삭제 전용 (bootstrap·버킷·권한 상승 차단)
resource "aws_iam_role" "gha_tf_destroy" {
  name               = "papers-gha-tf-destroy"
  assume_role_policy = data.aws_iam_policy_document.github_oidc_main_trust.json
}

data "aws_iam_policy_document" "gha_tf_destroy" {
  statement {
    sid       = "ListInfraStatePrefixes"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = concat(["env:/"], [for r in local.infra_roots : "${r}/*"])
    }
  }

  statement {
    sid       = "ReadBucketMetadata"
    actions   = ["s3:GetBucketLocation", "s3:GetBucketVersioning"]
    resources = [local.state_bucket_arn]
  }

  statement {
    sid       = "ReadAndWriteInfraState"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = local.infra_state_objects
  }

  statement {
    sid       = "ManageInfraStateLocks"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = local.infra_state_locks
  }

  statement {
    sid = "DestroyInfraResources"
    actions = [
      "ec2:Describe*",
      "ec2:DeleteVpc",
      "ec2:DeleteSubnet",
      "ec2:DetachInternetGateway",
      "ec2:DeleteInternetGateway",
      "ec2:DisassociateAddress",
      "ec2:ReleaseAddress",
      "ec2:DeleteNatGateway",
      "ec2:DeleteRoute",
      "ec2:DisassociateRouteTable",
      "ec2:DeleteRouteTable",
      "ec2:DeleteSecurityGroup",
      "ec2:RevokeSecurityGroupIngress",
      "ec2:RevokeSecurityGroupEgress",
      "ec2:DeleteVpcEndpoints",
      "ec2:DeleteLaunchTemplate",
      "ec2:DeleteVolume",
      "autoscaling:DescribeAutoScalingGroups",
      "eks:Describe*",
      "eks:List*",
      "eks:DeleteCluster",
      "eks:DeleteNodegroup",
      "eks:DeleteAddon",
      "eks:DeleteAccessEntry",
      "eks:DisassociateAccessPolicy",
      "eks:DeletePodIdentityAssociation",
      "ecr:DescribeRepositories",
      "ecr:GetLifecyclePolicy",
      "ecr:ListTagsForResource",
      "ecr:DeleteRepository",
      "logs:DescribeLogGroups",
      "logs:ListTagsForResource",
      "logs:DeleteLogGroup",
      "ssm:DescribeParameters",
      "ssm:GetParameter",
      "ssm:GetParameters",
      "ssm:ListTagsForResource",
      "ssm:DeleteParameter",
      "iam:GetRole",
      "iam:GetRolePolicy",
      "iam:GetPolicy",
      "iam:GetPolicyVersion",
      "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies",
      "iam:ListInstanceProfilesForRole",
      "iam:ListRoleTags",
      "iam:ListPolicyTags",
      "iam:ListOpenIDConnectProviderTags",
      "iam:ListPolicyVersions",
      "iam:DeleteRolePolicy",
      "iam:DetachRolePolicy",
      "iam:DeleteRole",
      "iam:DeletePolicy",
      "iam:DeletePolicyVersion",
      "iam:GetOpenIDConnectProvider",
      "iam:GetUser",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:ListBucket",
      "acm:DescribeCertificate",
      "acm:ListCertificates",
      "acm:ListTagsForCertificate",
      "acm:DeleteCertificate",
      "route53:GetHostedZone",
      "route53:ListHostedZones",
      "route53:ListHostedZonesByName",
      "route53:ListResourceRecordSets",
      "route53:ChangeResourceRecordSets",
      "route53:ListTagsForResource",
      "route53:GetChange",
      "cloudfront:GetDistribution",
      "cloudfront:GetDistributionConfig",
      "cloudfront:UpdateDistribution",
      "cloudfront:DeleteDistribution",
      "cloudfront:GetOriginAccessControl",
      "cloudfront:DeleteOriginAccessControl",
      "cloudfront:GetVpcOrigin",
      "cloudfront:ListVpcOrigins",
      "cloudfront:DeleteVpcOrigin",
      "cloudfront:ListTagsForResource",
      "elasticloadbalancing:DescribeLoadBalancers",
      "elasticloadbalancing:DescribeTargetGroups",
    ]
    resources = ["*"]
  }

  statement {
    sid     = "ManageVeleroRecoveryMetadataOnStop"
    actions = ["s3:GetObject", "s3:PutObject"]
    resources = [
      "arn:aws:s3:::papers-velero-${var.expected_account_id}/backups/*",
      "arn:aws:s3:::papers-velero-${var.expected_account_id}/metadata/*",
    ]
  }

  statement {
    sid       = "WriteRecoveryStateParametersOnStop"
    actions   = ["ssm:PutParameter"]
    resources = ["arn:aws:ssm:ap-northeast-1:${var.expected_account_id}:parameter/papers/recovery/*"]
  }

  statement {
    sid     = "DenyDestroyingControlPlaneOrBuckets"
    effect  = "Deny"
    actions = ["iam:*", "s3:DeleteBucket", "s3:DeleteObject", "s3:DeleteObjectVersion", "s3:PutObject", "s3:GetObject"]
    resources = [
      "arn:aws:iam::${var.expected_account_id}:role/papers-gha-*",
      "arn:aws:iam::${var.expected_account_id}:role/papers-codebuild-*",
      "arn:aws:iam::${var.expected_account_id}:role/papers-terraform-*",
      "arn:aws:iam::${var.expected_account_id}:oidc-provider/token.actions.githubusercontent.com",
      local.state_bucket_arn,
      local.plan_bucket_arn,
      "arn:aws:s3:::papers-velero-${var.expected_account_id}",
      "${local.state_bucket_arn}/bootstrap-*/*",
      "${local.plan_bucket_arn}/*",
    ]
  }

  statement {
    sid    = "DenyMutatingOperatorUsers"
    effect = "Deny"
    actions = [
      "iam:Create*",
      "iam:Delete*",
      "iam:Put*",
      "iam:Attach*",
      "iam:Detach*",
      "iam:Update*",
      "iam:Add*",
      "iam:Remove*",
      "iam:Tag*",
      "iam:Untag*",
    ]
    resources = ["arn:aws:iam::${var.expected_account_id}:user/papers-user*"]
  }
}

resource "aws_iam_role_policy" "gha_tf_destroy" {
  name   = "gha-tf-destroy-scoped"
  role   = aws_iam_role.gha_tf_destroy.id
  policy = data.aws_iam_policy_document.gha_tf_destroy.json
}

# 4. papers-gha-bootstrap: bootstrap-* root의 plan/apply/destroy 전담 (state/plan 버킷 삭제만 차단)
resource "aws_iam_role" "gha_bootstrap" {
  name               = "papers-gha-bootstrap"
  assume_role_policy = data.aws_iam_policy_document.github_oidc_main_trust.json
}

data "aws_iam_policy_document" "gha_bootstrap" {
  statement {
    sid       = "ListBootstrapStatePrefixes"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = concat(["env:/"], [for r in local.bootstrap_roots : "${r}/*"])
    }
  }

  statement {
    sid       = "ReadBucketMetadata"
    actions   = ["s3:GetBucketLocation", "s3:GetBucketVersioning"]
    resources = [local.state_bucket_arn, local.plan_bucket_arn]
  }

  statement {
    sid       = "ManageBootstrapStateAndPlans"
    actions   = ["s3:GetObject", "s3:GetObjectVersion", "s3:PutObject"]
    resources = concat(local.bootstrap_state_objects, local.bootstrap_plan_objects)
  }

  statement {
    sid       = "ManageBootstrapStateLocks"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = local.bootstrap_state_locks
  }

  statement {
    sid = "ManageBootstrapResources"
    actions = [
      "codebuild:*",
      "codeconnections:*",
      "logs:CreateLogGroup",
      "logs:DeleteLogGroup",
      "logs:PutRetentionPolicy",
      "logs:DescribeLogGroups",
      "logs:TagResource",
      "logs:ListTagsForResource",
      "s3:ListBucket",
      "s3:GetBucket*",
      "s3:GetAccelerateConfiguration",
      "s3:GetEncryptionConfiguration",
      "s3:GetLifecycleConfiguration",
      "s3:GetObjectLockConfiguration",
      "s3:GetReplicationConfiguration",
      "s3:PutBucketVersioning",
      "s3:PutBucketPublicAccessBlock",
      "s3:PutEncryptionConfiguration",
      "s3:PutLifecycleConfiguration",
      "s3:PutBucketPolicy",
      "s3:PutBucketTagging",
      "iam:ListOpenIDConnectProviders",
      "iam:GetOpenIDConnectProvider",
      "iam:ListOpenIDConnectProviderTags",
      "iam:PassRole",
      "iam:CreateRole",
      "iam:GetRole",
      "iam:UpdateAssumeRolePolicy",
      "iam:DeleteRole",
      "iam:PutRolePolicy",
      "iam:GetRolePolicy",
      "iam:DeleteRolePolicy",
      "iam:ListRolePolicies",
      "iam:ListAttachedRolePolicies",
      "iam:ListInstanceProfilesForRole",
      "iam:TagRole",
      "iam:ListRoleTags",
      "iam:CreatePolicy",
      "iam:GetPolicy",
      "iam:GetPolicyVersion",
      "iam:CreatePolicyVersion",
      "iam:DeletePolicyVersion",
      "iam:ListPolicyVersions",
      "iam:DeletePolicy",
      "iam:TagPolicy",
      "iam:ListPolicyTags",
      "iam:CreateUser",
      "iam:GetUser",
      "iam:DeleteUser",
      "iam:AttachUserPolicy",
      "iam:DetachUserPolicy",
      "iam:ListAttachedUserPolicies",
      "iam:ListUserPolicies",
      "iam:TagUser",
      "iam:ListUserTags",
      "ssm:GetParameter",
      "ssm:GetParameters",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "ProtectStateAndPlanBucketsFromDeletion"
    effect    = "Deny"
    actions   = ["s3:DeleteBucket", "s3:DeleteObject", "s3:DeleteObjectVersion"]
    resources = concat([local.state_bucket_arn, local.plan_bucket_arn], local.bootstrap_state_objects, local.bootstrap_plan_objects)
  }
}

resource "aws_iam_role_policy" "gha_bootstrap" {
  name   = "gha-bootstrap-scoped"
  role   = aws_iam_role.gha_bootstrap.id
  policy = data.aws_iam_policy_document.gha_bootstrap.json
}

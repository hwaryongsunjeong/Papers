# Karpenter GPU Spot 컨트롤러용 영속 리소스 (IAM 역할 + Spot 중단 알림 SQS + EventBridge 규칙).
# cluster 삭제 후에도 유지되며, cluster root에서 EKS Pod Identity로 연결한다.

locals {
  karpenter_queue_name = "papers-karpenter-interruption"
  karpenter_event_rules = {
    spot-interruption = {
      description = "Forward EC2 Spot Instance Interruption Warning to Karpenter SQS"
      event_pattern = jsonencode({
        source      = ["aws.ec2"]
        detail-type = ["EC2 Spot Instance Interruption Warning"]
      })
    }
    rebalance = {
      description = "Forward EC2 Instance Rebalance Recommendation to Karpenter SQS"
      event_pattern = jsonencode({
        source      = ["aws.ec2"]
        detail-type = ["EC2 Instance Rebalance Recommendation"]
      })
    }
    instance-state-change = {
      description = "Forward EC2 Instance State-change Notification to Karpenter SQS"
      event_pattern = jsonencode({
        source      = ["aws.ec2"]
        detail-type = ["EC2 Instance State-change Notification"]
      })
    }
    health-event = {
      description = "Forward AWS Health Event to Karpenter SQS"
      event_pattern = jsonencode({
        source      = ["aws.health"]
        detail-type = ["AWS Health Event"]
      })
    }
  }
}

resource "aws_sqs_queue" "karpenter_interruption" {
  name                      = local.karpenter_queue_name
  sqs_managed_sse_enabled   = true
  message_retention_seconds = 300
  tags                      = { Name = local.karpenter_queue_name }
}

data "aws_iam_policy_document" "karpenter_interruption_queue" {
  statement {
    sid       = "AllowEventBridgeSendMessage"
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.karpenter_interruption.arn]

    principals {
      type        = "Service"
      identifiers = ["events.amazonaws.com", "sqs.amazonaws.com"]
    }
  }
}

resource "aws_sqs_queue_policy" "karpenter_interruption" {
  queue_url = aws_sqs_queue.karpenter_interruption.id
  policy    = data.aws_iam_policy_document.karpenter_interruption_queue.json
}

resource "aws_cloudwatch_event_rule" "karpenter" {
  for_each      = local.karpenter_event_rules
  name          = "papers-karpenter-${each.key}"
  description   = each.value.description
  event_pattern = each.value.event_pattern
}

resource "aws_cloudwatch_event_target" "karpenter" {
  for_each  = aws_cloudwatch_event_rule.karpenter
  rule      = each.value.name
  target_id = "karpenter-interruption-queue"
  arn       = aws_sqs_queue.karpenter_interruption.arn
}

data "aws_iam_policy_document" "karpenter_trust" {
  statement {
    actions = ["sts:AssumeRole", "sts:TagSession"]

    principals {
      type        = "Service"
      identifiers = ["pods.eks.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/eks-cluster-arn"
      values   = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-namespace"
      values   = ["karpenter"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["karpenter"]
    }
  }
}

resource "aws_iam_role" "karpenter" {
  name               = "papers-workload-karpenter"
  assume_role_policy = data.aws_iam_policy_document.karpenter_trust.json
}

data "aws_iam_policy_document" "karpenter_controller" {
  statement {
    sid = "AllowScopedEc2InstanceAccess"
    actions = [
      "ec2:CreateFleet",
      "ec2:CreateLaunchTemplate",
      "ec2:DeleteLaunchTemplate",
      "ec2:RunInstances",
      "ec2:CreateTags",
    ]
    resources = [
      "arn:aws:ec2:${var.aws_region}::image/*",
      "arn:aws:ec2:${var.aws_region}::snapshot/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:security-group/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:subnet/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:launch-template/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:fleet/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:instance/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:volume/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:network-interface/*",
      "arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:spot-instances-request/*",
    ]
  }

  statement {
    sid       = "AllowScopedEc2Terminate"
    actions   = ["ec2:TerminateInstances"]
    resources = ["arn:aws:ec2:${var.aws_region}:${var.expected_account_id}:instance/*"]
    condition {
      test     = "StringLike"
      variable = "ec2:ResourceTag/karpenter.sh/nodepool"
      values   = ["*"]
    }
  }

  statement {
    sid = "AllowEc2ReadOnlyAndPricing"
    actions = [
      "ec2:DescribeAvailabilityZones",
      "ec2:DescribeImages",
      "ec2:DescribeInstances",
      "ec2:DescribeInstanceTypeOfferings",
      "ec2:DescribeInstanceTypes",
      "ec2:DescribeLaunchTemplates",
      "ec2:DescribeSecurityGroups",
      "ec2:DescribeSpotPriceHistory",
      "ec2:DescribeSubnets",
      "pricing:GetProducts",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "AllowSsmAmiLookup"
    actions   = ["ssm:GetParameter"]
    resources = ["arn:aws:ssm:${var.aws_region}::parameter/aws/service/*"]
  }

  statement {
    sid       = "AllowDescribePapersCluster"
    actions   = ["eks:DescribeCluster"]
    resources = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
  }

  statement {
    sid     = "AllowInterruptionQueue"
    actions = ["sqs:DeleteMessage", "sqs:GetQueueUrl", "sqs:ReceiveMessage"]
    resources = [
      aws_sqs_queue.karpenter_interruption.arn,
    ]
  }

  statement {
    sid       = "AllowPassPapersNodeRole"
    actions   = ["iam:PassRole"]
    resources = [aws_iam_role.eks_node.arn]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["ec2.amazonaws.com"]
    }
  }

  statement {
    sid = "AllowScopedInstanceProfileManagement"
    actions = [
      "iam:CreateInstanceProfile",
      "iam:DeleteInstanceProfile",
      "iam:GetInstanceProfile",
      "iam:AddRoleToInstanceProfile",
      "iam:RemoveRoleFromInstanceProfile",
      "iam:TagInstanceProfile",
    ]
    resources = ["arn:aws:iam::${var.expected_account_id}:instance-profile/*"]
  }
}

resource "aws_iam_role_policy" "karpenter_controller" {
  name   = "karpenter-controller-scoped"
  role   = aws_iam_role.karpenter.id
  policy = data.aws_iam_policy_document.karpenter_controller.json
}

resource "aws_ssm_parameter" "karpenter" {
  for_each = {
    "role-arn"                = aws_iam_role.karpenter.arn
    "interruption-queue-name" = aws_sqs_queue.karpenter_interruption.name
  }
  name  = "/papers/karpenter/${each.key}"
  type  = "String"
  value = each.value
}

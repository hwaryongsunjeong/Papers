# 클러스터를 삭제해도 유지되는 EKS 제어 플레인과 노드의 IAM 역할이다.
data "aws_iam_policy_document" "eks_cluster_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["eks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "eks_cluster" {
  name = "papers-eks-cluster"

  assume_role_policy = data.aws_iam_policy_document.eks_cluster_trust.json
}

resource "aws_iam_role_policy_attachment" "eks_cluster" {
  role       = aws_iam_role.eks_cluster.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
}

data "aws_iam_policy_document" "eks_node_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "eks_node" {
  name = "papers-eks-node"

  assume_role_policy = data.aws_iam_policy_document.eks_node_trust.json
}

resource "aws_iam_role_policy_attachment" "eks_node_worker" {
  role       = aws_iam_role.eks_node.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy"
}

resource "aws_iam_role_policy_attachment" "eks_node_ecr" {
  role       = aws_iam_role.eks_node.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPullOnly"
}

# CNI와 EBS CSI는 노드 역할 대신 각 서비스 계정에 Pod Identity로 권한을 부여한다.
data "aws_iam_policy_document" "eks_addon_trust" {
  for_each = toset(["vpc-cni", "ebs-csi"])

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
      values   = ["kube-system"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = [each.key == "vpc-cni" ? "aws-node" : "ebs-csi-controller-sa"]
    }
  }
}

resource "aws_iam_role" "eks_addon" {
  for_each = toset(["vpc-cni", "ebs-csi"])
  name     = "papers-eks-${each.key}"

  assume_role_policy = data.aws_iam_policy_document.eks_addon_trust[each.key].json
}

resource "aws_iam_role_policy_attachment" "eks_addon" {
  for_each = {
    vpc-cni = "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy"
    ebs-csi = "arn:aws:iam::aws:policy/service-role/AmazonEBSCSIDriverPolicy"
  }
  role       = aws_iam_role.eks_addon[each.key].name
  policy_arn = each.value
}

# 관리자 역할은 기존 IAM 사용자만 신뢰한다.
data "aws_iam_user" "eks_admin" {
  user_name = var.eks_admin_user_name
}

data "aws_iam_policy_document" "eks_admin_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "AWS"
      identifiers = [data.aws_iam_user.eks_admin.arn]
    }
  }
}

resource "aws_iam_role" "eks_admin" {
  name = "papers-eks-admin"

  assume_role_policy = data.aws_iam_policy_document.eks_admin_trust.json
}

# 기본 읽기 전용 권한은 유지하고 EKS 관리자 역할 전환만 추가한다.
data "aws_iam_policy_document" "eks_admin_assume" {
  statement {
    actions   = ["sts:AssumeRole"]
    resources = [aws_iam_role.eks_admin.arn]
  }
}

resource "aws_iam_user_policy" "eks_admin_assume" {
  name = "papers-eks-admin-assume"
  user = data.aws_iam_user.eks_admin.user_name
  policy = data.aws_iam_policy_document.eks_admin_assume.json
}

data "aws_iam_policy_document" "eks_admin_describe" {
  statement {
    actions   = ["eks:DescribeCluster"]
    resources = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
  }
}

resource "aws_iam_role_policy" "eks_admin_describe" {
  name = "papers-eks-admin-describe"
  role = aws_iam_role.eks_admin.id
  policy = data.aws_iam_policy_document.eks_admin_describe.json
}

data "aws_iam_policy_document" "load_balancer_controller_trust" {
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
      values   = ["kube-system"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:RequestTag/kubernetes-service-account"
      values   = ["aws-load-balancer-controller"]
    }
  }
}

resource "aws_iam_role" "load_balancer_controller" {
  name = "papers-eks-load-balancer-controller"
  assume_role_policy = data.aws_iam_policy_document.load_balancer_controller_trust.json
}

# AWS Load Balancer Controller v3.7.1의 배포 정책과 chart 버전을 함께 관리한다.
resource "aws_iam_role_policy" "load_balancer_controller" {
  name   = "load-balancer-controller"
  role   = aws_iam_role.load_balancer_controller.id
  policy = file("${path.module}/load-balancer-policy.json")
}

data "aws_iam_user" "eks_developers" {
  for_each  = var.eks_developer_user_names
  user_name = each.value
}

data "aws_iam_policy_document" "eks_developer_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "AWS"
      identifiers = [for user in data.aws_iam_user.eks_developers : user.arn]
    }
  }
}

resource "aws_iam_role" "eks_developer" {
  name = "eks-developer-role"
  assume_role_policy = data.aws_iam_policy_document.eks_developer_trust.json
}

# 각 사용자는 AWS 읽기 전용 권한 외에 이 EKS 조회 역할로만 전환할 수 있다.
data "aws_iam_policy_document" "eks_developer_assume" {
  statement {
    actions   = ["sts:AssumeRole"]
    resources = [aws_iam_role.eks_developer.arn]
  }
}

resource "aws_iam_user_policy" "eks_developer_assume" {
  for_each = data.aws_iam_user.eks_developers
  name     = "papers-eks-developer-assume"
  user     = each.value.user_name
  policy = data.aws_iam_policy_document.eks_developer_assume.json
}

data "aws_iam_policy_document" "eks_developer_describe" {
  statement {
    actions   = ["eks:DescribeCluster"]
    resources = ["arn:aws:eks:${var.aws_region}:${var.expected_account_id}:cluster/papers"]
  }
}

resource "aws_iam_role_policy" "eks_developer_describe" {
  name = "papers-eks-describe"
  role = aws_iam_role.eks_developer.id
  policy = data.aws_iam_policy_document.eks_developer_describe.json
}

# cluster root는 foundation state 대신 Parameter Store에서 역할 ARN을 읽는다.
resource "aws_ssm_parameter" "eks_iam_roles" {
  for_each = {
    cluster   = aws_iam_role.eks_cluster.arn
    node      = aws_iam_role.eks_node.arn
    vpc-cni   = aws_iam_role.eks_addon["vpc-cni"].arn
    ebs-csi   = aws_iam_role.eks_addon["ebs-csi"].arn
    admin     = aws_iam_role.eks_admin.arn
    developer = aws_iam_role.eks_developer.arn
    lbc       = aws_iam_role.load_balancer_controller.arn
  }

  name  = "/papers/eks/iam/${each.key}-role-arn"
  type  = "String"
  value = each.value
}

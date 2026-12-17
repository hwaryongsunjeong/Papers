resource "aws_eks_addon" "vpc_cni" {
  cluster_name                = aws_eks_cluster.papers.name
  addon_name                  = "vpc-cni"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  # IPv4 Prefix Delegation(/28 단위 할당) 활성화 — t4g.xlarge 노드당 최대 파드 수 확장용
  configuration_values = jsonencode({
    env = {
      ENABLE_PREFIX_DELEGATION = "true"
      WARM_PREFIX_TARGET       = "1"
    }
  })

  pod_identity_association {
    role_arn        = data.aws_ssm_parameter.eks_roles["vpc-cni"].value
    service_account = "aws-node"
  }
}

resource "aws_eks_addon" "pod_identity" {
  cluster_name = aws_eks_cluster.papers.name
  addon_name   = "eks-pod-identity-agent"
}

resource "aws_eks_addon" "ebs_csi" {
  cluster_name = aws_eks_cluster.papers.name
  addon_name   = "aws-ebs-csi-driver"

  pod_identity_association {
    role_arn        = data.aws_ssm_parameter.eks_roles["ebs-csi"].value
    service_account = "ebs-csi-controller-sa"
  }
  depends_on = [aws_eks_node_group.cpu]
}

resource "aws_eks_addon" "system" {
  for_each     = toset(["coredns", "kube-proxy", "metrics-server", "snapshot-controller"])
  cluster_name = aws_eks_cluster.papers.name
  addon_name   = each.value
  depends_on   = [aws_eks_node_group.cpu]
}

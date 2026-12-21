resource "aws_eks_addon" "vpc_cni" {
  cluster_name                = aws_eks_cluster.papers.name
  addon_name                  = "vpc-cni"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  # IPv4 Prefix Delegation(/28 단위 할당) 활성화 — t4g.xlarge 노드당 최대 파드 수 확장용
  configuration_values = jsonencode({
    # Enforce the LMS ABSA NetworkPolicies. This enables the agent cluster-wide.
    enableNetworkPolicy = "true"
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

locals {
  # 단일 CPU 노드 환경에서 HA 의미가 없는 애드온의 복제본·CPU Request를 경량화한다.
  # 추후 CPU 노드를 2대 이상으로 늘릴 때 replicaCount/replicas를 2로 복원한다.
  system_addon_config = {
    coredns = jsonencode({
      replicaCount = 1
      resources = {
        requests = {
          cpu    = "50m"
          memory = "70Mi"
        }
      }
    })
    metrics-server = jsonencode({
      replicas = 1
      resources = {
        requests = {
          cpu    = "50m"
          memory = "200Mi"
        }
      }
    })
    snapshot-controller = jsonencode({
      resources = {
        requests = {
          cpu    = "25m"
          memory = "40Mi"
        }
        limits = {
          memory = "256Mi"
        }
      }
    })
  }
}

resource "aws_eks_addon" "ebs_csi" {
  cluster_name                = aws_eks_cluster.papers.name
  addon_name                  = "aws-ebs-csi-driver"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"

  configuration_values = jsonencode({
    controller = {
      replicaCount = 1
    }
  })

  pod_identity_association {
    role_arn        = data.aws_ssm_parameter.eks_roles["ebs-csi"].value
    service_account = "ebs-csi-controller-sa"
  }
  depends_on = [aws_eks_node_group.cpu]
}

resource "aws_eks_addon" "system" {
  for_each                    = toset(["coredns", "kube-proxy", "metrics-server", "snapshot-controller"])
  cluster_name                = aws_eks_cluster.papers.name
  addon_name                  = each.value
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "OVERWRITE"
  configuration_values        = lookup(local.system_addon_config, each.value, null)
  depends_on                  = [aws_eks_node_group.cpu]
}

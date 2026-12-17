data "aws_ssm_parameter" "eks_roles" {
  for_each = toset(["cluster", "node", "vpc-cni", "ebs-csi", "admin", "developer", "lbc"])
  name     = "/papers/eks/iam/${each.key}-role-arn"
}

data "aws_subnet" "private" {
  for_each = toset(local.private_subnet_ids)
  id       = each.value
}

data "aws_cloudwatch_log_group" "eks" {
  name = "/aws/eks/papers/cluster"
}

resource "aws_eks_cluster" "papers" {
  name                          = "papers"
  version                       = "1.36"
  role_arn                      = data.aws_ssm_parameter.eks_roles["cluster"].value
  bootstrap_self_managed_addons = false
  # 비용 절감을 위해 컨트롤 플레인 로그는 끈다. 필요할 때 ["api", "audit", "authenticator", "controllerManager", "scheduler"] 중
  # 필요한 항목만 넣어 다시 켠다(로그 그룹은 foundation/eks-logs.tf에 보관 기간과 함께 미리 만들어 둠).
  enabled_cluster_log_types = []

  access_config {
    authentication_mode                         = "API"
    bootstrap_cluster_creator_admin_permissions = false
  }

  vpc_config {
    subnet_ids              = local.private_subnet_ids
    endpoint_private_access = true
    endpoint_public_access  = true
    public_access_cidrs     = var.eks_public_access_cidrs
  }

  depends_on = [data.aws_cloudwatch_log_group.eks]
}

resource "aws_launch_template" "cpu" {
  name_prefix = "papers-cpu-"

  # AL2023 Managed Node Group은 EKS가 생성하는 NodeConfig(spec.cluster 등)에
  # 아래 MIME 파트를 자동 병합하므로 kubelet 설정만 선언한다.
  # VPC CNI Prefix Delegation과 함께 노드당 maxPods를 100으로 제한한다.
  user_data = base64encode(<<-EOF
    MIME-Version: 1.0
    Content-Type: multipart/mixed; boundary="BOUNDARY"

    --BOUNDARY
    Content-Type: application/node.eks.aws

    ---
    apiVersion: node.eks.aws/v1alpha1
    kind: NodeConfig
    spec:
      kubelet:
        config:
          maxPods: 100
    --BOUNDARY--
  EOF
  )

  credit_specification {
    cpu_credits = "standard"
  }

  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      volume_size           = 40
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }
}

resource "aws_eks_node_group" "cpu" {
  cluster_name    = aws_eks_cluster.papers.name
  node_group_name = "papers-cpu"
  node_role_arn   = data.aws_ssm_parameter.eks_roles["node"].value
  subnet_ids      = [for subnet in data.aws_subnet.private : subnet.id if subnet.availability_zone == "${var.aws_region}c"]
  instance_types  = ["t4g.xlarge"]
  capacity_type   = "ON_DEMAND"
  ami_type        = "AL2023_ARM_64_STANDARD"

  scaling_config {
    desired_size = 1
    min_size     = 1
    max_size     = 1
  }

  launch_template {
    id      = aws_launch_template.cpu.id
    version = aws_launch_template.cpu.latest_version
  }

  depends_on = [aws_eks_addon.vpc_cni, aws_eks_addon.pod_identity, aws_route.private_nat]
}

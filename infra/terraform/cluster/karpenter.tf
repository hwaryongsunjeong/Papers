data "aws_ssm_parameter" "karpenter_role" {
  name = "/papers/karpenter/role-arn"
}

resource "aws_eks_pod_identity_association" "karpenter" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "karpenter"
  service_account = "karpenter"
  role_arn        = data.aws_ssm_parameter.karpenter_role.value
}

# Karpenter EC2NodeClass가 클러스터 보안 그룹을 자동 탐색하도록 karpenter.sh/discovery 태그를 부착한다.
resource "aws_ec2_tag" "eks_cluster_sg_karpenter" {
  resource_id = aws_eks_cluster.papers.vpc_config[0].cluster_security_group_id
  key         = "karpenter.sh/discovery"
  value       = aws_eks_cluster.papers.name
}

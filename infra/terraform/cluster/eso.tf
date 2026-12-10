data "aws_ssm_parameter" "eso_role" {
  name = "/papers/eso/role-arn"
}

resource "aws_eks_pod_identity_association" "eso" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "external-secrets"
  service_account = "external-secrets"
  role_arn        = data.aws_ssm_parameter.eso_role.value
}

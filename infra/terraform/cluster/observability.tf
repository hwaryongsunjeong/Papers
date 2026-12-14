data "aws_ssm_parameter" "observability_role" {
  name = "/papers/observability/role-arn"
}

resource "aws_eks_pod_identity_association" "observability" {
  for_each        = toset(["loki", "tempo"])
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "observability"
  service_account = each.value
  role_arn        = data.aws_ssm_parameter.observability_role.value
}

data "aws_ssm_parameter" "observability_role" {
  name = "/papers/observability/role-arn"
}

data "aws_ssm_parameter" "grafana_role" {
  name = "/papers/observability/grafana-role-arn"
}

resource "aws_eks_pod_identity_association" "observability" {
  for_each        = toset(["loki", "tempo"])
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "observability"
  service_account = each.value
  role_arn        = data.aws_ssm_parameter.observability_role.value
}

resource "aws_eks_pod_identity_association" "grafana" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "observability"
  service_account = "kube-prometheus-stack-grafana"
  role_arn        = data.aws_ssm_parameter.grafana_role.value
}

data "aws_ssm_parameter" "velero_role" {
  name = "/papers/velero/role-arn"
}

resource "aws_eks_pod_identity_association" "velero" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "velero"
  service_account = "velero"
  role_arn        = data.aws_ssm_parameter.velero_role.value
}

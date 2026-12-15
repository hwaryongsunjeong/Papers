data "aws_ssm_parameter" "document_workload_role" {
  name = "/papers/workloads/document-role-arn"
}

data "aws_ssm_parameter" "doc_export_workload_role" {
  name = "/papers/workloads/doc-export-role-arn"
}

data "aws_ssm_parameter" "vllm_models_role" {
  name = "/papers/workloads/vllm-models-role-arn"
}

resource "aws_eks_pod_identity_association" "document" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "papers"
  service_account = "document"
  role_arn        = data.aws_ssm_parameter.document_workload_role.value
}

resource "aws_eks_pod_identity_association" "doc_export" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "papers"
  service_account = "doc-export"
  role_arn        = data.aws_ssm_parameter.doc_export_workload_role.value
}

resource "aws_eks_pod_identity_association" "vllm_runner" {
  for_each        = toset(["omoki", "ailab"])
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = each.value
  service_account = "vllm-runner"
  role_arn        = data.aws_ssm_parameter.vllm_models_role.value
}

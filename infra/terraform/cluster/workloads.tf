data "aws_ssm_parameter" "document_workload_role" {
  name = "/papers/workloads/document-role-arn"
}

data "aws_ssm_parameter" "doc_export_workload_role" {
  name = "/papers/workloads/doc-export-role-arn"
}

data "aws_ssm_parameter" "vllm_models_role" {
  name = "/papers/workloads/vllm-models-role-arn"
}

data "aws_ssm_parameter" "omoki_indexer_role" {
  name = "/papers/workloads/omoki-indexer-role-arn"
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

resource "aws_eks_pod_identity_association" "omoki_indexer" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "omoki"
  service_account = "omoki-indexer"
  role_arn        = data.aws_ssm_parameter.omoki_indexer_role.value
}

data "aws_ssm_parameter" "lms_publisher_role" {
  name = "/papers/workloads/lms-publisher-role-arn"
}

resource "aws_eks_pod_identity_association" "lms_publisher" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "lms"
  service_account = "lms-event-publisher"
  role_arn        = data.aws_ssm_parameter.lms_publisher_role.value
}

data "aws_ssm_parameter" "ailab_outbox_role" {
  name = "/papers/workloads/ailab-outbox-role-arn"
}

resource "aws_eks_pod_identity_association" "ailab_outbox" {
  cluster_name    = aws_eks_cluster.papers.name
  namespace       = "ailab"
  service_account = "ailab-outbox"
  role_arn        = data.aws_ssm_parameter.ailab_outbox_role.value
}

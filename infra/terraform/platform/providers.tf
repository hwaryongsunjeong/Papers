variable "expected_account_id" {
  type      = string
  sensitive = true
}

variable "aws_region" {
  type    = string
  default = "ap-northeast-1"
}

provider "aws" {
  region              = var.aws_region
  allowed_account_ids = [var.expected_account_id]
}

data "aws_eks_cluster" "papers" {
  name = "papers"
}

data "aws_ssm_parameter" "velero_bucket" {
  name = "/papers/velero/bucket"
}

data "aws_ssm_parameter" "vpc_id" {
  name = "/papers/network/vpc-id"
}

provider "helm" {
  kubernetes = {
    host                   = data.aws_eks_cluster.papers.endpoint
    cluster_ca_certificate = base64decode(data.aws_eks_cluster.papers.certificate_authority[0].data)
    exec = {
      api_version = "client.authentication.k8s.io/v1beta1"
      command     = "aws"
      args        = ["eks", "get-token", "--cluster-name", "papers", "--region", var.aws_region]
    }
  }
}

provider "kubectl" {
  host                   = data.aws_eks_cluster.papers.endpoint
  cluster_ca_certificate = base64decode(data.aws_eks_cluster.papers.certificate_authority[0].data)
  load_config_file       = false
  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    command     = "aws"
    args        = ["eks", "get-token", "--cluster-name", "papers", "--region", var.aws_region]
  }
}

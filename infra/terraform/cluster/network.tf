# Foundation이 게시한 네트워크 ID만 읽는다. Foundation state를 직접 읽지 않는다.
data "aws_ssm_parameter" "vpc_id" {
  name = "/papers/network/vpc-id"
}

data "aws_ssm_parameter" "private_subnet_ids" {
  name = "/papers/network/private-subnet-ids"
}

data "aws_ssm_parameter" "terraform_codebuild_security_group" {
  name = "/papers/network/terraform-codebuild-security-group-id"
}

resource "aws_vpc_security_group_ingress_rule" "codebuild_to_eks_api" {
  security_group_id            = aws_eks_cluster.papers.vpc_config[0].cluster_security_group_id
  referenced_security_group_id = data.aws_ssm_parameter.terraform_codebuild_security_group.value
  ip_protocol                  = "tcp"
  from_port                    = 443
  to_port                      = 443
  description                  = "Terraform CodeBuild to EKS private API"
}

locals {
  vpc_id             = nonsensitive(data.aws_ssm_parameter.vpc_id.value)
  private_subnet_ids = split(",", nonsensitive(data.aws_ssm_parameter.private_subnet_ids.value))
}

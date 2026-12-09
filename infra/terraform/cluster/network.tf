# Foundation이 게시한 네트워크 ID만 읽는다. Foundation state를 직접 읽지 않는다.
data "aws_ssm_parameter" "vpc_id" {
  name = "/papers/network/vpc-id"
}

data "aws_ssm_parameter" "private_subnet_ids" {
  name = "/papers/network/private-subnet-ids"
}

data "aws_ssm_parameter" "public_subnet_1c_id" {
  name = "/papers/network/public-subnet-1c-id"
}

data "aws_ssm_parameter" "private_route_table_id" {
  name = "/papers/network/private-route-table-id"
}

data "aws_ssm_parameter" "terraform_codebuild_security_group" {
  name = "/papers/network/terraform-codebuild-security-group-id"
}

# 비용 절감을 위해 NAT Gateway와 EIP를 cluster 수명에 맞춰 함께 생성·삭제한다.
# cluster root는 ubuntu-latest(공용 러너)에서 AWS API만 호출하므로 NAT 없이도 생성·삭제가 가능하다.
resource "aws_eip" "nat" {
  domain = "vpc"
  tags   = { Name = "papers-nat" }
}

resource "aws_nat_gateway" "main" {
  allocation_id = aws_eip.nat.id
  subnet_id     = nonsensitive(data.aws_ssm_parameter.public_subnet_1c_id.value)
  tags          = { Name = "papers-nat-1c" }
}

resource "aws_route" "private_nat" {
  route_table_id         = nonsensitive(data.aws_ssm_parameter.private_route_table_id.value)
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.main.id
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

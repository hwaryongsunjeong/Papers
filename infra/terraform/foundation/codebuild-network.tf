# 수동 관리하는 Terraform CodeBuild 프로젝트가 private EKS API에 접근한다.
resource "aws_security_group" "terraform_codebuild" {
  name        = "papers-terraform-codebuild"
  description = "Terraform CodeBuild private EKS access"
  vpc_id      = aws_vpc.main.id
}

resource "aws_vpc_security_group_egress_rule" "terraform_codebuild" {
  security_group_id = aws_security_group.terraform_codebuild.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

resource "aws_ssm_parameter" "terraform_codebuild_security_group" {
  name  = "/papers/network/terraform-codebuild-security-group-id"
  type  = "String"
  value = aws_security_group.terraform_codebuild.id
}

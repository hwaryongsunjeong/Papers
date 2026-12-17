# EKS Stop 상태(NAT Gateway 삭제)에서도 로컬 DBeaver 등에서 RDS MySQL에 안전하게 접속하기 위한
# SSM Session Manager 전용 초경량 Bastion (t4g.nano, Public Subnet, Inbound 0개, SSH 미사용).
# - 무료 IGW를 통해 SSM 엔드포인트로 아웃바운드 443 통신만 수행 (유료 VPC Interface Endpoint 3종 $21.6/월 절감).
# - data root에 배치해 EKS Stop/Start와 무관하게 영속 유지되며, 미사용 시 EC2 Stop으로 컴퓨팅·IP 과금 중지 가능.

data "aws_ssm_parameter" "public_subnet_1c_id" {
  name = "/papers/network/public-subnet-1c-id"
}

data "aws_ssm_parameter" "al2023_arm64" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

data "aws_iam_policy_document" "rds_bastion_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "rds_bastion" {
  name               = "papers-workload-rds-bastion"
  assume_role_policy = data.aws_iam_policy_document.rds_bastion_trust.json
}

resource "aws_iam_role_policy_attachment" "rds_bastion_ssm" {
  role       = aws_iam_role.rds_bastion.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "rds_bastion" {
  name = "papers-rds-bastion"
  role = aws_iam_role.rds_bastion.name
}

# Inbound 규칙 0개(SSH 22 포함 전면 차단), Outbound는 SSM(443)과 RDS(3306)만 허용한다.
resource "aws_security_group" "rds_bastion" {
  name        = "papers-rds-bastion-sg"
  description = "Zero-inbound SSM Session Manager bastion for RDS MySQL port forwarding"
  vpc_id      = data.aws_ssm_parameter.vpc_id.value
  tags        = { Name = "papers-rds-bastion-sg" }
}

resource "aws_vpc_security_group_egress_rule" "rds_bastion_https" {
  security_group_id = aws_security_group.rds_bastion.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
  description       = "HTTPS outbound for AWS SSM Session Manager endpoints"
}

resource "aws_vpc_security_group_egress_rule" "rds_bastion_mysql" {
  security_group_id            = aws_security_group.rds_bastion.id
  referenced_security_group_id = aws_security_group.rds.id
  from_port                    = 3306
  to_port                      = 3306
  ip_protocol                  = "tcp"
  description                  = "MySQL outbound to Papers RDS security group"
}

resource "aws_vpc_security_group_ingress_rule" "rds_mysql_from_bastion" {
  security_group_id            = aws_security_group.rds.id
  referenced_security_group_id = aws_security_group.rds_bastion.id
  from_port                    = 3306
  to_port                      = 3306
  ip_protocol                  = "tcp"
  description                  = "MySQL from SSM bastion (papers-rds-bastion)"
}

resource "aws_instance" "rds_bastion" {
  ami                         = data.aws_ssm_parameter.al2023_arm64.value
  instance_type               = "t4g.nano"
  subnet_id                   = data.aws_ssm_parameter.public_subnet_1c_id.value
  associate_public_ip_address = true
  vpc_security_group_ids      = [aws_security_group.rds_bastion.id]
  iam_instance_profile        = aws_iam_instance_profile.rds_bastion.name

  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 8
    encrypted             = true
    delete_on_termination = true
  }

  lifecycle {
    ignore_changes = [ami]
  }

  tags = { Name = "papers-rds-bastion" }
}

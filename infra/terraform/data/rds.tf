# 영속 RDS MySQL 8.4 LTS 단일 인스턴스 (EKS Stop/Start와 독립적으로 유지).
# 마스터 비밀번호는 AWS Secrets Manager(manage_master_user_password)가 자동 생성·보관한다.

data "aws_ssm_parameter" "vpc_id" {
  name = "/papers/network/vpc-id"
}

data "aws_ssm_parameter" "db_subnet_ids" {
  name = "/papers/network/db-subnet-ids"
}

locals {
  private_subnet_cidrs = [
    "10.0.0.0/20",  # ap-northeast-1a
    "10.0.16.0/20", # ap-northeast-1c
    "10.0.32.0/20", # ap-northeast-1d
  ]
}

resource "aws_db_subnet_group" "main" {
  name       = "papers-mysql-subnets"
  subnet_ids = split(",", data.aws_ssm_parameter.db_subnet_ids.value)
  tags       = { Name = "papers-mysql-subnets" }
}

resource "aws_security_group" "rds" {
  name        = "papers-rds-mysql-sg"
  description = "Allow MySQL (3306) only from Papers VPC private subnets (EKS nodes and CodeBuild runner)"
  vpc_id      = data.aws_ssm_parameter.vpc_id.value
  tags        = { Name = "papers-rds-mysql-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "rds_mysql_from_private" {
  for_each          = toset(local.private_subnet_cidrs)
  security_group_id = aws_security_group.rds.id
  cidr_ipv4         = each.value
  from_port         = 3306
  to_port           = 3306
  ip_protocol       = "tcp"
  description       = "MySQL from private subnet ${each.value}"
}

# 기존 MySQL 8.0 파라미터 그룹.
# Terraform이 인스턴스 전환 전에 삭제를 시도하는 것을 막기 위해 8.4 전환 완료까지 유지한 뒤 후속 PR에서 제거한다.
resource "aws_db_parameter_group" "mysql8" {
  name   = "papers-mysql8"
  family = "mysql8.0"

  parameter {
    name  = "character_set_server"
    value = "utf8mb4"
  }

  parameter {
    name  = "collation_server"
    value = "utf8mb4_unicode_ci"
  }

  parameter {
    name  = "time_zone"
    value = "Asia/Seoul"
  }

  parameter {
    name  = "require_secure_transport"
    value = "ON"
  }

  tags = { Name = "papers-mysql8" }
}

resource "aws_db_parameter_group" "mysql84" {
  name   = "papers-mysql84"
  family = "mysql8.4"

  parameter {
    name  = "character_set_server"
    value = "utf8mb4"
  }

  parameter {
    name  = "collation_server"
    value = "utf8mb4_unicode_ci"
  }

  parameter {
    name  = "time_zone"
    value = "Asia/Seoul"
  }

  parameter {
    name  = "require_secure_transport"
    value = "ON"
  }

  parameter {
    name         = "performance_schema"
    value        = "1"
    apply_method = "pending-reboot"
  }

  parameter {
    name  = "slow_query_log"
    value = "1"
  }

  tags = { Name = "papers-mysql84" }
}

resource "aws_db_instance" "main" {
  identifier                  = "papers-mysql"
  engine                      = "mysql"
  engine_version              = "8.4"
  engine_lifecycle_support    = "open-source-rds-extended-support-disabled"
  allow_major_version_upgrade = true
  apply_immediately           = true
  instance_class              = var.rds_instance_class
  allocated_storage           = var.rds_allocated_storage
  max_allocated_storage       = 50
  storage_type                = "gp3"
  storage_encrypted           = true
  db_name                     = "papers"
  username                    = "papers_admin"
  manage_master_user_password = true
  multi_az                    = false
  publicly_accessible         = false

  # db.t4g.micro는 Performance Insights 미지원(비용 $0). 추후 상위 인스턴스 승격 시에도
  # 의도치 않은 유료 과금을 막기 위해 명시적으로 비활성화한다.
  performance_insights_enabled = false

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  parameter_group_name   = aws_db_parameter_group.mysql84.name

  backup_retention_period    = 7
  backup_window              = "18:00-19:00"
  maintenance_window         = "sun:19:00-sun:20:00"
  auto_minor_version_upgrade = true
  copy_tags_to_snapshot      = true

  deletion_protection = var.rds_deletion_protection
  skip_final_snapshot = var.rds_skip_final_snapshot

  tags = { Name = "papers-mysql" }
}

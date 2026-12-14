locals {
  network_subnets = {
    "ap-northeast-1a" = { private = "10.0.0.0/20", public = "10.0.48.0/24", database = "10.0.51.0/24" }
    "ap-northeast-1c" = { private = "10.0.16.0/20", public = "10.0.49.0/24", database = "10.0.52.0/24" }
    "ap-northeast-1d" = { private = "10.0.32.0/20", public = "10.0.50.0/24", database = "10.0.53.0/24" }
  }
}

resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = "papers-vpc" }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "papers-igw" }
}

resource "aws_subnet" "public" {
  for_each                = local.network_subnets
  vpc_id                  = aws_vpc.main.id
  availability_zone       = each.key
  cidr_block              = each.value.public
  map_public_ip_on_launch = false
  tags = {
    Name                     = "papers-public-${each.key}"
    "kubernetes.io/role/elb" = "1"
  }
}

resource "aws_subnet" "private" {
  for_each                = local.network_subnets
  vpc_id                  = aws_vpc.main.id
  availability_zone       = each.key
  cidr_block              = each.value.private
  map_public_ip_on_launch = false
  tags = {
    Name                              = "papers-private-${each.key}"
    "kubernetes.io/role/internal-elb" = "1"
    "karpenter.sh/discovery"          = "papers"
  }
}

resource "aws_subnet" "database" {
  for_each                = local.network_subnets
  vpc_id                  = aws_vpc.main.id
  availability_zone       = each.key
  cidr_block              = each.value.database
  map_public_ip_on_launch = false
  tags                    = { Name = "papers-db-${each.key}" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "papers-public" }
}

resource "aws_route" "public_internet" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.main.id
}

resource "aws_route_table_association" "public" {
  for_each       = aws_subnet.public
  subnet_id      = each.value.id
  route_table_id = aws_route_table.public.id
}

# Private 기본 경로(0.0.0.0/0 -> NAT Gateway)는 비용 절감을 위해 cluster root 수명에 맞춰 관리한다.
resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "papers-private" }
}

resource "aws_route_table_association" "private" {
  for_each       = aws_subnet.private
  subnet_id      = each.value.id
  route_table_id = aws_route_table.private.id
}

# Private 서브넷에서 S3(Velero, ECR 이미지 레이어, Loki/Tempo, 업무 S3 등)로 나가는 트래픽이
# NAT Gateway를 우회해 AWS 내부망으로 직결되도록 무료 S3 Gateway VPC Endpoint를 연결한다.
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.aws_region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [aws_route_table.private.id]
  tags              = { Name = "papers-s3-gateway" }
}

# DB subnet에는 인터넷 기본 경로를 추가하지 않는다.
resource "aws_route_table" "database" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "papers-database" }
}

resource "aws_route_table_association" "database" {
  for_each       = aws_subnet.database
  subnet_id      = each.value.id
  route_table_id = aws_route_table.database.id
}

# 다른 Terraform root에 state 전체 대신 필요한 네트워크 ID만 전달한다.
resource "aws_ssm_parameter" "network" {
  for_each = {
    "vpc-id"                 = aws_vpc.main.id
    "private-subnet-ids"     = join(",", [for az in sort(keys(aws_subnet.private)) : aws_subnet.private[az].id])
    "public-subnet-ids"      = join(",", [for az in sort(keys(aws_subnet.public)) : aws_subnet.public[az].id])
    "public-subnet-1c-id"    = aws_subnet.public["ap-northeast-1c"].id
    "private-route-table-id" = aws_route_table.private.id
    "db-subnet-ids"          = join(",", [for az in sort(keys(aws_subnet.database)) : aws_subnet.database[az].id])
  }
  name  = "/papers/network/${each.key}"
  type  = "String"
  value = each.value
  tags  = { Name = "papers-network-${each.key}" }
}

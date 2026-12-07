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

resource "aws_eip" "nat" {
  domain     = "vpc"
  depends_on = [aws_internet_gateway.main]
  tags       = { Name = "papers-nat" }
}

resource "aws_nat_gateway" "main" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public["ap-northeast-1c"].id
  depends_on    = [aws_internet_gateway.main]
  tags          = { Name = "papers-nat-1c" }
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

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "papers-private" }
}

resource "aws_route" "private_nat" {
  route_table_id         = aws_route_table.private.id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.main.id
}

resource "aws_route_table_association" "private" {
  for_each       = aws_subnet.private
  subnet_id      = each.value.id
  route_table_id = aws_route_table.private.id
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
    "vpc-id"             = aws_vpc.main.id
    "private-subnet-ids" = join(",", [for az in sort(keys(aws_subnet.private)) : aws_subnet.private[az].id])
    "public-subnet-ids"  = join(",", [for az in sort(keys(aws_subnet.public)) : aws_subnet.public[az].id])
    "db-subnet-ids"      = join(",", [for az in sort(keys(aws_subnet.database)) : aws_subnet.database[az].id])
  }
  name  = "/papers/network/${each.key}"
  type  = "String"
  value = each.value
  tags  = { Name = "papers-network-${each.key}" }
}

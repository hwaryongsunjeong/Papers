# 클러스터를 종료해도 EKS 제어 플레인 로그는 보관 기간 동안 유지한다.
resource "aws_cloudwatch_log_group" "eks" {
  name              = "/aws/eks/papers/cluster"
  retention_in_days = 30
}

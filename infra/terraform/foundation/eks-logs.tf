# 컨트롤 플레인 로그는 현재 꺼져 있다(cluster/eks.tf). 나중에 다시 켤 때 EKS가 보관 기간 '무제한'인 그룹을
# 자동 생성하지 않도록 그룹만 미리 두고, 보관 기간을 짧게 해 남은 로그의 저장 비용을 없앤다.
resource "aws_cloudwatch_log_group" "eks" {
  name              = "/aws/eks/papers/cluster"
  retention_in_days = 3
}
